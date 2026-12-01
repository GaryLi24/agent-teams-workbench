import { useMemo, useState } from 'react'
import type { App } from '@modelcontextprotocol/ext-apps'
import { ChevronRight, ListChecks, Search, X } from 'lucide-react'
import { Button } from './controls'
import { useReference } from './composer'
import { Character } from './member'
import { MessageTime } from './MessageTime'
import { taskSignal, taskStatusLabel } from './planModel'
import type { Snapshot } from './types'
import type { WorkReturn } from './WorkPlans'

export type PlanBoardProps = { snapshot: Snapshot; onSelect: (id: string) => void; onOpen: (id: string, trigger: HTMLButtonElement) => void; active?: boolean; returnRequest?: WorkReturn; host?: App | null; onPrepared?: () => void }

/** 只展示原生计划与旧版历史记录，不创建、调整或派发任务。 */
export function PlanList({ snapshot, onSelect, onOpen }: PlanBoardProps) {
 const [search, setSearch] = useState('')
 const {insert}=useReference()
 const open=(id:string,referenceId:string,name:string,trigger:HTMLButtonElement)=>{
  onOpen(id,trigger);insert({kind:'task',id:referenceId,name})
 }
 const members = snapshot.members || [], tasks = snapshot.tasks || [], plans = snapshot.plans || []
 const matches = (text: string) => text.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
 const filtered = useMemo(() => tasks.filter(task => matches(`${task.title} ${task.goal} ${members.find(member => member.id === task.ownerId)?.name || ''}`)), [tasks, members, search])
 const native = plans.filter(plan => matches(`${members.find(member => member.id === plan.agentId)?.name || ''} ${plan.explanation} ${plan.steps.map(step => step.step).join(' ')}`))
 return <div className="plan-board observation-plans">
  <div className="plan-board-header"><div className="plan-board-tools"><div className="plan-search"><Search size={15}/><input aria-label="搜索计划" placeholder="搜索计划" value={search} onChange={event => setSearch(event.target.value)}/>{search && <Button variant="ghost" aria-label="清除计划搜索" onClick={() => setSearch('')}><X size={14}/></Button>}</div></div></div>
  {!!native.length && <section className="plan-native"><h3>原生计划</h3><ul>{native.map(plan => {
   const member = members.find(member => member.id === plan.agentId)
   return <li key={plan.agentId}><button onClick={event => open(`plan:${plan.agentId}`,`plan:${plan.agentId}`,'原生计划',event.currentTarget)}>{member && <Character member={member} size={20} showState={false}/>}<strong>{member?.name || plan.agentId.slice(0, 8)}</strong><span>{plan.explanation || plan.steps.map(step => step.step).join('；')}</span><small>{plan.confirmed ? `${plan.steps.filter(step => step.status === 'completed').length} / ${plan.steps.length} 步已完成` : '更新未确认'}</small><ChevronRight size={14}/></button></li>
  })}</ul></section>}
  {!!filtered.length && <section className="plan-task-group" aria-label="历史登记"><div className="plan-group-heading"><strong>历史登记</strong><span>{filtered.length}</span></div><ul>{filtered.map(task => {
   const member = members.find(member => member.id === task.ownerId), signal = taskSignal(task, member)
   return <li className="plan-task-row" key={task.id} data-task-id={task.id}>
    <button className="plan-task-open" onClick={event => open(`work:${task.id}`,task.id,task.title,event.currentTarget)}><strong>{task.title}</strong><span><MessageTime at={task.updatedAt}/></span></button>
    <button className="plan-owner" disabled={!member} onClick={() => onSelect(task.ownerId)} aria-label={`在团队画布中查看 ${member?.name || task.ownerId}`}>{member && <Character member={member} size={20} showState={false}/>}<span>{member?.name || task.ownerId}</span></button>
    <button className="plan-signal" onClick={event => open(`work:${task.id}`,task.id,task.title,event.currentTarget)}><small>{taskStatusLabel(task, member)}</small><span>{signal.text}</span></button>
   </li>
  })}</ul></section>}
  {!native.length && !filtered.length && <div className="empty small plan-empty"><ListChecks size={26}/><p>{search ? '没有符合条件的计划' : '尚无已观测原生计划'}</p></div>}
 </div>
}

export const PlanBoard = PlanList
