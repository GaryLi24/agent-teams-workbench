import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'
import { App } from '@modelcontextprotocol/ext-apps'
import { AppBridge } from '@modelcontextprotocol/ext-apps/app-bridge'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'

// 使用真实App/Bridge通知协议，仅传输走内存；不安装插件或操作真实会话。
test('工作台按明确对话绑定，输入初始化、迟到结果和多个实例互不串会话', async t => {
 const directory = await mkdtemp(resolve('outputs/.entry-')); t.after(() => rm(directory, {recursive:true,force:true}))
 const dom = new JSDOM('<!doctype html><body><div id="fixture"></div>', {pretendToBeVisual:true,url:'http://localhost/'})
 const previous = new Map()
 for (const [key,value] of Object.entries({window:dom.window,document:dom.window.document,navigator:dom.window.navigator,requestAnimationFrame:dom.window.requestAnimationFrame.bind(dom.window),cancelAnimationFrame:dom.window.cancelAnimationFrame.bind(dom.window),IS_REACT_ACT_ENVIRONMENT:true})) {
  previous.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,configurable:true,writable:true})
 }
 let roots=[],bridges=[]
 t.after(async()=>{await act(()=>roots.forEach(root=>root.unmount()));await Promise.all(bridges.map(b=>b.close()));dom.window.close();for(const [key,descriptor] of previous){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}})
 const {createRoot}=await import('react-dom/client'),out=join(directory,'entry.mjs')
 await build({entryPoints:['ui/useWorkbenchData.ts'],outfile:out,bundle:true,packages:'external',platform:'node',format:'esm',logLevel:'silent'})
 const {useWorkbenchData}=await import(pathToFileURL(out).href)
 const team=(id,tag='初始')=>({sessionId:id,members:[{id,name:tag}],messages:[],sessions:[{id:'other',cwd:'其他会话'}]})
 const result=value=>({content:[],structuredContent:value})
 const flush=()=>act(async()=>{await new Promise(resolve=>requestAnimationFrame(resolve));await new Promise(resolve=>setImmediate(resolve))})
 async function open({input={},initial,context={},read=id=>result(team(id))}={}) {
  const calls=[],app=new App({name:'isolated-workbench',version:'1'}, {availableDisplayModes:['inline','fullscreen']},{autoResize:false})
  const bridge=new AppBridge(null,{name:'isolated-host',version:'1'},{serverTools:{}})
  bridges.push(bridge)
  bridge.oncalltool=async({name,arguments:args})=>{calls.push({name,args});if(name==='get_current_team_context')return result(context);if(name==='get_workbench_snapshot')return read(args.sessionId);throw new Error('不允许跨会话列表查询')}
  bridge.onrequestdisplaymode=async({mode})=>{bridge.setHostContext({theme:'dark',displayMode:mode,availableDisplayModes:['inline','fullscreen']});return {mode}}
  bridge.oninitialized=async()=>{await bridge.sendToolInput({arguments:input});if(initial)await bridge.sendToolResult(result(initial))}
  const [client,host]=InMemoryTransport.createLinkedPair(),connect=app.connect.bind(app)
  app.connect=()=>connect(client)
  await bridge.connect(host)
  bridge.setHostContext({theme:'dark',displayMode:'inline',availableDisplayModes:['inline','fullscreen']})
  const el=document.createElement('div');document.getElementById('fixture').append(el)
  let data
  function Fixture(){data=useWorkbenchData(app);return h('pre',null,JSON.stringify({snapshot:data.snapshot,error:data.error,connected:data.connected,busy:data.busy}))}
  const root=createRoot(el);roots.push(root)
  await act(()=>root.render(h(Fixture)));await flush()
  return {app,bridge,calls,el,get data(){return data}}
 }
 const a=await open({input:{sessionId:'team-A'}})
 assert.equal(a.app.getHostContext().displayMode,'fullscreen','宿主明确支持时默认请求全屏')
 assert.equal(a.data.snapshot.sessionId,'team-A');assert.equal(a.data.snapshot.members[0].name,'初始')
 assert.equal(a.data.snapshot.sessions,undefined,'工作台不消费跨会话列表')
 assert.deepEqual(a.calls.map(c=>c.name),['get_workbench_snapshot'],'只有input没有result也主动加载')
 await act(()=>a.bridge.sendToolResult(result({sessions:[{id:'other',cwd:'其他'}],warnings:['宿主未提供线程']})))
 assert.equal(a.data.snapshot.sessionId,'team-A');assert.deepEqual(a.data.snapshot.warnings,undefined)
 await act(()=>a.bridge.sendToolInput({arguments:{sessionId:'other'}}))
 await act(()=>a.bridge.sendToolResult(result(team('other','不应出现'))))
 assert.equal(a.data.snapshot.sessionId,'team-A');assert.doesNotMatch(a.el.textContent,/不应出现/)
 assert.ok(a.calls.every(c=>c.args.sessionId==='team-A'))
 await act(()=>a.app.requestDisplayMode({mode:'fullscreen'}));assert.equal(a.app.getHostContext().displayMode,'fullscreen')
 await act(()=>a.data.refresh());assert.equal(a.data.snapshot.sessionId,'team-A','放大和刷新保持同一对话')
 const light=await open({initial:{sessionId:'light-root',currentSessionId:'light-root'}});assert.equal(light.data.snapshot.members[0].name,'初始','轻量打开回执会触发页面自己读取明细');
 const b=await open({initial:team('team-B')});assert.equal(b.data.snapshot.sessionId,'team-B');assert.equal(a.data.snapshot.sessionId,'team-A')
 const c=await open({context:{currentSessionId:'child-C',observedTeamSessionId:'team-C'}})
 assert.equal(c.data.snapshot.sessionId,'team-C');assert.equal(c.calls[1].args.sessionId,'team-C')
 // 手动thread入口使用空参数；不同对话的面板分别从宿主取得身份。
 const manual=await open({input:{},context:{currentSessionId:'manual-thread',observedTeamSessionId:'manual-team'}})
 assert.equal(manual.data.snapshot.sessionId,'manual-team');assert.equal(c.data.snapshot.sessionId,'team-C')
 await act(()=>manual.bridge.sendToolResult(result(team('team-C','其他对话的结果'))))
 assert.equal(manual.data.snapshot.sessionId,'manual-team');assert.ok(manual.calls.filter(call=>call.name==='get_workbench_snapshot').every(call=>call.args.sessionId==='manual-team'))
 const empty=await open();assert.equal(empty.data.snapshot.sessionId,undefined);assert.match(empty.data.error,/未收到当前对话身份/)
 assert.deepEqual(empty.calls.map(c=>c.name),['get_current_team_context'],'无身份不查询任何其他会话')
 let finish
 const late=await open({input:{sessionId:'team-D'},read:()=>new Promise(resolve=>{finish=resolve})})
 assert.equal(late.data.busy,true)
 await act(()=>late.bridge.sendToolResult(result(team('team-D','新结果'))))
 await act(async()=>{finish(result(team('team-D','旧查询')));await Promise.resolve()});await flush()
 assert.equal(late.data.snapshot.members[0].name,'新结果','旧查询不能覆盖更新的宿主结果');assert.equal(late.data.busy,false)
 const failed=await open({input:{sessionId:'team-E'},read:async()=>({isError:true,content:[{type:'text',text:'真实查询错误'}]})})
 assert.equal(failed.data.snapshot.sessionId,'team-E');assert.equal(failed.data.error,'真实查询错误')
})
