import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import { AtSign, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Button } from './controls'
import { ReferenceButton, useReference } from './composer'
import { Character, isObservedRunning, memberColor, status } from './member'
import { MessageBody } from './MessageReader'
import { MessageTime } from './MessageTime'
import type { Member, Plan, Snapshot, WorkTask } from './types'
import { bodyStatus, bodyStatusLabel, missingMessageRefs } from './insights'
import { workPortY } from './layout'
import { progressGap, taskStatusLabel } from './planModel'

const labels:Record<string,string>={pending:'待开始',in_progress:'进行中',blocked:'受阻',completed:'已完成'}
const acceptanceLabels:Record<string,string>={pending:'待验收',passed:'验收通过',failed:'验收未通过',not_applicable:'不适用'}
export type WorkItem={id:string;ownerId:string;title:string;status:string;at:number;task?:WorkTask;plan?:Plan}
export type WorkReturn={ownerId:string;serial:number}
export function workItems(snapshot:Snapshot):WorkItem[]{
 return [...(snapshot.tasks||[]).map(task=>({id:`work:${task.id}`,ownerId:task.ownerId,title:task.title,status:task.status,at:task.updatedAt,task})),
  ...(snapshot.plans||[]).map(plan=>({id:`plan:${plan.agentId}`,ownerId:plan.agentId,title:'原生计划',status:plan.confirmed?(plan.steps.some(s=>s.status==='in_progress')?'in_progress':plan.steps.every(s=>s.status==='completed')?'completed':'pending'):'unconfirmed',at:plan.at,plan}))]
}
/** 固定高度叠卡；轮询保留历史阅读，关闭详情只回到真实运行中的工作。 */
export function WorkDeck({items,member,onOpen,returnRequest,active=true}:{items:WorkItem[];member?:Member;onOpen:(id:string,trigger:HTMLButtonElement)=>void;returnRequest?:WorkReturn;active?:boolean}){
 const {insert}=useReference()
 const current=isObservedRunning(member)?items.filter(t=>t.status==='in_progress').sort((a,b)=>b.at-a.at)[0]:undefined
 const [front,setFront]=useState(current?.id||items[0]?.id||'')
 const [leaving,setLeaving]=useState('')
 const frontRef=useRef(front),queued=useRef(''),switchTimer=useRef<ReturnType<typeof setTimeout>>()
 const order=useRef<string[]>([]),following=useRef(true),returned=useRef(0),viewport=useRef<HTMLDivElement>(null)
 order.current=[...order.current.filter(id=>items.some(t=>t.id===id)),...items.filter(t=>!order.current.includes(t.id)).map(t=>t.id)]
 // 旧前卡先移出裁切区再换层；快速操作合并到最后目标，避免反复重启动画。
 const show=useCallback((id:string)=>{
  if(!id||!order.current.includes(id))return
  if(switchTimer.current){queued.current=id;return}
  if(id===frontRef.current)return
  const old=frontRef.current;frontRef.current=id;setFront(id)
  if(!active||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return
  setLeaving(old)
  switchTimer.current=setTimeout(()=>{
   switchTimer.current=undefined;setLeaving('')
   const next=queued.current;queued.current='';if(next)show(next)
  },360)
 },[active])
 useEffect(()=>()=>{clearTimeout(switchTimer.current)},[])
 const index=Math.max(0,order.current.indexOf(front)),frontId=order.current[index]
 useEffect(()=>{
  if(queued.current&&!order.current.includes(queued.current))queued.current=''
  if(front!==frontId){frontRef.current=frontId||'';setFront(frontId||'')}
 },[front,frontId,items])
 const move=useCallback((direction:number)=>{following.current=false;const ids=order.current;show(ids[(Math.max(0,ids.indexOf(queued.current||frontRef.current))+direction+ids.length)%ids.length]||'')},[show])
 useEffect(()=>{if(active&&following.current&&current)show(current.id)},[active,current?.id,show])
 useEffect(()=>{if(active&&returnRequest?.ownerId===member?.id&&returnRequest&&returnRequest.serial!==returned.current){returned.current=returnRequest.serial;if(current){following.current=true;show(current.id)}}},[active,current?.id,returnRequest,member?.id,show])
 useEffect(()=>{
  const element=viewport.current;if(!active||!element||items.length<2)return
  let accumulated=0,lastSwitch=-Infinity
  const wheel=(event:WheelEvent)=>{
   if(event.ctrlKey||event.metaKey)return
   event.preventDefault();event.stopPropagation()
   const delta=Math.abs(event.deltaY)>=Math.abs(event.deltaX)?event.deltaY:event.deltaX
   if(!delta||performance.now()-lastSwitch<300)return
   const pixels=delta*(event.deltaMode===1?16:event.deltaMode===2?120:1)
   if(Math.sign(pixels)!==Math.sign(accumulated))accumulated=0
   accumulated+=pixels
   if(Math.abs(accumulated)<32)return
   move(Math.sign(accumulated));accumulated=0;lastSwitch=performance.now()
  }
  element.addEventListener('wheel',wheel,{passive:false});return()=>element.removeEventListener('wheel',wheel)
 },[active,items.length,move])
 if(!items.length)return null
 return <div className="work-deck nodrag nopan" data-front-task={frontId} data-single={items.length===1||undefined} style={member?memberColor(member):{'--agent-color':'var(--muted)'} as CSSProperties}>
  {items.length>1&&<div className="work-deck-toolbar"><span>{index+1} / {items.length}</span>{current&&frontId!==current.id&&<Button variant="ghost" onClick={()=>{following.current=true;show(current.id)}}>当前工作</Button>}<Button variant="ghost" aria-label="上一个任务" disabled={items.length<2} onClick={()=>move(-1)}><ChevronLeft size={14}/></Button><Button variant="ghost" aria-label="下一个任务" disabled={items.length<2} onClick={()=>move(1)}><ChevronRight size={14}/></Button></div>}
  <div className="work-deck-viewport nowheel" ref={viewport} onKeyDown={event=>{const direction=['ArrowDown','ArrowRight'].includes(event.key)?1:['ArrowUp','ArrowLeft'].includes(event.key)?-1:0;if(!direction)return;event.preventDefault();event.stopPropagation();move(direction)}}>
   {items.map(item=>{
    const depth=(order.current.indexOf(item.id)-index+items.length)%items.length,exiting=item.id===leaving,shown=depth<3||exiting,y=items.length===1?3:depth<3?57-depth*27:-124
    return <div className="work-card" key={item.id} data-stack-task={item.id} data-stack-size="fixed" data-depth={depth} data-current={depth===0} data-owner-active={item.status==='in_progress'&&isObservedRunning(member)||undefined}
     data-leaving={exiting||undefined} style={{'--stack-y':`${y}px`,'--stack-layer':items.length-depth,'--front-layer':items.length+1,zIndex:items.length-depth,transform:`translate3d(0,${y}px,0)`,opacity:shown?1:0,pointerEvents:shown&&!exiting?'auto':'none'} as CSSProperties} aria-hidden={!shown}>
     <button type="button" className="work-card-open" tabIndex={depth===0?0:-1} aria-current={depth===0?'true':undefined} aria-label={`${depth===0?'查看工作':'切换到工作'}：${item.title}`}
     onClick={event=>{event.stopPropagation();following.current=false;if(depth===0){onOpen(item.id,event.currentTarget);insert({kind:'task',id:item.task?.id||item.id,name:item.title})}else show(item.id)}}>
      <span className="work-card-heading"><strong>{item.title}</strong><span className="work-status" data-status={item.task&&progressGap(item.task,member)?'unconfirmed':item.status}>{item.task?taskStatusLabel(item.task,member):labels[item.status]||'更新未确认'}</span></span><span className="work-card-preview">{item.task?.goal||item.plan?.explanation||item.plan?.steps.map(s=>s.step).join('；')}</span>
     </button>
     {depth===0&&<ReferenceButton kind="task" id={item.task?.id||item.id} name={item.title} label={`将 ${item.title} 的任务引用添加到上下文`} className="button button-ghost work-card-reference" tabIndex={0}><AtSign size={15}/></ReferenceButton>}
    </div>
   })}
  </div>
 </div>
}
export type WorkNodeData={items:WorkItem[];member?:Member;onOpen:(id:string,trigger:HTMLButtonElement)=>void;returnRequest?:WorkReturn;active:boolean}
export function WorkNode({data}:NodeProps<Node<WorkNodeData>>){return <><Handle type="target" position={Position.Left} style={{top:workPortY(data.items.length)}}/><WorkDeck {...data}/></>}
export { PlanBoard as WorkPlans } from './PlanBoard'
/** 长结果先呈现原文片段；完整 Markdown 仅在展开后渲染，不留下不可见的链接焦点。 */
function WorkResult({text,onOpenLink}:{text:string;onOpenLink?:(url:string)=>Promise<unknown>}){
 const [expanded,setExpanded]=useState(false)
 const lengthy=text.length>600
 return <section className="work-detail-section work-result-context"><h3>任务结果</h3>
  {lengthy&&!expanded?<p className="work-result-excerpt">{text.slice(0,400)}…</p>:<MessageBody text={text} onOpenLink={onOpenLink}/>}
  {lengthy&&<Button variant="ghost" className="work-result-toggle" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?'收起完整结果':'展开完整结果'}<ChevronRight size={14}/></Button>}
 </section>
}
export function WorkDetails({item,snapshot={},onClose,onRead,onOpenLink}:{item:WorkItem;snapshot?:Snapshot;onClose:()=>void;onRead?:(id:string,trigger:HTMLButtonElement)=>void;onOpenLink?:(url:string)=>Promise<unknown>}){
 const heading=useRef<HTMLHeadingElement>(null)
 useEffect(()=>{heading.current?.focus({preventScroll:true})},[item.id])
 const task=item.task,owner=snapshot.members?.find(m=>m.id===item.ownerId)
 const ownerMessages=(snapshot.messages||[]).filter(m=>m.sender===item.ownerId||m.target===item.ownerId).sort((a,b)=>b.at-a.at)
 const linkedMessages=task?(snapshot.messages||[]).filter(message=>message.workId===task.id).sort((a,b)=>b.at-a.at):[]
 const messages=(linkedMessages.length?linkedMessages:ownerMessages.filter(message=>!message.workId)).slice(0,5)
 const relation=linkedMessages.length?'已关联当前任务':messages.length?'未观测到任务级关联；以下为负责人最近通讯':'未观测到负责人通讯'
 const missing=task?missingMessageRefs(task,snapshot):[]
 // 正常状态只显示一次；执行观测与任务记录不一致时，问题留在默认视图。
 const assessment=item.status==='completed'?'':!owner?'未观测到负责人，任务状态来自登记记录':owner.stale?'负责人状态待确认，任务记录仍未完成':task?progressGap(task,owner):owner.state==='completed'?'负责人本轮已结束，任务记录仍未完成':!['running','pendingInit'].includes(owner.state)?`负责人当前为${status(owner)}，任务记录仍未完成`:''
 const review=task&&(item.status==='completed'||task.result||task.acceptanceConclusion||task.acceptanceStatus&&task.acceptanceStatus!=='pending')
 const field=(label:string,text:string|undefined,className='')=>text?.trim()?<section className={`work-detail-section ${className}`}><h3>{label}</h3><MessageBody text={text} onOpenLink={onOpenLink}/></section>:null
 const requirements=task&&[['约束与来源',task.constraints],['验收条件',task.acceptance]].filter(([,text])=>text?.trim())
 const evidence=task&&[['已有证据',task.evidence],['结果证据',task.resultEvidence],['验收证据',task.acceptanceEvidence]].filter(([,text])=>text?.trim())
 const ownerResult=owner?.result&&owner.result!==task?.result?owner.result:''
 const result=task?.result?.trim()?<WorkResult key={item.id} text={task.result} onOpenLink={onOpenLink}/>:item.status==='completed'?<p className="muted work-result-missing">尚未登记任务结果</p>:null
 return <aside className="message-panel work-details-panel" aria-label="工作详情"><div className="reader-heading"><h2 tabIndex={-1} ref={heading}>{item.title}</h2><div className="reader-actions"><ReferenceButton kind="task" id={task?.id||item.id} name={item.title} label={`将 ${item.title} 的任务引用添加到上下文`}><AtSign size={16}/></ReferenceButton><Button variant="ghost" aria-label="关闭工作详情" onClick={onClose}><X size={16}/></Button></div></div><div className="reader-scroll">
  <div className="work-overview" aria-label="任务概况">{owner&&<Character member={owner} size={22} showState={false}/>}<strong>{owner?.name||item.ownerId}</strong><span className="work-status" data-status={item.status}>{task?taskStatusLabel(task,owner):labels[item.status]||'更新未确认'}</span></div>
  {review&&<section className="work-review" aria-label="独立验收" data-status={task.acceptanceStatus||'pending'}><strong>{acceptanceLabels[task.acceptanceStatus||'pending']}</strong>{task.acceptanceConclusion&&<MessageBody text={task.acceptanceConclusion} onOpenLink={onOpenLink}/>}</section>}
  {assessment&&<p className="inline-warning work-state-warning">{assessment}</p>}
  {task?<>
   {field('阻断',task.blockers,'work-blockers')}
   {task.blockers?.trim()&&field('下一步',task.next,'work-next')}
   {item.status==='completed'&&result}
   {field('目标',task.goal,'work-goal')}
   {!task.blockers?.trim()&&field('下一步',task.next,'work-next')}
   {item.status!=='completed'&&result}
   {!!requirements?.length&&<details key={`requirements:${item.id}`} className="work-fold work-requirements"><summary><span>任务要求</span><ChevronRight size={14}/></summary><div className="work-fold-body">{requirements.map(([label,text])=><div key={label}>{field(label!,text)}</div>)}</div></details>}
   {!!(evidence?.length||task.evidenceRefs?.length||task.acceptanceBy)&&<details key={`evidence:${item.id}`} className="work-fold work-evidence"><summary><span>验证与证据</span>{missing.length>0&&<small className="inline-warning">缺少 {missing.length} 条通讯</small>}<ChevronRight size={14}/></summary><div className="work-fold-body">
    {task.acceptanceBy&&<p className="work-scope-note">主控登记 · 验收版本 {task.acceptanceRevision}{task.acceptanceAt&&<> · <MessageTime at={task.acceptanceAt}/></>}</p>}
    {evidence?.map(([label,text])=><div key={label}>{field(label!,text)}</div>)}
    {!!task.evidenceRefs?.length&&<section className="work-detail-section"><h3>证据引用</h3>{missing.length>0&&<p className="inline-warning">当前快照缺少 {missing.length} 条通讯引用；保留原始 ID，不猜测替代消息。</p>}{task.evidenceRefs.map((ref,index)=>{
     const message=ref.kind==='message'?snapshot.messages?.find(m=>m.id===ref.reference&&m.workId===task.id):undefined
     return <div className="work-evidence-ref" key={index}><span>{({message:'通讯',file:'文件',verification:'验证记录'})[ref.kind]} · {ref.note}</span>{message&&onRead?<button className="work-communication" onClick={event=>onRead(ref.reference,event.currentTarget)}><span>{bodyStatusLabel[bodyStatus(message)]} · {message.text||message.tool||ref.reference}</span><small>已关联当前任务</small></button>:<code>{ref.reference}</code>}{ref.kind==='message'&&!message&&<small className="muted">当前快照未包含该关联通讯，引用保留</small>}</div>
    })}</section>}
   </div></details>}
  </>:<>{field('计划目标',item.plan?.explanation)}<div className="work-steps">{item.plan?.steps.map((s,i)=><div className="plan-step" key={i}><span className="step-marker">{i+1}</span><span>{s.step}</span><small>{labels[s.status]||s.status}</small></div>)}</div></>}
  {!!(ownerResult||messages.length)&&<details key={`activity:${item.id}`} className="work-fold work-activity"><summary><span>相关活动</span>{messages.length>0&&<small>{messages.length} 条通讯</small>}<ChevronRight size={14}/></summary><div className="work-fold-body">
   {field('负责人最近输出',ownerResult)}
   {messages.length>0&&<section className="work-detail-section work-communication-context"><h3>通讯证据</h3><p className="work-scope-note">{relation}</p>{messages.map(message=>{const name=(id:string)=>snapshot.members?.find(m=>m.id===id)?.name||id.slice(0,8);return <button className="work-communication" key={message.id} disabled={!onRead} onClick={event=>onRead?.(message.id,event.currentTarget)}><span>{name(message.sender)} @ {name(message.target)||message.targetLabel}</span><MessageTime at={message.at} source={message.source}/><span className="work-communication-preview">{bodyStatusLabel[bodyStatus(message)]} · {message.unavailableReason==='encrypted'?'正文不可恢复（宿主密文）':message.text||message.tool}{message.workId===task?.id?' · 已关联当前任务':' · 未关联当前任务'}</span></button>})}</section>}
  </div></details>}
  <details key={`record:${item.id}`} className="work-fold work-record"><summary><span>记录信息</span><ChevronRight size={14}/></summary><dl><dt>来源</dt><dd>{task?'插件工作记录':'原生计划'}</dd><dt>更新时间</dt><dd><MessageTime at={item.at}/></dd><dt>记录 ID</dt><dd className="mono">{task?.id||item.id}</dd>{task&&<><dt>登记状态</dt><dd>{labels[task.status]}</dd><dt>版本</dt><dd>{task.revision}</dd><dt>更新者</dt><dd>{snapshot.members?.find(m=>m.id===task.updatedBy)?.name||task.updatedBy}</dd></>}<dt>{item.status==='completed'?'历史负责人':'登记负责人'}</dt><dd>{owner?.name||item.ownerId}</dd><dt>负责人 ID</dt><dd className="mono">{item.ownerId}</dd><dt>成员状态</dt><dd>{owner?`当前：${status(owner)}`:'未观测到负责人'}</dd></dl></details>
 </div></aside>
}
