import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDown, ChevronDown, ChevronRight, MessagesSquare, UserRound, X } from 'lucide-react'
import { Button, Select } from './controls'
import { MessageTime } from './MessageTime'
import { Character } from './member'
import { ReferenceButton } from './composer'
import type { Member, Message } from './types'
import { bodyStatus, bodyStatusLabel, filterLabel, matchesMessageFilter, type MessageFilter } from './insights'

export function MessageList({messages,members,leadId,active=true,filter='all',onFilterChange,onClearFilter,onSelect,onRead,toolbarTarget}:{messages:Message[];members:Member[];leadId?:string;active?:boolean;filter?:MessageFilter;onFilterChange?:(filter:MessageFilter)=>void;onClearFilter?:()=>void;onSelect:(id:string)=>void;onRead:(id:string,trigger:HTMLButtonElement)=>void;toolbarTarget?:HTMLElement|null}) {
 const [sender,setSender]=useState(''),[unread,setUnread]=useState(0)
 const viewport=useRef<HTMLDivElement>(null),content=useRef<HTMLDivElement>(null)
 const pinned=useRef(true),seen=useRef<Set<string>|null>(null),newIds=useRef(new Set<string>()),scope=useRef('')
 const memberById=new Map(members.map(member=>[member.id,member]))
 const rootId=leadId||members.find(member=>member.role==='lead')?.id
 const name=(id:string,fallback='')=>memberById.get(id)?.name||fallback||id.slice(0,8)||'未识别成员'
 const senders=[...new Set(messages.map(message=>message.sender))]
 // 发送者离开可发送列表后仍保留其历史筛选，不按成员运行状态丢消息。
 const selectedSender=senders.includes(sender)?sender:''
 const visible=useMemo(()=>messages.filter(message=>(!selectedSender||message.sender===selectedSender)&&matchesMessageFilter(message,filter)).sort((a,b)=>{
  const at=(value:number)=>Number.isFinite(value)?value:0
  return at(a.at)-at(b.at)||a.id.localeCompare(b.id)
 }),[messages,selectedSender,filter])
 const ids=visible.map(message=>message.id).join('\n')
 const jumpToLatest=()=>{
  const element=viewport.current
  if(element)element.scrollTop=element.scrollHeight
  pinned.current=true;newIds.current.clear();setUnread(0)
 }
 useLayoutEffect(()=>{
  if(!active)return
  const currentScope=filter+'\n'+selectedSender,currentIds=new Set(visible.map(message=>message.id))
  if(!seen.current||scope.current!==currentScope){scope.current=currentScope;seen.current=currentIds;jumpToLatest();return}
  for(const id of currentIds)if(!seen.current.has(id))newIds.current.add(id)
  for(const id of newIds.current)if(!currentIds.has(id))newIds.current.delete(id)
  seen.current=currentIds
  if(pinned.current)jumpToLatest()
  else setUnread(newIds.current.size)
 },[active,filter,selectedSender,ids])
 // 正文更新、换行或桌面面板尺寸变化时，仅跟随正在阅读最新消息的用户。
 useLayoutEffect(()=>{
  if(!active||!viewport.current||!content.current||typeof ResizeObserver==='undefined')return
  const observer=new ResizeObserver(()=>{if(pinned.current)jumpToLatest()})
  observer.observe(viewport.current);observer.observe(content.current)
  return()=>observer.disconnect()
 },[active])
 const participant=(id:string,fallback='')=><button className="message-member" aria-label={'在画布中选中 '+name(id,fallback)} disabled={!memberById.has(id)} onClick={()=>onSelect(id)}>{name(id,fallback)}</button>
 const recipient=(id:string,fallback='')=>{
  const targetName=name(id,fallback),member=memberById.get(id)
  return <span className="message-recipient" aria-label={`接收者 ${targetName}`}><span className="message-route-at" aria-hidden="true">@</span>{member&&id!==rootId?<ReferenceButton kind="agent" id={id} name={targetName} label={`引用接收者 ${targetName} 到上下文`} className="message-recipient-reference"><span>{targetName}</span></ReferenceButton>:<span className="message-recipient-static" title={`接收者 ${targetName}`}>{targetName}</span>}</span>
 }
 const clear=()=>{setSender('');onClearFilter?.()}
 const filters=<div className="message-filters" role="group" aria-label="通讯筛选">
  <Select.Root value={selectedSender||'_all'} onValueChange={value=>setSender(value==='_all'?'':value)}><Select.Trigger className="message-filter-select" aria-label="发送者筛选"><Select.Value placeholder="全部成员"/><Select.Icon><ChevronDown size={12}/></Select.Icon></Select.Trigger><Select.Portal><Select.Content className="select-content" position="popper" sideOffset={5} collisionPadding={8}><Select.Viewport>
   <Select.Item value="_all" className="select-item"><Select.ItemText>全部成员</Select.ItemText><Select.ItemIndicator>✓</Select.ItemIndicator></Select.Item>
   {senders.map(id=><Select.Item key={id} value={id} className="select-item"><Select.ItemText><span className="message-filter-member">{memberById.has(id)&&<Character member={memberById.get(id)!} size={16} showState={false}/>}<span>{name(id)}</span></span></Select.ItemText><Select.ItemIndicator>✓</Select.ItemIndicator></Select.Item>)}
  </Select.Viewport></Select.Content></Select.Portal></Select.Root>
  <Select.Root value={filter} onValueChange={value=>onFilterChange?.(value as MessageFilter)}><Select.Trigger className="message-filter-select" aria-label="正文状态筛选"><Select.Value/><Select.Icon><ChevronDown size={12}/></Select.Icon></Select.Trigger><Select.Portal><Select.Content className="select-content" position="popper" sideOffset={5} collisionPadding={8}><Select.Viewport>{Object.entries(filterLabel).map(([value,label])=><Select.Item key={value} value={value} className="select-item"><Select.ItemText>{label}</Select.ItemText><Select.ItemIndicator>✓</Select.ItemIndicator></Select.Item>)}</Select.Viewport></Select.Content></Select.Portal></Select.Root>
  {(selectedSender||filter!=='all')&&<Button variant="ghost" aria-label="清除通讯筛选" onClick={clear}><X size={13}/></Button>}
 </div>
 return <section className="message-chat" aria-label="团队通讯">
  {active&&(toolbarTarget?createPortal(filters,toolbarTarget):<div className="message-filters-local">{filters}</div>)}
  <div ref={viewport} className="message-timeline" tabIndex={0} aria-label="通讯时间线" onScroll={event=>{
   const element=event.currentTarget
   if(!active||!element.clientHeight)return
   pinned.current=element.scrollHeight-element.clientHeight-element.scrollTop<=48
   if(pinned.current){newIds.current.clear();setUnread(0)}
  }}>
   <div ref={content} className="message-timeline-content">
    {!visible.length?<div className="empty small"><MessagesSquare size={28}/><p>当前筛选没有匹配通讯</p>{(selectedSender||filter!=='all')&&<Button variant="outline" onClick={clear}>清除筛选</Button>}</div>:visible.map(message=>{
     const member=memberById.get(message.sender),status=bodyStatus(message)
     return <article className="message-chat-row" key={message.id} data-message-id={message.id} data-side={message.sender===rootId?'right':'left'}>
      {member&&message.sender!==rootId?<ReferenceButton kind="agent" id={member.id} name={member.name} label={`将 ${member.name} 的成员引用添加到上下文`} className="message-avatar"><Character member={member} size={28} showState={false}/></ReferenceButton>:<span className="message-avatar">{member?<Character member={member} size={28} showState={false}/>:<UserRound size={24}/>}</span>}
      <div className="message-chat-item">
       <div className="message-chat-heading">{participant(message.sender)}{recipient(message.target,message.targetLabel)}</div>
       <button className="message-bubble" onClick={event=>onRead(message.id,event.currentTarget)} aria-label={'阅读通讯：'+name(message.sender)+' @ '+name(message.target,message.targetLabel)}><span className="message-preview">{message.unavailableReason==='encrypted'?'正文不可恢复（宿主密文）':message.text||message.tool}</span><ChevronRight size={13} aria-hidden="true"/></button>
       <div className="message-chat-meta"><MessageTime at={message.at} source={message.source}/><span className={'message-status message-status-'+status}>{bodyStatusLabel[status]}</span>{message.truncated&&status==='sender_recorded'&&<span className="message-status message-status-truncated">正文已截断</span>}{message.workId&&<span className="message-work" title={message.workId}>任务：{message.workId}</span>}{message.outcome&&<span>{message.outcome}</span>}</div>
      </div>
     </article>
    })}
   </div>
  </div>
  {unread>0&&<div className="message-new"><Button variant="outline" onClick={jumpToLatest}><ArrowDown size={14}/>{unread} 条新通讯 · 回到最新</Button></div>}
 </section>
}
