import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, Tip } from './controls'
import { draftReference } from './draft'
import { attachReference, type ReferenceHost } from './referenceContext'
type Action={kind:'agent'|'task';id:string;name:string}
const DraftContext=createContext<{busy:boolean;insert:(action:Action)=>void}>({busy:true,insert:()=>{}})
export const useReference=()=>useContext(DraftContext)
export function DraftProvider({host,children}:{host:ReferenceHost|null;children:ReactNode}){
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState<{text:string;reference:string;copy:boolean}|null>(null)
 const pending=useRef(false),mounted=useRef(true),queue=useRef<Action[]>([])
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[])
 useEffect(()=>{if(!notice||notice.copy)return;const timer=setTimeout(()=>setNotice(null),3500);return()=>clearTimeout(timer)},[notice])
 const insert=async(action:Action)=>{
  queue.current.push(action)
  if(pending.current)return
  pending.current=true;setBusy(true);setNotice(null)
  try{
   // 连续打开不同详情时按顺序合并附件，避免请求覆盖或静默丢掉后一次点击。
   while(queue.current.length&&mounted.current){
    const next=queue.current.shift()!
    let reference=''
    try{
     reference=draftReference(next.kind,next.id)
     const result=await attachReference(host,reference,`${next.kind==='agent'?'成员':'任务'} · ${next.name}`)
     if(mounted.current&&result==='unsupported')setNotice({text:'当前宿主未声明上下文附件及同步能力',reference,copy:true})
    }catch(error){if(mounted.current)setNotice({text:error instanceof Error?error.message:String(error),reference,copy:true})}
   }
  }
  finally{pending.current=false;if(mounted.current)setBusy(false)}
 }
 const copy=async()=>{
  if(!notice)return
  try{await navigator.clipboard.writeText(notice.reference);if(mounted.current)setNotice({...notice,text:'已复制引用，请在原生输入框粘贴',copy:false})}
  catch{if(mounted.current)setNotice({...notice,text:'复制失败，请手动复制引用',copy:true})}
 }
 return <DraftContext.Provider value={{busy,insert:action=>void insert(action)}}>{children}{notice&&<div className="draft-notice nodrag nopan" role="status"><span>{notice.text}</span>{notice.copy&&<><code>{notice.reference}</code><Button variant="ghost" onClick={()=>void copy()}>复制引用</Button></>}<Button variant="ghost" aria-label="关闭引用提示" onClick={()=>setNotice(null)}>关闭</Button></div>}</DraftContext.Provider>
}
export function ReferenceButton({kind,id,name,label,className,tabIndex,children}:{kind:'agent'|'task';id:string;name:string;label:string;className?:string;tabIndex?:number;children:ReactNode}){
 const {busy,insert}=useContext(DraftContext)
 return <Tip label={label}><button type="button" className={`${className||'button button-ghost'} nodrag nopan nowheel`} aria-label={label} tabIndex={tabIndex} disabled={busy||!id} aria-busy={busy} onKeyDown={event=>event.stopPropagation()} onClick={event=>{event.stopPropagation();insert({kind,id,name})}}>{children}</button></Tip>
}
