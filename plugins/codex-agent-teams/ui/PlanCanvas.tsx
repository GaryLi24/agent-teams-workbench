import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { ArrowRight, Check, ChevronRight, GripVertical, Plus, Search, X } from 'lucide-react'
import { Button } from './controls'
import { Character } from './member'
import { submitPlan } from './submitPlan'
import { PlanSelect } from './PlanRequestDialog'
import { stages, taskSignal, workStage } from './planModel'
import { AUTO_OWNER, arrangementInputs, newArrangement, taskArrangement, type Arrangement } from './planCanvasModel'
import type { PlanBoardProps } from './PlanBoard'
import type { PlanRequest, WorkTask } from './types'

type Editor = {key:string;row:Arrangement}
const DRAG_TYPE='application/x-agent-teams-task'

/** 列位置表达安排意图；真实 owner、revision 和状态始终来自快照。 */
export function PlanColumns({snapshot,onOpen,host=null,onPrepared=()=>{}}:PlanBoardProps){
 const [changes,setChanges]=useState<Arrangement[]>([])
 const [editor,setEditor]=useState<Editor|null>(null),[selected,setSelected]=useState<string[]>([])
 const [selecting,setSelecting]=useState(false)
 const [search,setSearch]=useState(''),[searchOpen,setSearchOpen]=useState(false),[showDone,setShowDone]=useState(false)
 const [expanded,setExpanded]=useState<string[]>([]),[dropOwner,setDropOwner]=useState(''),[dragging,setDragging]=useState(false)
 const [busy,setBusy]=useState(false),[errors,setErrors]=useState<Record<string,string>>({}),[submitted,setSubmitted]=useState<string[]>([])
 const locked=useRef(false),dragKeys=useRef<string[]>([]),retries=useRef<Record<string,Arrangement[]>>({}),cards=useRef(new Map<string,HTMLElement>())
 const tasks=snapshot.tasks||[],members=snapshot.members||[],requests=snapshot.requests||[]
 const editable=!!host&&!!snapshot.sessionId&&!busy
 useEffect(()=>{
  setChanges(old=>old.filter(row=>!arrangementInputs(row).every(input=>{
   const request=requests.find(request=>request.id===input.id)
   return request?.state==='applied'&&tasks.some(task=>task.id===request.taskId&&task.revision>=(request.taskRevision||Infinity))
  })))
 },[snapshot.requests,snapshot.tasks])
 // 已保存但未落实的新任务留在任务列，不另设请求记录区，也不自动重发。
 const pendingCreates=requests.filter(request=>request.input.kind==='create'&&request.state!=='applied'&&!changes.some(row=>row.id===request.id)).map(request=>({...newArrangement(request.input.ownerId||AUTO_OWNER),id:request.id,title:request.title,instructions:request.input.instructions,acceptance:request.input.acceptance||'',inputs:[request.input]}))
 const pendingUpdates=tasks.flatMap(task=>{
  if(changes.some(row=>row.taskId===task.id))return []
  const request=requests.filter(value=>value.input.taskId===task.id&&['prepared','started'].includes(value.state)).sort((a,b)=>b.createdAt-a.createdAt)[0]
  return request?[{...taskArrangement(task),id:request.id,revision:request.input.expectedRevision,ownerId:request.input.ownerId||task.ownerId,inputs:[request.input]}]:[]
 })
 const rows=[...changes,...pendingCreates,...pendingUpdates]
 const name=(id:string)=>id===AUTO_OWNER?'主 Agent 分配':members.find(member=>member.id===id)?.name||`未观测 · ${id.slice(0,8)}`
 const ownerOptions=[{value:AUTO_OWNER,label:'交给主 Agent 分配'},...members.map(member=>({value:member.id,label:member.name}))]
 const keyOf=(row:Arrangement)=>row.taskId||row.id
 const changeFor=(key:string)=>rows.find(row=>keyOf(row)===key)
 const rowFor=(key:string)=>changeFor(key)|| (tasks.find(task=>task.id===key)?taskArrangement(tasks.find(task=>task.id===key)!):undefined)
 const isWaiting=(row:Arrangement)=>arrangementInputs(row).some(input=>{
  const request=requests.find(value=>value.id===input.id)
  return request?.state==='started'||(request?.state!=='applied'&&request?.state!=='rejected'&&submitted.includes(input.id))
 })
 const send=async(next:Arrangement[])=>{
  if(locked.current||!editable||!next.length)return
  locked.current=true;setBusy(true)
  const keys=next.map(keyOf)
  setChanges(old=>[...old.filter(row=>!keys.includes(keyOf(row))),...next])
  setErrors(old=>Object.fromEntries(Object.entries(old).filter(([key])=>!keys.includes(key))))
  setEditor(null);setSelected([]);setSelecting(false)
  try{
   const saved=await submitPlan(host,snapshot.sessionId,next.flatMap(arrangementInputs))
   setSubmitted(old=>[...new Set([...old,...saved.map(request=>request.id)])]);onPrepared()
  }catch(reason){for(const key of keys)retries.current[key]=next;setErrors(old=>({...old,...Object.fromEntries(keys.map(key=>[key,reason instanceof Error?reason.message:String(reason)]))}));onPrepared()}
  finally{locked.current=false;setBusy(false);requestAnimationFrame(()=>cards.current.get(keys[0]!)?.scrollIntoView?.({block:'nearest'}))}
 }
 const assign=(keys:string[],ownerId:string)=>{
  if(!editable)return
  const next=keys.map(rowFor).filter((row):row is Arrangement=>!!row&&!isWaiting(row)&&row.ownerId!==ownerId&&!rows.some(value=>keyOf(value)===keyOf(row))).map(row=>({...row,id:crypto.randomUUID(),transferId:crypto.randomUUID(),ownerId}))
  void send(next)
 }
 const save=(event:FormEvent)=>{event.preventDefault();if(editor&&editable)void send([{...editor.row,changed:true}])}
 const beginNew=(ownerId:string)=>{if(!editable)return;setSelecting(false);setSelected([]);setEditor({key:'new',row:newArrangement(ownerId)})}
 const beginEdit=(task:WorkTask)=>{if(!editable)return;setSelecting(false);setSelected([]);setEditor({key:task.id,row:changeFor(task.id)||taskArrangement(task)})}
 const startDrag=(event:DragEvent,key:string)=>{
  if(!editable||rows.some(row=>keyOf(row)===key)){event.preventDefault();return}
  dragKeys.current=selected.includes(key)?selected:[key];event.dataTransfer.setData(DRAG_TYPE,JSON.stringify(dragKeys.current));event.dataTransfer.effectAllowed='move';setDragging(true)
 }
 const drop=(event:DragEvent,ownerId:string)=>{event.preventDefault();if(event.dataTransfer.types.includes(DRAG_TYPE))assign(dragKeys.current,ownerId);setDropOwner('');setDragging(false);dragKeys.current=[]}
 const hasOwner=(id:string)=>tasks.some(task=>(changeFor(task.id)?.ownerId||task.ownerId)===id)||rows.some(row=>row.ownerId===id)||editor?.row.ownerId===id
 const ownerIds=[...(hasOwner(AUTO_OWNER)?[AUTO_OWNER]:[]),...members.filter(member=>member.id!==snapshot.sessionId||hasOwner(member.id)).map(member=>member.id),...tasks.map(task=>task.ownerId).filter(id=>!members.some(member=>member.id===id))].filter((id,index,all)=>all.indexOf(id)===index)
 const visibleTasks=tasks.filter(task=>showDone||workStage(task)!=='done')
 const items=[...visibleTasks.map(task=>({key:task.id,task,row:changeFor(task.id)})),...rows.filter(row=>!row.taskId).map(row=>({key:row.id,task:undefined,row}))]
 const visible=items.filter(item=>!search.trim()||[item.row?.title||item.task?.title,item.row?.instructions||item.task?.goal,name(item.row?.ownerId||item.task?.ownerId||AUTO_OWNER)].some(text=>text?.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())))
 const done=tasks.filter(task=>workStage(task)==='done').length
 const editorTooLong=!!editor?.row.taskId&&arrangementInputs({...editor.row,changed:true}).some(input=>input.instructions.length>12000)
 const editorForm=()=>editor&&<form className="assignment-editor" onSubmit={save} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();setEditor(null)}}}>
  <label>任务名称<input autoFocus required maxLength={200} value={editor.row.title} onChange={event=>setEditor({...editor,row:{...editor.row,title:event.target.value}})}/></label>
  <label>任务要求<textarea required rows={3} maxLength={12000} value={editor.row.instructions} onChange={event=>setEditor({...editor,row:{...editor.row,instructions:event.target.value}})}/></label>
  <label>验收条件（选填）<textarea rows={2} maxLength={12000} value={editor.row.acceptance} onChange={event=>setEditor({...editor,row:{...editor.row,acceptance:event.target.value}})}/></label>
  {editorTooLong&&<p className="plan-form-error" role="alert">任务名称、要求与验收条件合计不能超过 12000 字符。</p>}<div><Button type="button" variant="ghost" onClick={()=>setEditor(null)}>取消</Button><Button type="submit" disabled={!editor.row.title.trim()||!editor.row.instructions.trim()||editorTooLong}><Check size={14}/>{editor.row.taskId?'保存并执行':'创建并执行'}</Button></div>
 </form>
 return <div className="assignment-board">
  <div className="assignment-toolbar">
   {searchOpen?<div className="plan-search"><Search size={14}/><input autoFocus aria-label="搜索分工任务" placeholder="搜索任务或成员" value={search} onChange={event=>setSearch(event.target.value)}/><Button variant="ghost" aria-label="关闭分工搜索" onClick={()=>{setSearch('');setSearchOpen(false)}}><X size={14}/></Button></div>:<Button variant="ghost" aria-label="搜索分工任务" onClick={()=>setSearchOpen(true)}><Search size={16}/></Button>}
   {done>0&&<Button variant="ghost" aria-pressed={showDone} onClick={()=>setShowDone(value=>!value)}>已结束 {done}</Button>}
   <span className="assignment-total">{items.length} 项任务</span>{(dragging||selected.length>0)&&<Button variant="ghost" className="assignment-auto-target" data-drop={dropOwner===AUTO_OWNER||undefined} disabled={!editable||!!editor} onClick={()=>assign(selected,AUTO_OWNER)} onDragOver={event=>{if(editable&&event.dataTransfer.types.includes(DRAG_TYPE)){event.preventDefault();setDropOwner(AUTO_OWNER)}}} onDragLeave={()=>setDropOwner('')} onDrop={event=>drop(event,AUTO_OWNER)}>交给主 Agent 分配</Button>}
   {items.filter(item=>!item.row).length>1&&!selecting&&<Button variant="ghost" disabled={!editable||!!editor} onClick={()=>setSelecting(true)}>批量分配</Button>}
   <Button disabled={!editable||!!editor} onClick={()=>beginNew(AUTO_OWNER)}><Plus size={14}/>新增任务</Button>
  </div>
  {selecting&&<div className="assignment-selection"><strong>已选 {selected.length} 项</strong><PlanSelect label="批量安排负责人" value="" onChange={ownerId=>assign(selected,ownerId)} disabled={!editable||!selected.length} options={ownerOptions}/><Button variant="ghost" onClick={()=>{setSelected([]);setSelecting(false)}}>取消选择</Button></div>}
  <div className="assignment-lanes" data-dragging={dragging||undefined}>{!ownerIds.length&&<div className="empty small"><p>尚无已登记任务</p></div>}
   {ownerIds.map(ownerId=>{
    const member=members.find(row=>row.id===ownerId),column=visible.filter(item=>(item.row?.ownerId||item.task?.ownerId)===ownerId)
    return <section key={ownerId} className="assignment-lane" aria-label={`${name(ownerId)}的任务`} data-owner-id={ownerId} data-drop={dropOwner===ownerId||undefined}
     onDragOver={event=>{if(editable&&event.dataTransfer.types.includes(DRAG_TYPE)){event.preventDefault();event.dataTransfer.dropEffect='move';setDropOwner(ownerId)}}}
     onDragLeave={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))setDropOwner('')}} onDrop={event=>drop(event,ownerId)}>
     <div className="assignment-lane-head">{member?<Character member={member} size={24} showState={false}/>:<span className="assignment-auto"><Plus size={17}/></span>}<strong>{name(ownerId)}</strong><span>{column.length}</span><Button variant="ghost" aria-label={`为${name(ownerId)}新增任务`} disabled={!editable||!!editor} onClick={()=>beginNew(ownerId)}><Plus size={15}/></Button></div>
     <div className="assignment-stack">
      {column.map(({key,task,row})=>{
       const owner=task?members.find(value=>value.id===task.ownerId):undefined
       const stage=task?workStage(task,owner):null,signal=task?taskSignal(task,owner):{label:'要求',text:row?.instructions||''},open=expanded.includes(key)
       const inputs=row?arrangementInputs(row):[],receipts=inputs.map(input=>requests.find(request=>request.id===input.id)).filter((value):value is PlanRequest=>!!value)
       const waiting=!!row&&isWaiting(row)
       const state=receipts.some(value=>value.state==='rejected')?'未采纳':receipts.some(value=>value.state==='started')?'主 Agent 处理中':busy&&!!row?'提交中…':waiting?'等待主 Agent':'尚未确认提交'
       return <article key={key} ref={node=>{if(node)cards.current.set(key,node);else cards.current.delete(key)}} className="assignment-card" data-task-id={key} data-pending={!!row||undefined} data-selected={selected.includes(key)||undefined} draggable={editable&&!row&&editor?.key!==key} onDragStart={event=>startDrag(event,key)} onDragEnd={()=>{setDropOwner('');setDragging(false);dragKeys.current=[]}}>
        <div className="assignment-card-meta">{selecting&&<label className="assignment-check"><input type="checkbox" aria-label={`选择用于批量分配：${row?.title||task?.title}`} disabled={!editable||!!row} checked={selected.includes(key)} onChange={event=>setSelected(old=>event.target.checked?[...old,key]:old.filter(id=>id!==key))}/></label>}<span className="assignment-stage" data-stage={stage}>{stage?stages.find(value=>value.id===stage)?.label:state}</span><GripVertical size={14} className="assignment-grip" aria-hidden="true"/></div>
        {editor?.key===key?editorForm():<>
         <button className="assignment-title" disabled={!editable||!!row} onClick={()=>task&&beginEdit(task)}>{row?.title||task?.title}</button>
         {row?.taskId&&<div className="assignment-change"><span>{state}</span>{row.taskId&&row.ownerId!==row.fromOwnerId&&<span>{name(row.fromOwnerId!)}<ArrowRight size={12}/>{name(row.ownerId)}</span>}</div>}
         {signal&&<button className="assignment-signal" data-stage={stage} aria-expanded={open} onClick={()=>setExpanded(old=>open?old.filter(id=>id!==key):[...old,key])}><span>{signal.label}</span><p>{signal.text||'尚未登记'}</p><ChevronRight size={13}/></button>}
         {open&&(task||row)&&<div className="assignment-expanded"><p className="preserve">{signal?.text}</p>{task?.resultEvidence&&<p className="preserve">{task.resultEvidence}</p>}{task&&<Button variant="ghost" onClick={event=>onOpen(`work:${task.id}`,event.currentTarget)}>完整记录<ChevronRight size={13}/></Button>}</div>}
         <div className="assignment-card-foot"><PlanSelect label={`安排${row?.title||task?.title}的负责人`} value={row?.ownerId||task!.ownerId} disabled={!editable||!!row} onChange={value=>assign([key],value)} options={ownerOptions.concat(member||ownerId===AUTO_OWNER?[]:[{value:ownerId,label:name(ownerId)}])}/>{row&&!waiting&&!receipts.some(value=>value.state==='rejected')&&<Button variant="ghost" disabled={!editable} onClick={()=>void send(retries.current[key]||[row])}>重试提交</Button>}</div>
         {errors[key]&&<p role="alert" className="plan-form-error">{errors[key]}</p>}
         {receipts.find(value=>value.state==='rejected')?.note&&<p className="plan-form-error">{receipts.find(value=>value.state==='rejected')?.note}</p>}
         {row&&task&&task.revision!==row.revision&&<p className="assignment-conflict" role="status">任务已更新到版本 {task.revision}，请重新打开任务后安排。</p>}
        </>}
       </article>
      })}
      {editor?.key==='new'&&editor.row.ownerId===ownerId&&editorForm()}
      {!column.length&&!(editor?.key==='new'&&editor.row.ownerId===ownerId)&&<span className="assignment-lane-empty">{dragging?'放到这里安排':search.trim()?'无匹配任务':'暂无任务'}</span>}
      <Button className="assignment-inline-add" variant="ghost" disabled={!editable||!!editor} onClick={()=>beginNew(ownerId)}><Plus size={14}/>添加任务</Button>
     </div>
    </section>
   })}
  </div>
 </div>
}
