import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'

test('连线绕开完整节点，拖动与多行布局重算，不退回穿模路径',async t=>{
 const directory=await mkdtemp(resolve('outputs/.routing-'));t.after(()=>rm(directory,{recursive:true,force:true}))
 const out=join(directory,'routing.mjs')
 await build({entryPoints:['ui/routing.ts','ui/layout.ts'],outdir:directory,bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'},logLevel:'silent'})
  const {routeEdge,communicationSides}=await import(pathToFileURL(out).href)
 const {teamLayout}=await import(pathToFileURL(join(directory,'layout.mjs')).href)
 const node=(id,x,y,width=184,height=124)=>({id,position:{x,y},measured:{width,height},data:{}})
 const port=(nodes,id,side)=>{
  const n=nodes.find(n=>n.id===id),{x,y}=n.position,{width,height}=n.measured
  return side==='right'?{x:x+width/2+28,y:y+12}:side==='left'?{x:x+width/2-28,y:y+12}:side==='top'?{x:x+width/2,y:y-5}:{x:x+width/2,y:y+height-12}
 }
 const props=(nodes,source,target,sourcePosition='right',targetPosition='left')=>{
  const a=port(nodes,source,sourcePosition),b=port(nodes,target,targetPosition)
  return {source,target,sourcePosition,targetPosition,sourceX:a.x,sourceY:a.y,targetX:b.x,targetY:b.y}
 }
 const stableA=props([node('a',0,0),node('b',0,240)],'a','b','bottom','top')
 const stableB=props([node('a',0,0),node('b',0,240)],'b','a','top','bottom')
 assert.deepEqual(routeEdge(stableA,[node('a',0,0),node('b',0,240)])?.points.slice().reverse(),routeEdge(stableB,[node('a',0,0),node('b',0,240)])?.points,'反向通讯复用同一几何线路')
 function verify(nodes,p,clearance=20){
  const route=routeEdge(p,nodes,clearance);assert.ok(route,`应找到 ${p.source} → ${p.target} 路径 ${JSON.stringify(p)} 节点 ${JSON.stringify(nodes.map(n=>[n.id,n.position]))}`)
  assert.deepEqual(route.points[0],{x:p.sourceX,y:p.sourceY});assert.deepEqual(route.points.at(-1),{x:p.targetX,y:p.targetY})
  for(let i=1;i<route.points.length;i++){
   const a=route.points[i-1],b=route.points[i];assert.ok(a.x===b.x||a.y===b.y,'每段为正交线')
   for(const n of nodes){
    if((n.id===p.source&&i===1)||(n.id===p.target&&i===route.points.length-1))continue
    // 独立校验完整卡片矩形和圆角余量，不调用路由内部碰撞函数。
    const pad=route.clearance-6,left=n.position.x-pad,right=n.position.x+n.measured.width+pad,top=n.position.y-pad,bottom=n.position.y+n.measured.height+pad
    const collision=a.x===b.x?a.x>left&&a.x<right&&Math.max(a.y,b.y)>top&&Math.min(a.y,b.y)<bottom:a.y>top&&a.y<bottom&&Math.max(a.x,b.x)>left&&Math.min(a.x,b.x)<right
    assert.equal(collision,false,`路径不能穿过 ${n.id}`)
   }
  }
  return route
 }
 const vertical=[node('a',0,0),node('b',0,240)]
 assert.deepEqual(communicationSides('a','b',vertical),{source:'bottom',target:'top'})
 const blockedNear=[...vertical,node('work:a',-40,138,260,82)]
 const chosen=communicationSides('a','b',blockedNear);assert.ok(chosen)
 assert.notEqual(chosen.source,'bottom','任务卡堵住下端口时选另一可行短路线')
 verify(blockedNear,props(blockedNear,'a','b',chosen.source,chosen.target))
 const family=vertical.map((n,i)=>({...n,data:{member:{parentId:i?'a':null}}}))
 assert.deepEqual(communicationSides('a','b',family),{source:'right',target:'left'},'父子通信从父节点右侧进入成员区，不在主控左侧回绕')
 verify(family,props(family,'a','b','right','left'))
 assert.deepEqual(communicationSides('b','a',family),{source:'left',target:'right'},'通信端点排序反转时仍保持父节点右侧、成员左侧')
 verify(family,props(family,'b','a','left','right'))
 assert.equal(communicationSides('a','b',vertical.map(n=>({...n,measured:undefined}))),null)
 const screenshot=[node('lead',458,68),node('work:lead',420,218,260,220),node('a',312,468),node('b',604,468)]
 for(const id of ['a','b']){verify(screenshot,props(screenshot,'lead',id));verify(screenshot,props(screenshot,id,'lead'));verify(screenshot,props(screenshot,'lead',id,'bottom','top'),10)}
 verify(screenshot,{...props(screenshot,'lead','work:lead','bottom','top'),targetY:250},10)
 const beforeDrag=[node('a',0,0),node('b',900,300)]
 const original=verify(beforeDrag,props(beforeDrag,'a','b'))
 const moved=[...beforeDrag,node('dragged-card',original.label.x-130,original.label.y-110,260,220)]
 const rerouted=verify(moved,props(moved,'a','b'));assert.notEqual(rerouted.path,original.path,'卡片拖到原路径后绕行')
 const blocked=[node('a',0,0),node('b',0,0)]
 assert.equal(routeEdge(props(blocked,'a','b'),blocked),null,'端口被重叠节点堵住，不画穿模兜底')
 assert.equal(routeEdge(props(screenshot,'a','b'),screenshot.map(n=>({...n,measured:undefined}))),null,'实测前不猜测路径')
 const members=[{id:'lead'},...Array.from({length:9},(_,i)=>({id:`agent${i}`,parentId:'lead'}))]
 for(const width of [620,1100,1600]){
  const positions=teamLayout(members,width,new Set(members.map(m=>m.id)))
  const nodes=members.flatMap(m=>{const a=positions.get(m.id),w=positions.get(`work:${m.id}`);return [{...node(m.id,a.x,a.y),data:{member:m}},node(`work:${m.id}`,w.x,w.y,260,220)]})
  for(const m of members.slice(1)){
   const chosen=communicationSides('lead',m.id,nodes);assert.deepEqual(chosen,{source:'right',target:'left'})
   const route=verify(nodes,props(nodes,'lead',m.id,chosen.source,chosen.target))
   assert.ok(route.points.every(p=>p.x>=positions.get('lead').x+120),'默认横向布局的通信主干不越过主控右端口向左回绕')
   const reverse=communicationSides(m.id,'lead',nodes);assert.deepEqual(reverse,{source:'left',target:'right'})
   verify(nodes,props(nodes,m.id,'lead',reverse.source,reverse.target))
  }
 }
})
