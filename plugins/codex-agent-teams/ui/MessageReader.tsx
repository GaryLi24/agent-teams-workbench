import { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkBreaks from 'remark-breaks'
import { Copy, X } from 'lucide-react'
import { Button } from './controls'
import { Character } from './member'
import { MessageTime } from './MessageTime'
import { ReaderBoundary } from './ReaderBoundary'
import type { Member, Message } from './types'
import { bodyStatus, bodyStatusLabel } from './insights'

/** 不执行原始 HTML，不自动加载消息中的外部图片。 */
export function MessageBody({text,onOpenLink}:{text:string;onOpenLink?:(url:string)=>Promise<unknown>}) {
 const [error,setError]=useState('')
 const link=(url:string)=>{void onOpenLink?.(url).catch(e=>setError(`链接未打开：${e instanceof Error?e.message:String(e)}`))}
 return <div className="message-document"><Markdown remarkPlugins={[remarkGfm,remarkBreaks]} skipHtml components={{
  a:({href,children})=>href?<a href={href} target="_blank" rel="noreferrer noopener" onClick={onOpenLink?e=>{e.preventDefault();link(href)}:undefined}>{children}</a>:<span>{children}</span>,
  img:({src,alt})=>src?<a href={src} target="_blank" rel="noreferrer noopener" onClick={onOpenLink?e=>{e.preventDefault();link(src)}:undefined}>{alt||'查看图片'}</a>:<span>{alt||'图片'}</span>,
 }}>{text}</Markdown>{error&&<p className="inline-warning" role="status">{error}</p>}</div>
}
export function MessageReader({message,members,onClose,onSelectMember,onOpenLink}:{message:Message;members:Member[];sessionId?:string;onClose:()=>void;onSelectMember:(id:string)=>void;onOpenLink:(url:string)=>Promise<unknown>}) {
 const [manualCopy,setManualCopy]=useState(false),[manualText,setManualText]=useState(''),[manualLabel,setManualLabel]=useState('手动复制通讯原文'),[notice,setNotice]=useState('')
 const title=useRef<HTMLHeadingElement>(null),currentId=useRef(message.id)
 currentId.current=message.id
 useEffect(()=>{setManualCopy(false);setManualText('');setManualLabel('手动复制通讯原文');setNotice('');title.current?.focus({preventScroll:true})},[message.id])
 const participant=(id:string,fallback:string)=>{
  const member=members.find(m=>m.id===id)
  return <button className="message-participant" aria-label={`在画布中选中 ${member?.name||fallback||id.slice(0,8)}`} onClick={()=>id&&onSelectMember(id)} disabled={!member}>{member&&<Character member={member} size={26}/>}<span>{member?.name||fallback||id.slice(0,8)||'未识别目标'}</span></button>
 }

 const copy=async()=>{const id=message.id;setManualText(message.text);setManualLabel('手动复制通讯原文');setManualCopy(false);try{await navigator.clipboard.writeText(message.text);if(currentId.current!==id)return;setManualCopy(false);setNotice('已复制原文')}catch(e){if(currentId.current!==id)return;setManualCopy(true);setNotice(`无法自动复制，请从下方原文手动复制：${e instanceof Error?e.message:String(e)}`)}}
 return <aside className="message-panel message-reader-panel" aria-label="通讯详情">
  <div className="reader-heading"><h2 tabIndex={-1} ref={title}>通讯详情</h2><div className="reader-actions">{message.unavailableReason!=='encrypted'&&<Button variant="ghost" aria-label="复制通讯原文" onClick={()=>void copy()}><Copy size={14}/>复制原文</Button>}<Button variant="ghost" aria-label="关闭通讯详情" onClick={onClose}><X size={16}/></Button></div></div>
  <ReaderBoundary key={message.id}><div className="reader-scroll"><div className="message-participants">{participant(message.sender,'')}<span className="message-route-at" aria-hidden="true">@</span>{participant(message.target,message.targetLabel)}</div>
   <div className="reader-meta"><MessageTime at={message.at} source={message.source}/><span>{message.outcome}</span><span className={'message-status message-status-'+bodyStatus(message)}>{bodyStatusLabel[bodyStatus(message)]}</span>{message.workId&&<span>任务：{message.workId}</span>}</div>
   {message.truncated&&<p className="inline-warning">本条超过 12000 字符捕获上限，当前仅有已捕获部分。</p>}
   {message.unavailableReason==='encrypted'?<p className="inline-warning" role="status">正文不可恢复：宿主未提供公开明文副本，保留调用事实。</p>:<MessageBody key={message.id} text={message.text||message.tool} onOpenLink={onOpenLink}/>} 
   {notice&&<p className="notice" role="status">{notice}</p>}
   {manualCopy&&<pre className="message-raw" tabIndex={0} aria-label={manualLabel}>{manualText}</pre>}
   <details className="message-info"><summary>元信息</summary><dl><dt>调用 ID</dt><dd className="mono">{message.id}</dd><dt>工具</dt><dd>{message.tool}</dd><dt>来源</dt><dd>{message.source==='hook'?'Hooks':message.source==='transcript'?'转录补充':'未记录'}</dd>{message.bodySource==='sender-record'&&<><dt>正文来源</dt><dd>发送者登记；宿主密文无法独立比对</dd><dt>登记时间</dt><dd><MessageTime at={message.bodyRecordedAt} source="sender-record"/></dd></>}</dl></details>
  </div></ReaderBoundary>
 </aside>
}
