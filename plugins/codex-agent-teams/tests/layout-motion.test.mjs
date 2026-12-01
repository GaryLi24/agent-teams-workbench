import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

test('任务先出现、成员加入后独立三栏，连续运动与减少动态保持事实',async t=>{
 const dir=await mkdtemp(resolve('outputs/.layout-'));t.after(()=>rm(dir,{recursive:true,force:true}))
 await build({entryPoints:['ui/layout.ts','ui/graphMotion.ts'],outdir:dir,bundle:true,packages:'external',platform:'node',format:'esm',outExtension:{'.js':'.mjs'},logLevel:'silent'})
 const {teamLayout,workPortY,readableViewport}=await import(pathToFileURL(join(dir,'layout.mjs')).href)
 const {useGraphMotion}=await import(pathToFileURL(join(dir,'graphMotion.mjs')).href)
 const lead={id:'root',role:'lead',parentId:null},worker={id:'worker',role:'default',parentId:'root'}
 const before=teamLayout([lead],1100,new Set(['root','worker']))
 assert.ok(before.has('work:worker'),'负责人尚未出现也排布任务')
 const after=teamLayout([lead,worker],1100,new Set(['root','worker']))
 assert.ok(after.get('root').x<after.get('worker').x)
 assert.ok(after.get('worker').x<after.get('work:worker').x)
 assert.equal(after.get('work:root').x,after.get('work:worker').x,'任务统一在右栏')
 assert.notEqual(before.get('work:worker').x,after.get('work:worker').x,'成员加入时任务栏展开')
 for(const count of [1,4]){
  const positions=teamLayout([lead,...Array.from({length:7},(_,i)=>({...worker,id:`w${i}`}))],1100,new Set(['root',...Array.from({length:7},(_,i)=>`w${i}`)]),new Map([['root',count],...Array.from({length:7},(_,i)=>[`w${i}`,count])]))
  for(const id of ['root',...Array.from({length:7},(_,i)=>`w${i}`)])assert.equal(positions.get(id).y+30,positions.get(`work:${id}`).y+workPortY(count),'单/多卡与所属Agent端口在同一水平线')
  assert.ok(positions.get('root').y>positions.get('w0').y&&positions.get('root').y<positions.get('w6').y,'主控位于团队中部')
  const graph=[{id:'root',type:'agent',data:{member:lead},position:positions.get('root'),measured:{width:184,height:124}},...Array.from({length:7},(_,i)=>({id:`w${i}`,type:'agent',data:{member:worker},position:positions.get(`w${i}`),measured:{width:184,height:124}})),{id:'work:root',type:'work',data:{},position:positions.get('work:root'),measured:{width:260,height:220}}]
  for(const size of [[1280,720],[970,600],[620,720]]){
   const view=readableViewport(graph,...size)
   assert.ok(view.zoom>=.9&&view.zoom<=1,'定位和初始化不因长图压缩可读比例')
   const centre=(positions.get('root').y+62)*view.zoom+view.y
   assert.ok(centre>36&&centre<size[1]-36,'定位主控保持可见')
  }
  const selected=readableViewport(graph,1280,720,'w6')
  assert.ok((positions.get('w6').y+62)*selected.zoom+selected.y<720-36,'定位到选中成员所在行')
 }
 const narrow=teamLayout([lead,worker],620,new Set(['root','worker']))
 assert.ok(narrow.get('root').x<narrow.get('worker').x&&narrow.get('worker').x<narrow.get('work:worker').x,'桌面窄面板仍不改成成员/任务交错行')
 const dom=new JSDOM('<body><div id="fixture"></div>',{pretendToBeVisual:true})
 const saved=new Map();let callbacks=new Map(),serial=0,now=1000
 const values={window:dom.window,document:dom.window.document,navigator:dom.window.navigator,IS_REACT_ACT_ENVIRONMENT:true,requestAnimationFrame:fn=>{callbacks.set(++serial,fn);return serial},cancelAnimationFrame:id=>callbacks.delete(id),performance:{now:()=>now}}
 for(const [key,value] of Object.entries(values)){saved.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,configurable:true})}
 const {createRoot}=await import('react-dom/client'),root=createRoot(document.getElementById('fixture'))
 t.after(async()=>{await act(()=>root.unmount());dom.window.close();for(const [key,descriptor] of saved){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}})
 let observed
 const Probe=({nodes,enabled=true,session='one'})=>{observed=useGraphMotion(nodes,enabled,session);return null}
 const node=(id,point,parentId)=>({id,position:point,data:{member:{parentId}},type:id.startsWith('work:')?'work':'agent'})
 await act(()=>root.render(h(Probe,{nodes:[node('root',before.get('root')),node('work:worker',before.get('work:worker'))]})))
 assert.equal(observed.moving,false,'初载不重播历史位置')
 await act(()=>root.render(h(Probe,{nodes:[node('root',after.get('root')),node('worker',after.get('worker'),'root'),node('work:worker',after.get('work:worker'))]})))
 assert.equal(observed.moving,true)
 const start=observed.nodes.find(n=>n.id==='work:worker').position.x
 assert.equal(start,before.get('work:worker').x)
 now+=180;await act(()=>{const run=[...callbacks.values()];callbacks.clear();run.forEach(fn=>fn(now))})
 const middle=observed.nodes.find(n=>n.id==='work:worker').position.x
 assert.ok(middle>Math.min(start,after.get('work:worker').x)&&middle<Math.max(start,after.get('work:worker').x),'任务移动存在中间帧')
 now+=200;await act(()=>{const run=[...callbacks.values()];callbacks.clear();run.forEach(fn=>fn(now))})
 assert.equal(observed.moving,false);assert.equal(observed.nodes.find(n=>n.id==='work:worker').position.x,after.get('work:worker').x)
 await act(()=>root.render(h(Probe,{nodes:[node('root',{x:10,y:10})],enabled:false})))
 assert.deepEqual(observed.nodes[0].position,{x:10,y:10});assert.equal(observed.moving,false)
 await act(()=>root.render(h(Probe,{nodes:[node('root',{x:500,y:500})],session:'two'})))
 assert.deepEqual(observed.nodes[0].position,{x:500,y:500});assert.equal(observed.moving,false,'跨团队不沿用旧位置')
})
