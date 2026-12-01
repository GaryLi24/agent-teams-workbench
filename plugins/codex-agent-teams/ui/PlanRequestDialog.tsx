import { useId, useRef, useState, type FormEvent } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import type { App } from '@modelcontextprotocol/ext-apps'
import { ArrowUpRight, ChevronDown, X } from 'lucide-react'
import { Button, Select } from './controls'
import { submitPlan } from './submitPlan'
import { requestKindLabels } from './planModel'
import type { PlanRequestInput, Snapshot, WorkTask } from './types'

export function PlanSelect({label,value,onChange,options,disabled=false,id}:{label:string;value:string;onChange:(value:string)=>void;options:{value:string;label:string}[];disabled?:boolean;id?:string}){
 return <Select.Root value={value} onValueChange={onChange} disabled={disabled}><Select.Trigger id={id} className="plan-select" aria-label={label}><Select.Value/><Select.Icon><ChevronDown size={13}/></Select.Icon></Select.Trigger><Select.Portal><Select.Content className="select-content" position="popper" sideOffset={5} collisionPadding={12}><Select.Viewport>{options.map(option=><Select.Item className="select-item" key={option.value} value={option.value}><Select.ItemText>{option.label}</Select.ItemText><Select.ItemIndicator>✓</Select.ItemIndicator></Select.Item>)}</Select.Viewport></Select.Content></Select.Portal></Select.Root>
}

type Props={snapshot:Snapshot;task?:WorkTask;host:App|null;trigger:HTMLButtonElement|null;onClose:()=>void;onPrepared:()=>void}
/** 点击提交即交给当前主会话；内部请求字段不放进用户输入框。 */
export function PlanRequestDialog({snapshot,task,host,trigger,onClose,onPrepared}:Props){
 const prefix=useId(),id=useRef(crypto.randomUUID()),locked=useRef(false)
 const [kind,setKind]=useState<PlanRequestInput['kind']>(task?'amend':'create')
 const [title,setTitle]=useState(''),[instructions,setInstructions]=useState(''),[acceptance,setAcceptance]=useState('')
 const [ownerId,setOwnerId]=useState('auto'),[error,setError]=useState(''),[busy,setBusy]=useState(false),[attempted,setAttempted]=useState(false)
 const members=snapshot.members||[]
 const options=[{value:'auto',label:kind==='transfer'?'请选择接手负责人':'由主 Agent 分配'},...members.filter(member=>kind!=='transfer'||member.id!==task?.ownerId).map(member=>({value:member.id,label:member.name}))]
 const input:PlanRequestInput={id:id.current,kind,...(task?{taskId:task.id,expectedRevision:task.revision}:{}),...(kind==='create'?{title:title.trim(),acceptance:acceptance.trim()}:{}),...(['create','transfer'].includes(kind)&&ownerId!=='auto'?{ownerId}:{}),instructions:instructions.trim()}
 const submit=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();if(locked.current)return
  locked.current=true;setBusy(true);setError('');setAttempted(true)
  try{await submitPlan(host,snapshot.sessionId,[input]);onPrepared();onClose()}
  catch(reason){setError(reason instanceof Error?reason.message:String(reason));onPrepared()}
  finally{locked.current=false;setBusy(false)}
 }
 const disabled=busy||attempted
 return <Dialog.Root open onOpenChange={open=>{if(!open&&!locked.current)onClose()}}><Dialog.Portal><Dialog.Overlay className="plan-dialog-overlay"/><Dialog.Content className="plan-dialog" aria-describedby={undefined} onEscapeKeyDown={event=>{if(locked.current)event.preventDefault()}} onPointerDownOutside={event=>event.preventDefault()} onCloseAutoFocus={event=>{event.preventDefault();if(trigger?.isConnected)trigger.focus({preventScroll:true})}}>
  <div className="plan-dialog-heading"><Dialog.Title>{task?'调整任务':'新增任务'}</Dialog.Title><Dialog.Close asChild><Button variant="ghost" aria-label="关闭任务表单" disabled={busy}><X size={17}/></Button></Dialog.Close></div>
  <form onSubmit={event=>void submit(event)}><div className="plan-dialog-body">
   {task&&<p className="plan-request-target">{task.title}</p>}
   {task&&<label className="plan-field" htmlFor={`${prefix}-kind`}>调整方式<PlanSelect id={`${prefix}-kind`} label="调整方式" value={kind} disabled={disabled} onChange={value=>{setKind(value as PlanRequestInput['kind']);setOwnerId('auto')}} options={(['amend','transfer','verify'] as const).map(value=>({value,label:requestKindLabels[value]}))}/></label>}
   {kind==='create'&&<label className="plan-field" htmlFor={`${prefix}-title`}>任务名称<input autoFocus autoComplete="off" id={`${prefix}-title`} required maxLength={200} disabled={disabled} value={title} onChange={event=>setTitle(event.target.value)}/></label>}
   {['create','transfer'].includes(kind)&&<label className="plan-field" htmlFor={`${prefix}-owner`}>{kind==='transfer'?'接手负责人':'负责人'}<PlanSelect id={`${prefix}-owner`} label={kind==='transfer'?'接手负责人':'负责人'} value={ownerId} disabled={disabled} onChange={setOwnerId} options={options}/></label>}
   <label className="plan-field" htmlFor={`${prefix}-instructions`}>{kind==='create'?'任务要求':kind==='amend'?'修改要求':kind==='transfer'?'交接说明（选填）':'验证要求（选填）'}<textarea id={`${prefix}-instructions`} rows={5} maxLength={12000} disabled={disabled} required={kind==='create'||kind==='amend'} value={instructions} onChange={event=>setInstructions(event.target.value)}/></label>
   {kind==='create'&&<label className="plan-field" htmlFor={`${prefix}-acceptance`}>验收条件（选填）<textarea id={`${prefix}-acceptance`} rows={2} maxLength={12000} disabled={disabled} value={acceptance} onChange={event=>setAcceptance(event.target.value)}/></label>}
   {error&&<p role="alert" className="plan-form-error">{error}</p>}
  </div><div className="plan-dialog-footer"><Dialog.Close asChild><Button variant="ghost" disabled={busy}>取消</Button></Dialog.Close><Button type="submit" disabled={busy||!host||(kind==='transfer'&&ownerId==='auto')||(kind==='create'&&(!title.trim()||!instructions.trim()))||(kind==='amend'&&!instructions.trim())}>{busy?'提交中…':error?'重试提交':kind==='create'?'创建并执行':'提交'}<ArrowUpRight size={14}/></Button></div></form>
 </Dialog.Content></Dialog.Portal></Dialog.Root>
}
