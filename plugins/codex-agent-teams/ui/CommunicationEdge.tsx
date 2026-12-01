import { useEffect, useRef } from 'react'
import { BaseEdge, EdgeLabelRenderer, type Edge, type EdgeProps } from '@xyflow/react'
import { Mail } from 'lucide-react'
import type { Message } from './types'
import { useObstacleRoute } from './RoutedEdge'

export type Communication = Edge<{message:Message;focused?:boolean;highlighted?:boolean;muted?:boolean;flight?:Message;onHover:(id:string,active:boolean)=>void;onFocus:(id:string,active:boolean)=>void;onFinish:(id:string)=>void;onRead:(id:string,trigger:HTMLButtonElement)=>void},'communication'>
export function CommunicationEdge(props:EdgeProps<Communication>) {
 const route=useObstacleRoute(props)
 const motion=useRef<SVGAnimateMotionElement>(null),fade=useRef<SVGAnimateElement>(null)
 const label=useRef<HTMLButtonElement>(null)
 const {data}=props,flight=data?.flight
 const end=useRef(data?.onFinish);end.current=data?.onFinish
 useEffect(()=>{
  if(!flight)return
  const complete=()=>end.current?.(flight.id),animation=motion.current
  animation?.addEventListener('endEvent',complete,{once:true})
  try { animation?.beginElement?.();fade.current?.beginElement?.() } catch { complete() }
  // SMIL 不可用时仅清理装饰队列，不改变消息或送达状态。
  const timer=window.setTimeout(complete,2100)
  return()=>{clearTimeout(timer);animation?.removeEventListener('endEvent',complete)}
 },[flight?.id,!!route])
 if(!data||!route)return null
 const {path,label:{x,y}}=route
 const reverse=flight?.sender!==props.source,focused=data.highlighted
 const flyingLeft=reverse?props.sourceX<props.targetX:props.targetX<props.sourceX
 return <><g className="communication-track" data-focused={focused||undefined} data-muted={data.muted||undefined} onMouseEnter={()=>data.onHover(props.id,true)} onMouseLeave={()=>data.onHover(props.id,false)}>
  <BaseEdge id={props.id} path={path} markerEnd={props.markerEnd} interactionWidth={0} className="communication-path"/>
  <path className="communication-hit" d={path} fill="none" stroke="transparent" strokeWidth={20} pointerEvents="stroke" onClick={event=>{event.stopPropagation();label.current?.click()}}/>
  {flight&&<g key={flight.id} className="message-flight" data-flight-id={flight.id} opacity={0} aria-hidden="true" pointerEvents="none">
   <animateMotion ref={motion} path={path} dur="1.8s" begin="indefinite" fill="remove" keyPoints={reverse?'1;0':'0;1'} keyTimes="0;1" calcMode="linear"/>
   <animate ref={fade} attributeName="opacity" values="0;1;1;0" keyTimes="0;.1;.85;1" dur="1.8s" begin="indefinite" fill="freeze"/>
   <g transform={flyingLeft?'scale(-1,1)':undefined}>
    <path d="m-7 2-7-3 3 7 5 1M-8 3Q-4-2 2 1Q2-6 6-6Q11-6 10-1L14 0 10 3Q7 9 0 8Q-6 9-8 3Z"/>
    <path className="courier-wing" d="M-3 3Q-8-1-7-10Q-1-6 3 2Q1 6-3 3Z"/>
    <circle cx="7" cy="-2" r=".9" className="courier-eye"/>
    <g className="courier-letter"><rect x="-3" y="7" width="8" height="6" rx="1"/><path d="m-2 8 3 2 3-2"/></g>
   </g>
  </g>}
  </g>
  <EdgeLabelRenderer><button ref={label} className="communication-label nodrag nopan" data-focused={focused||undefined} data-muted={data.muted||undefined} style={{transform:`translate(-50%,-50%) translate(${x}px,${y}px)`}} aria-label="阅读这条线路的最新通讯" aria-pressed={!!data.focused} title="阅读这条线路的最新通讯" onMouseEnter={()=>data.onHover(props.id,true)} onMouseLeave={()=>data.onHover(props.id,false)} onFocus={()=>data.onFocus(props.id,true)} onBlur={()=>data.onFocus(props.id,false)} onClick={e=>data.onRead(data.message.id,e.currentTarget)}><Mail size={15}/></button></EdgeLabelRenderer>
 </>
}
