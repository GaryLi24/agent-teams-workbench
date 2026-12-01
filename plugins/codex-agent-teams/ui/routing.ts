import type { Node, EdgeProps } from '@xyflow/react'

export type Point = { x:number; y:number }
export type CommunicationSide = 'left'|'right'|'top'|'bottom'
type Rect = { id:string; left:number; right:number; top:number; bottom:number }
export type Route = { path:string; label:Point; points:Point[]; clearance:number }
/** 通讯优先从两个节点相对方向的近侧接入，避免纵向关系被迫绕到主控上方。 */
type Box = {x:number;y:number;width:number;height:number}
const portPoint=(box:Box,side:CommunicationSide):Point=>side==='left'?{x:box.x+box.width/2-28,y:box.y+12}:side==='right'?{x:box.x+box.width/2+28,y:box.y+12}:side==='top'?{x:box.x+box.width/2,y:box.y-5}:{x:box.x+box.width/2,y:box.y+box.height-12}
/** 按完整实测节点比较端口组合，选避障后的短路线；固定端点使双向消息共用几何。 */
export function communicationSides(sourceId:string,targetId:string,nodes:Node[]) {
 const a=nodes.find(n=>n.id===sourceId),b=nodes.find(n=>n.id===targetId)
 if(!a?.measured?.width||!a.measured.height||!b?.measured?.width||!b.measured.height)return null
 const box=(n:Node):Box=>({...n.position,width:n.measured!.width!,height:n.measured!.height!})
 const sides:CommunicationSide[]=['left','right','top','bottom']
 let best:{source:CommunicationSide;target:CommunicationSide;cost:number}|undefined
 const aParent=(a.data.member as {parentId?:string}|undefined)?.parentId,bParent=(b.data.member as {parentId?:string}|undefined)?.parentId
 // 父子通讯优先从父节点右侧进入成员区、成员左侧接出，避免主控左侧出现回绕线。
 const family=aParent===b.id||bParent===a.id
 const parent=family?(bParent===a.id?a.id:b.id):undefined
 const familySource=sourceId===parent?'right':'left',familyTarget=targetId===parent?'right':'left'
 for(const source of family?[familySource] as CommunicationSide[]:sides)for(const target of family?[familyTarget] as CommunicationSide[]:sides){
  const from=portPoint(box(a),source),to=portPoint(box(b),target)
  const route=routeEdge({source:sourceId,target:targetId,sourcePosition:source as EdgeProps['sourcePosition'],targetPosition:target as EdgeProps['targetPosition'],sourceX:from.x,sourceY:from.y,targetX:to.x,targetY:to.y},nodes)
  if(!route)continue
  const cost=route.points.slice(1).reduce((sum,p,i)=>sum+distance(p,route.points[i]),0)+Math.max(0,route.points.length-2)*24
  if(!best||cost<best.cost)best={source,target,cost}
 }
 return best?{source:best.source,target:best.target}:null
}
const distance=(a:Point,b:Point)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)
const inside=(p:Point,r:Rect)=>p.x>r.left&&p.x<r.right&&p.y>r.top&&p.y<r.bottom
const crosses=(a:Point,b:Point,r:Rect)=>a.x===b.x
 ? a.x>r.left&&a.x<r.right&&Math.max(a.y,b.y)>r.top&&Math.min(a.y,b.y)<r.bottom
 : a.y>r.top&&a.y<r.bottom&&Math.max(a.x,b.x)>r.left&&Math.min(a.x,b.x)<r.right

/** 小根堆只存搜索前沿，避免拖动时反复排序整张网格。 */
class Frontier {
 items:{id:number;cost:number;score:number}[]=[]
 push(item:Frontier['items'][number]) {
  const a=this.items;let i=a.length;a.push(item)
  while(i>0){const parent=(i-1)>>1;if(a[parent].score<=item.score)break;a[i]=a[parent];i=parent}a[i]=item
 }
 pop() {
  const a=this.items,first=a[0],last=a.pop()!
  if(a.length){let i=0;while(i*2+1<a.length){let child=i*2+1;if(child+1<a.length&&a[child+1].score<a[child].score)child++;if(a[child].score>=last.score)break;a[i]=a[child];i=child}a[i]=last}
  return first
 }
}

function simplify(points:Point[]) {
 const result:Point[]=[]
 for(const point of points){
  if(result.length&&distance(result[result.length-1],point)===0)continue
  const a=result[result.length-2],b=result[result.length-1]
  if(a&&((a.x===b.x&&b.x===point.x)||(a.y===b.y&&b.y===point.y)))result.pop()
  result.push(point)
 }
 return result
}
function rounded(points:Point[]) {
 let path=`M ${points[0].x} ${points[0].y}`
 for(let i=1;i<points.length-1;i++){
  const a=points[i-1],b=points[i],c=points[i+1],r=Math.min(6,distance(a,b)/2,distance(b,c)/2)
  const before={x:b.x+Math.sign(a.x-b.x)*r,y:b.y+Math.sign(a.y-b.y)*r}
  const after={x:b.x+Math.sign(c.x-b.x)*r,y:b.y+Math.sign(c.y-b.y)*r}
  path+=` L ${before.x} ${before.y} Q ${b.x} ${b.y} ${after.x} ${after.y}`
 }
 const end=points[points.length-1];return path+` L ${end.x} ${end.y}`
}

/** 用实测节点边界建立正交通道；只允许端口接入段进入自身节点。 */
export function routeEdge(props:Pick<EdgeProps,'source'|'target'|'sourceX'|'sourceY'|'targetX'|'targetY'|'sourcePosition'|'targetPosition'>,nodes:Node[],clearance=20):Route|null {
 // 多行叠卡的间隙只有26–32px；优先宽通道，必要时收窄余量，仍逐段避障。
 const unavailable=():Route|null=>clearance>10?routeEdge(props,nodes,10):null
 const rects:Rect[]=[]
 for(const node of nodes){
  if(node.hidden)continue
  const width=node.measured?.width,height=node.measured?.height
  // 测量完成前不画猜测路径，避免首次加载短暂穿过节点。
  if(!width||!height)return null
  rects.push({id:node.id,left:node.position.x-clearance,right:node.position.x+width+clearance,top:node.position.y-clearance,bottom:node.position.y+height+clearance})
 }
 const source=rects.find(r=>r.id===props.source),target=rects.find(r=>r.id===props.target)
 if(!source||!target)return null
 const start={x:props.sourceX,y:props.sourceY},end={x:props.targetX,y:props.targetY}
 const escape=(point:Point,r:Rect,side:string):Point=>side==='left'?{x:Math.min(point.x,r.left),y:point.y}:side==='right'?{x:Math.max(point.x,r.right),y:point.y}:side==='top'?{x:point.x,y:Math.min(point.y,r.top)}:{x:point.x,y:Math.max(point.y,r.bottom)}
 const from=escape(start,source,props.sourcePosition),to=escape(end,target,props.targetPosition)
 if(rects.some(r=>(r!==source&&crosses(start,from,r))||(r!==target&&crosses(to,end,r))))return unavailable()
 const xs=[...new Set([from.x,to.x,...rects.flatMap(r=>[r.left,r.right])])].sort((a,b)=>a-b)
 const ys=[...new Set([from.y,to.y,...rects.flatMap(r=>[r.top,r.bottom])])].sort((a,b)=>a-b)
 const columns=xs.length,points=ys.flatMap(y=>xs.map(x=>({x,y})))
 const valid=points.map(p=>!rects.some(r=>inside(p,r)))
 const first=ys.indexOf(from.y)*columns+xs.indexOf(from.x),last=ys.indexOf(to.y)*columns+xs.indexOf(to.x)
 if(!valid[first]||!valid[last])return unavailable()
 const costs=new Map<number,number>(),previous=new Map<number,number>(),queue=new Frontier()
 // 每个点保留横／纵两种到达方向，转弯增加代价，减少无意义折返。
 const initial=first*3;costs.set(initial,0);queue.push({id:initial,cost:0,score:distance(from,to)})
 let found:number|undefined
 while(queue.items.length){
  const current=queue.pop();if(current.cost!==costs.get(current.id))continue
  const index=Math.floor(current.id/3),direction=current.id%3,a=points[index]
  if(index===last){found=current.id;break}
  const col=index%columns,row=Math.floor(index/columns)
  const neighbors=[col>0?index-1:-1,col+1<columns?index+1:-1,row>0?index-columns:-1,row+1<ys.length?index+columns:-1]
  for(const next of neighbors){
   if(next<0||!valid[next])continue
   const b=points[next],axis=a.y===b.y?1:2,id=next*3+axis
   if(rects.some(r=>crosses(a,b,r)))continue
   const cost=current.cost+distance(a,b)+(direction&&direction!==axis?24:0)
   if(cost>=(costs.get(id)??Infinity))continue
   costs.set(id,cost);previous.set(id,current.id);queue.push({id,cost,score:cost+distance(b,to)})
  }
 }
 // 重叠节点堵住端口时不退回穿模直线，通讯正文仍可从通讯列表查看。
 if(found===undefined)return unavailable()
 const core:Point[]=[]
 for(let id:number|undefined=found;id!==undefined;id=previous.get(id))core.push(points[Math.floor(id/3)])
 core.reverse();const bends=simplify(core)
 const segments=bends.slice(1).map((b,i)=>({a:bends[i],b,length:distance(bends[i],b)})).sort((a,b)=>b.length-a.length)
 const candidates=segments.flatMap(({a,b})=>[.5,.25,.75].map(t=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})))
 // 信封优先放在留得下28px热区的路段，不占用卡片正文。
 const label=candidates.find(p=>!rects.some(r=>inside(p,{...r,left:r.left+clearance-16,right:r.right-clearance+16,top:r.top+clearance-15,bottom:r.bottom-clearance+15})))??candidates[0]??from
 const route=simplify([start,...core,end])
 return {path:rounded(route),label,points:route,clearance}
}
