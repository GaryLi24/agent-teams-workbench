import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import type { SessionStatusSnapshot } from '@deepseek-ai/dsh-client-ui-session-status/client'
import { AgentSymbol, agentSymbolRole, type AgentSymbolRole } from './AgentSymbol'
import { Reading, taskReading } from './FieldJournal'
import { memberVisualState, visualStateLabel } from './member-state'
import { tasksForMember } from './office-layout'
import type { TeamActionProps } from './TeamAction'
import type { TeamBriefView, TeamMemberView, TeamTaskView, TeamView } from './types'
import css from './MemberInspector.module.css'
import shell from './WorkbenchShell.module.css'

/** 成员活动与任务状态分别展示，不从运行结束推断任务完成。 */
export function MemberInspector({ member, view, brief, roles, tones, sessionStatus, onOpenConversation, onTask, t }: {
  member: TeamMemberView; view: TeamView; brief: TeamBriefView | null
  roles: ReadonlyMap<string, AgentSymbolRole>; tones: ReadonlyMap<string, number>; sessionStatus: SessionStatusSnapshot
  onOpenConversation: (member: TeamMemberView) => void; onTask: (task: TeamTaskView) => void; t: TeamActionProps['t']
}) {
  const tasks = tasksForMember(view.tasks, member).filter(task => task.status !== 'deleted')
  const state = memberVisualState(member, sessionStatus.get(member.id))
  const active = tasks.filter(task => task.status === 'in_progress')
  const renderTask = (task: TeamTaskView) => {
    const reading = taskReading(brief, task)
    return <article key={task.id} className={css.task} data-member-task={task.id}>
      <button type="button" onClick={() => onTask(task)}>{reading?.title ?? task.subject}</button>
      {reading && <Reading row={reading} t={t} />}
      {task.blockedBy.some(id => view.tasks.find(item => item.id === id)?.status !== 'completed') && <p>{t('plan.blocked')}</p>}
    </article>
  }
  return <section className={css.member} data-member-inspector={member.id}>
    <header className={css.identity}>
      <AgentSymbol role={roles.get(member.name) ?? agentSymbolRole(member)} tone={tones.get(member.name)} state={state} />
      <div><h2>{member.role === 'lead' ? t('dock.lead') : member.name}</h2><span>{visualStateLabel(state, t, sessionStatus.get(member.id)?.pendingInteraction?.kind)}</span></div>
    </header>
    {member.description && <p className={css.description}>{member.description}</p>}
    <div className={css.actions}><Button className={shell.materialButton} variant="outline" size="sm" onClick={() => onOpenConversation(member)}>{t('member.openConversation')}</Button></div>
    {member.diagnostics.map(item => <p key={item} className={shell.diagnostic} role="status">{item}</p>)}
    <section className={css.group}><h3>{t('member.currentTasks')} <span>{active.length}</span></h3>
      {active.length ? active.map(renderTask) : <p className={css.empty}>{t(tasks.length === 0 ? 'member.noTasks' : state === 'running' ? 'member.missingTask' : 'member.noCurrentTasks')}</p>}
    </section>
    {(['pending', 'completed'] as const).map(status => {
      const rows = tasks.filter(task => task.status === status)
      return rows.length > 0 && <details key={status} className={css.group}><summary>{t(`status.${status}`)} <span>{rows.length}</span></summary>{rows.map(renderTask)}</details>
    })}
  </section>
}
