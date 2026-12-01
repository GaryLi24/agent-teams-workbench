import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ChevronRight, TerminalSquare, Wrench, X } from 'lucide-react'
import { Button } from './controls'
import { ReferenceButton } from './composer'
import { Character, status } from './member'
import { MessageBody } from './MessageReader'
import { MessageTime } from './MessageTime'
import type { Activity, Member, Snapshot } from './types'

const toolStatus={running:'执行中',returned:'已返回',failed:'调用报错',unknown:'结果未确认'}
function ToolActivity({item}:{item:Activity}){
 const [expanded,setExpanded]=useState(item.status==='failed')
 useEffect(()=>{if(item.status==='failed')setExpanded(true)},[item.status])
 const Icon=/exec_command|write_stdin|shell/.test(item.tool||'')?TerminalSquare:Wrench
 return <article className="execution-tool" data-status={item.status} data-activity-id={item.id}>
  <div className="execution-tool-heading"><Icon size={15} aria-hidden="true"/><strong>{item.tool||'工具调用'}</strong><span className="execution-tool-status">{toolStatus[item.status]}</span></div>
  {item.summary&&<pre className="execution-command">{item.summary}</pre>}
  <div className="execution-meta"><MessageTime at={item.at} source={item.source}/>{item.output&&<Button variant="ghost" className="execution-output-toggle" aria-expanded={expanded} onClick={()=>setExpanded(old=>!old)}><ChevronRight size={12}/>{expanded?'收起结果':'查看结果'}</Button>}</div>
  {expanded&&item.output&&<pre className="execution-output" tabIndex={0} aria-label="工具结果">{item.output}</pre>}
  {item.unavailableReason==='encrypted'&&<p className="inline-warning">宿主密文，调用内容不可读</p>}
  {item.truncated&&<p className="inline-warning">内容已截断，仅展示已捕获部分</p>}
 </article>
}

/** 独立阅读成员的公开执行记录；不把工具返回、成员结束和任务验收混为一谈。 */
export function MemberActivity({member,snapshot,onClose,onOpenLink}:{member:Member;snapshot:Snapshot;onClose:()=>void;onOpenLink?:(url:string)=>Promise<unknown>}){
 const title=useRef<HTMLHeadingElement>(null),viewport=useRef<HTMLDivElement>(null),content=useRef<HTMLDivElement>(null)
 const pinned=useRef(true),seen=useRef(new Map<string,number>()),pending=useRef(new Set<string>())
 const [unread,setUnread]=useState(0)
 const activities=useMemo(()=>(snapshot.activities||[]).filter(item=>item.agentId===member.id).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id)),[snapshot.activities,member.id])
 const signature=activities.map(item=>`${item.id}:${item.updatedAt}`).join('\n')
 const jump=()=>{if(viewport.current)viewport.current.scrollTop=viewport.current.scrollHeight;pinned.current=true;pending.current.clear();setUnread(0)}
 useEffect(()=>{title.current?.focus({preventScroll:true})},[member.id])
 useLayoutEffect(()=>{
  const ids=new Set(activities.map(item=>item.id))
  for(const item of activities)if(seen.current.get(item.id)!==item.updatedAt)pending.current.add(item.id)
  for(const id of pending.current)if(!ids.has(id))pending.current.delete(id)
  seen.current=new Map(activities.map(item=>[item.id,item.updatedAt]))
  if(pinned.current)jump();else setUnread(pending.current.size)
 },[signature,member.id])
 useLayoutEffect(()=>{
  if(typeof ResizeObserver==='undefined'||!viewport.current||!content.current)return
  const observer=new ResizeObserver(()=>{if(pinned.current)jump()})
  observer.observe(viewport.current);observer.observe(content.current)
  return()=>observer.disconnect()
 },[])
 return <aside className="message-panel execution-panel" aria-label={`${member.name} 执行过程`}>
  <div className="reader-heading execution-heading"><div className="execution-identity">{member.role==='lead'?<Character member={member} size={26} showState={false}/>:<ReferenceButton kind="agent" id={member.id} name={member.name} label={`将 ${member.name} 的成员引用添加到上下文`}><Character member={member} size={26} showState={false}/></ReferenceButton>}<h2 tabIndex={-1} ref={title}>{member.name}<span>执行过程</span></h2></div><div className="reader-actions"><Button variant="ghost" aria-label="关闭执行过程" onClick={onClose}><X size={16}/></Button></div></div>
  <div className="execution-state" data-state={member.stale?'unknown':member.state}><strong>{status(member)}</strong><MessageTime at={member.lastAt} source={member.source}/></div>
  <div className="reader-scroll execution-scroll" ref={viewport} tabIndex={0} aria-label="成员执行时间线" onScroll={event=>{const element=event.currentTarget;if(!element.clientHeight)return;pinned.current=element.scrollHeight-element.scrollTop-element.clientHeight<=48;if(pinned.current){pending.current.clear();setUnread(0)}}}>
   <div ref={content}>
    {snapshot.activitiesTruncated?.includes(member.id)&&<p className="inline-warning">较早的执行记录已超出展示上限</p>}
    {!activities.length?<div className="execution-empty">{member.tool&&<p className="execution-tool-heading"><Wrench size={15}/><strong>{member.tool}</strong></p>}<p>尚无可读执行过程记录</p>{member.tool&&<p>已观测工具名称，参数与结果尚未采集</p>}{member.state==='completed'&&member.result&&<section className="execution-message"><strong>最近一轮输出</strong><MessageBody text={member.result} onOpenLink={onOpenLink}/></section>}</div>:activities.map((item,index)=>{
     const previous=activities[index-1],newTurn=!!previous&&!!item.turnId&&!!previous.turnId&&item.turnId!==previous.turnId
     return <div key={item.id}>{newTurn&&<div className="execution-turn"><span>新一轮执行</span><MessageTime at={item.at}/></div>}{item.kind==='tool'?<ToolActivity item={item}/>:<article className="execution-message" data-activity-id={item.id}><div className="execution-message-heading"><strong>{item.phase==='final_answer'?'本轮输出':'进展'}</strong><MessageTime at={item.at} source={item.source}/></div>{item.unavailableReason==='encrypted'?<p className="inline-warning">宿主密文，正文不可读</p>:<MessageBody text={item.text||''} onOpenLink={onOpenLink}/>} {item.truncated&&<p className="inline-warning">正文已截断，仅展示已捕获部分</p>}</article>}</div>
    })}
   </div>
  </div>
  {unread>0&&<div className="execution-new"><Button variant="outline" onClick={jump}><ArrowDown size={14}/>{unread} 条新活动 · 回到最新</Button></div>}
 </aside>
}
