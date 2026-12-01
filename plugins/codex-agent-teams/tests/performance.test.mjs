import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'
import { App } from '@modelcontextprotocol/ext-apps'
import { AppBridge } from '@modelcontextprotocol/ext-apps/app-bridge'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { BoundedCache } from '../src/cache.mjs'

test('多个工作台独立暂停、30秒释放正文、恢复读最新快照；teardown不控制Agent', async t => {
 const dir=await mkdtemp(resolve('outputs/.performance-'));t.after(()=>rm(dir,{recursive:true,force:true}))
 await build({entryPoints:['ui/useWorkbenchLifecycle.ts','ui/useWorkbenchData.ts'],outdir:dir,bundle:true,packages:'external',platform:'node',format:'esm',outExtension:{'.js':'.mjs'},logLevel:'silent'})
 const dom=new JSDOM('<body/>',{pretendToBeVisual:true,url:'http://localhost/'})
 const observers=[]
 class Observer {
  constructor(callback){this.callback=callback;this.disconnected=false;observers.push(this)}
  observe(target){this.target=target}
  disconnect(){this.disconnected=true}
  show(value){this.callback([{target:this.target,isIntersecting:value,intersectionRatio:value?1:0}])}
 }
 const previous=new Map()
 for(const [key,value] of Object.entries({window:dom.window,document:dom.window.document,navigator:dom.window.navigator,IntersectionObserver:Observer,IS_REACT_ACT_ENVIRONMENT:true})){
  previous.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,configurable:true,writable:true})
 }
 const {createRoot}=await import('react-dom/client'),{useRef}=await import('react')
 const {useWorkbenchLifecycle}=await import(pathToFileURL(join(dir,'useWorkbenchLifecycle.mjs')).href)
 const {useWorkbenchData}=await import(pathToFileURL(join(dir,'useWorkbenchData.mjs')).href)
 const roots=[],bridges=[]
 t.after(async()=>{await act(()=>roots.forEach(root=>root.unmount()));await Promise.all(bridges.map(bridge=>bridge.close()));dom.window.close();for(const [key,value] of previous){if(value)Object.defineProperty(globalThis,key,value);else delete globalThis[key]}})
 t.mock.timers.enable({apis:['setTimeout','Date'],now:1000})
 const flush=()=>act(async()=>{await new Promise(resolve=>setImmediate(resolve))})
 async function open(id){
  const app=new App({name:'performance-test',version:'1'},{},{autoResize:false})
  const bridge=new AppBridge(null,{name:'isolated-host',version:'1'},{serverTools:{}});bridges.push(bridge)
  let reads=0,tag='初始',defer,finish
  bridge.oncalltool=async({name})=>{
   assert.equal(name,'get_workbench_snapshot','只读观测，不允许控制Agent')
   reads++;if(defer)return new Promise(resolve=>{finish=resolve})
   return {content:[],structuredContent:{sessionId:id,members:[{id,name:tag}],activities:[{text:'详细执行正文'}],messages:[]}}
  }
  bridge.oninitialized=()=>bridge.sendToolInput({arguments:{sessionId:id}})
  const [a,b]=InMemoryTransport.createLinkedPair();await bridge.connect(b)
  const connect=app.connect.bind(app);app.connect=()=>connect(a)
  let lifecycle,data
  function Probe(){const ref=useRef(null);lifecycle=useWorkbenchLifecycle(ref);data=useWorkbenchData(app,lifecycle);return h('main',{ref},lifecycle.retained?h('canvas'):null)}
  const el=document.createElement('div');document.body.append(el);const root=createRoot(el);roots.push(root)
  await act(()=>root.render(h(Probe)));await flush()
  const observer=observers.find(observer=>observer.target===el.firstChild)
  return {app,bridge,observer,el,get data(){return data},get lifecycle(){return lifecycle},get reads(){return reads},set tag(value){tag=value},hold(){defer=true},release(){defer=false;finish?.({content:[],structuredContent:{sessionId:id,members:[{id,name:'迟到旧结果'}]}})}}
 }
 const a=await open('team-A'),b=await open('team-B')
 assert.equal(a.data.snapshot.members[0].name,'初始');assert.equal(a.reads,1)
 await act(()=>a.observer.show(false));const before=a.reads
 await act(()=>t.mock.timers.tick(29_999));await flush()
 assert.equal(a.reads,before,'隐藏后没有轮询');assert.equal(a.lifecycle.retained,true)
 await act(()=>t.mock.timers.tick(1));await flush()
 assert.equal(a.lifecycle.retained,false);assert.equal(a.el.querySelector('canvas'),null)
 assert.deepEqual(a.data.snapshot,{sessionId:'team-A'},'释放执行正文，仅保留团队身份')
 assert.equal(b.lifecycle.visible,true);assert.equal(b.lifecycle.retained,true,'其他实例不受影响')
 a.tag='最新'
 await act(()=>a.observer.show(true));await flush()
 assert.equal(a.data.snapshot.members[0].name,'最新');assert.equal(a.data.fresh,true)
 assert.equal(a.lifecycle.retained,true)
 // 模拟隐藏时尚未返回的请求；恢复后的最新结果不能被它覆盖。
 a.hold();let pending
 await act(()=>{pending=a.data.refresh()});await flush()
 await act(()=>a.observer.show(false));await act(()=>{a.release()});await pending;await flush()
 assert.notEqual(a.data.snapshot.members[0].name,'迟到旧结果')
 await act(()=>a.observer.show(true));await flush()
 await act(()=>a.bridge.teardownResource({}));await flush()
 assert.equal(a.lifecycle.disposed,true);assert.equal(a.data.fresh,false);assert.deepEqual(a.data.snapshot,{sessionId:'team-A'})
 const stopped=a.reads;await act(()=>t.mock.timers.tick(60_000));await flush();assert.equal(a.reads,stopped)
 assert.equal(a.observer.disconnected,true)
 // 单纯失焦仍可见，不应停止另一个工作台。
 await act(()=>window.dispatchEvent(new window.Event('blur')));assert.equal(b.lifecycle.visible,true)
 await act(()=>window.dispatchEvent(new window.Event('pagehide')));assert.equal(b.lifecycle.retained,false)
 await act(()=>window.dispatchEvent(new window.Event('pageshow')));await flush();assert.equal(b.lifecycle.visible,true)
})

test('缓存按容量与空闲期限回收；热项保留，磁盘数据不受影响', t => {
 t.mock.timers.enable({apis:['setTimeout','Date'],now:1000})
 const cache=new BoundedCache({maxEntries:2,maxBytes:10,idleMs:1000});t.after(()=>cache.clear())
 cache.set('a',{name:'a'},4);cache.set('b',{name:'b'},4);assert.equal(cache.bytes,8)
 assert.equal(cache.get('a').name,'a');cache.set('c',{name:'c'},4)
 assert.equal(cache.get('b'),undefined);assert.equal(cache.size,2)
 cache.set('oversized',{},11);assert.equal(cache.get('oversized'),undefined)
 t.mock.timers.tick(900);assert.equal(cache.get('a').name,'a')
 t.mock.timers.tick(100);assert.equal(cache.get('c'),undefined);assert.equal(cache.size,1)
 t.mock.timers.tick(900);assert.equal(cache.size,0);assert.equal(cache.bytes,0)
})
