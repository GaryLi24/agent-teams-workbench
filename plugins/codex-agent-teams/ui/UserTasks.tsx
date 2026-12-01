import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { Button, Tip } from './controls'
import { PlanBoard } from './PlanBoard'
import { MessageBody } from './MessageReader'
import { MessageTime } from './MessageTime'
import { MemberIdentity, MemberStatus } from './office/MemberIdentity'
import type { AgentAppearance } from './office/AgentSymbol'
import type { Member, Plan, Snapshot, UserTask } from './types'
import { status } from './member'
import './user-tasks.css'

const stateLabel = { running: '本轮执行中', responded: '本轮已回复', interrupted: '本轮中断／异常', unknown: '状态／归属待核对' }
const planLabel: Record<string, string> = { completed: '已完成', in_progress: '进行中', pending: '待开始' }
export function taskProgress(task: UserTask, rootId?: string) {
  const confirmed = task.plans.filter(plan => plan.confirmed)
  const plans = confirmed.some(plan => plan.agentId === rootId) ? confirmed.filter(plan => plan.agentId === rootId) : confirmed
  const steps = plans.flatMap(plan => plan.steps)
  return { total: steps.length, done: steps.filter(step => step.status === 'completed').length }
}
function Progress({ task, rootId }: { task: UserTask; rootId?: string }) {
  const { total, done } = taskProgress(task, rootId)
  return total ? <span className="task-progress"><span role="progressbar" aria-label="原生计划步骤" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><i style={{ width: `${done / total * 100}%` }}/></span>{done} / {total} 计划步骤</span> : <span>尚无可关联计划</span>
}
export function UserTasks({ snapshot, selectedId, onSelect, appearance, onMember, onOpen, onRead, onOpenLink }: {
  snapshot: Snapshot; selectedId: string; onSelect: (id: string) => void; appearance: AgentAppearance; onMember: (member: Member) => void
  onOpen: (id: string, trigger: HTMLButtonElement) => void; onRead: (id: string, trigger: HTMLButtonElement) => void; onOpenLink: (url: string) => Promise<unknown>
}) {
  const [search, setSearch] = useState(''), [limit, setLimit] = useState(30)
  const scroll = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null), listTop = useRef(0)
  const tasks = snapshot.userTasks ?? [], members = snapshot.members ?? [], selected = tasks.find(task => task.id === selectedId)
  const rows = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase()
    return tasks.filter(task => [task.title, task.text, ...task.assignments.map(item => item.text), ...task.plans.flatMap(plan => plan.steps.map(step => step.step)), ...task.replies.map(reply => reply.text)].some(text => text.toLocaleLowerCase().includes(needle)))
  }, [tasks, search])
  useLayoutEffect(() => {
    if (selected) { title.current?.focus({ preventScroll: true }); if (scroll.current) scroll.current.scrollTop = 0 }
    else if (scroll.current) scroll.current.scrollTop = listTop.current
  }, [selected?.id])
  const memberButton = (id: string) => {
    const member = members.find(item => item.id === id)
    return member ? <button type="button" className="task-member" onClick={() => onMember(member)}><MemberIdentity member={member} appearance={appearance}/></button> : <span className="task-muted">成员不在当前目录</span>
  }
  const usedMessages = new Set(tasks.flatMap(task => task.messageIds))
  const unlinked = (snapshot.messages ?? []).filter(message => !usedMessages.has(message.id))
  const native = (snapshot.plans ?? []).filter(plan => !tasks.some(task => task.plans.some(item => item.agentId === plan.agentId && item.at === plan.at)))
  const plan = (item: Plan) => <details className="task-step" key={`${item.agentId}:${item.at}`}><summary><span>{members.find(member => member.id === item.agentId)?.name ?? '历史成员'} · 原生计划</span><span className="task-muted">{item.confirmed ? `${item.steps.filter(step => step.status === 'completed').length} / ${item.steps.length}` : '更新未确认'}</span><ChevronDown size={13}/></summary><div className="task-step-owner">{memberButton(item.agentId)}</div>{item.explanation && <p>{item.explanation}</p>}<ol className="task-plan-steps">{item.steps.map((step, index) => <li key={index} data-state={item.confirmed ? step.status : 'unknown'}><span>{step.step}</span><small>{item.confirmed ? planLabel[step.status] : '未确认'}</small></li>)}</ol></details>
  if (selected) {
    const messages = (snapshot.messages ?? []).filter(message => selected.messageIds.includes(message.id))
    const omittedMessages = selected.messageIds.length - messages.length
    return <section className="user-task-detail" data-user-task-detail={selected.id}>
      <div className="user-task-bar"><Button variant="ghost" onClick={() => onSelect('')}><ChevronLeft size={14}/>任务列表</Button><span data-task-state={selected.state}>{stateLabel[selected.state]}</span></div>
      <div className="user-task-scroll" ref={scroll} key={selected.id}>
        <header className="user-task-heading"><div><span>任务摘录</span><MessageTime at={selected.at}/></div><h2 ref={title} tabIndex={-1}>{selected.title}</h2><div className="task-meta"><Progress task={selected} rootId={snapshot.sessionId}/><span>{selected.assignments.length} 次原生派发</span></div></header>
        <details className="task-original"><summary>用户原话<ChevronRight size={14}/></summary><p className="task-original-text">{selected.unavailableReason ? '原文为密文，无法读取' : selected.text || '无文字内容'}</p>{selected.attachments > 0 && <p className="task-muted">附 {selected.attachments} 个附件（此处仅展示文字）</p>}{selected.truncated && <p className="task-muted">原文超过当前读取预算，已截断。</p>}</details>
        <section className="task-execution" aria-label="拆分执行"><h3>拆分执行 <small>{selected.assignments.length} 次派发 · {selected.plans.length} 份计划</small></h3>
          {!selected.assignments.length && !selected.plans.length && <p className="task-muted">尚无可明确归属的原生派发或计划。</p>}
          {selected.assignments.map(assignment => {
            const member = members.find(item => item.id === assignment.agentId)
            return <article className="task-assignment" key={assignment.id}><div className="task-assignment-head">{member && <MemberStatus member={member}/>}<span>{memberButton(assignment.agentId)}</span><small>{member ? status(member) : '状态未知'}</small></div><span className="task-assignment-title">{assignment.title}</span><details><summary>{assignment.tool === 'spawn_agent' ? '创建时任务' : '追加指令'}<span>{assignment.outcome}</span></summary><p className="task-original-text">{assignment.unavailableReason ? '派发原文为密文，无法读取' : assignment.text || '没有可读取的文字'}</p>{assignment.truncated && <p className="task-muted">派发原文已截断。</p>}</details></article>
          })}
          {selected.plans.map(plan)}
        </section>
        <details className="task-records"><summary>结果与回复 <small>{selected.replies.length}</small><ChevronRight size={14}/></summary>{!selected.replies.length && <p className="task-muted">尚无可明确归属的主控最终回复。</p>}{selected.replies.map(reply => <details key={reply.id} className="task-reply"><summary><MessageTime at={reply.at}/><span>{reply.text.slice(0, 100)}</span></summary><MessageBody text={reply.text} onOpenLink={onOpenLink}/>{reply.truncated && <p className="task-muted">回复超过当前读取预算，已截断。</p>}</details>)}</details>
        <details className="task-records"><summary>沟通与交接 <small>{selected.messageIds.length}</small><ChevronRight size={14}/></summary>{omittedMessages > 0 && <p className="task-muted">{omittedMessages} 条通信超出当前读取窗口，正文未载入。</p>}{!selected.messageIds.length && <p className="task-muted">暂无可明确归属的通信。</p>}{messages.map(message => <details key={message.id} className="task-message"><summary><span>{members.find(member => member.id === message.sender)?.name ?? '未知来源'} → {members.find(member => member.id === message.target)?.name ?? message.targetLabel}</span><MessageTime at={message.at}/></summary><p className="task-muted">{message.outcome}</p>{message.unavailableReason ? <p>原文为密文，无法读取。</p> : <MessageBody text={message.text} onOpenLink={onOpenLink}/>}</details>)}</details>
        <p className="task-footnote">成员状态是当前观测；计划步骤和本轮回复均不代表用户验收通过。</p>
      </div>
    </section>
  }
  return <section className="user-task-list">
    <div className="user-task-search"><Search size={14}/><input aria-label="搜索用户任务" placeholder="搜索任务、原话或回复" value={search} onChange={event => { setSearch(event.target.value); setLimit(30) }}/></div>
    <div ref={scroll} className="user-task-scroll" onScroll={event => { listTop.current = event.currentTarget.scrollTop }}>
      <div className="task-list-label">用户任务 <span>{rows.length}</span></div>
      <ol className="user-task-rows">{rows.slice(0, limit).map(task => <li key={task.id}><Tip label={task.text.replace(/\s+/gu, ' ').slice(0, 240) || '附件任务'}><button type="button" onClick={() => onSelect(task.id)}><span className="user-task-row-title"><strong>{task.title}</strong><small data-task-state={task.state}>{stateLabel[task.state]}</small></span><span className="task-meta"><Progress task={task} rootId={snapshot.sessionId}/><span>{task.assignments.length} 次派发</span><MessageTime at={task.at}/></span></button></Tip></li>)}</ol>
      {!rows.length && <p className="task-muted">{search ? '没有匹配的任务' : '当前窗口没有可读取的真实用户输入。原生计划与历史记录仍可在下方查看。'}</p>}
      {rows.length > limit && <Button variant="ghost" onClick={() => setLimit(value => value + 30)}>更多任务</Button>}
      {(native.length > 0 || (snapshot.tasks?.length ?? 0) > 0 || unlinked.length > 0) && <details className="task-unlinked"><summary>待关联记录 <small>{native.length} 份计划 · {unlinked.length} 条通信 · {snapshot.tasks?.length ?? 0} 条历史登记</small></summary><PlanBoard snapshot={{ ...snapshot, plans: native }} onSelect={id => { const member = members.find(item => item.id === id); if (member) onMember(member) }} onOpen={onOpen}/>{unlinked.map(message => <button type="button" className="task-unlinked-message" key={message.id} onClick={event => onRead(message.id, event.currentTarget)}>{members.find(member => member.id === message.sender)?.name ?? '未知来源'} → {members.find(member => member.id === message.target)?.name ?? message.targetLabel}<small>{message.text.slice(0, 80) || '原文不可读'}</small></button>)}</details>}
    </div>
  </section>
}
