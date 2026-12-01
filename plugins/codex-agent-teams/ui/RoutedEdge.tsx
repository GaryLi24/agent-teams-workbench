import { useMemo } from 'react'
import { BaseEdge, useNodes, type Edge, type EdgeProps } from '@xyflow/react'
import { routeEdge } from './routing'

export function useObstacleRoute(props:EdgeProps,clearance=20) {
 const nodes=useNodes()
 const {source,target,sourceX,sourceY,targetX,targetY,sourcePosition,targetPosition}=props
 return useMemo(()=>routeEdge({source,target,sourceX,sourceY,targetX,targetY,sourcePosition,targetPosition},nodes,clearance),[nodes,clearance,source,target,sourceX,sourceY,targetX,targetY,sourcePosition,targetPosition])
}
export function RoutedEdge(props:EdgeProps) {
 const route=useObstacleRoute(props,10)
 return route&&<BaseEdge id={props.id} path={route.path} style={props.style} className="relation-path" interactionWidth={0}/>
}

/** 悬停优先于已打开的通讯，只强调一条线路，不改变节点或视角。 */
export function focusEdges(edges:Edge[],requested:string) {
 const focus=edges.some(edge=>edge.id===requested)?requested:''
 return edges.map(edge=>edge.type==='communication'
  ? {...edge,data:{...edge.data,highlighted:focus?edge.id===focus:!!edge.data?.focused,muted:!!focus&&edge.id!==focus}}
  : {...edge,style:{...edge.style,opacity:focus? .16:1}})
}
