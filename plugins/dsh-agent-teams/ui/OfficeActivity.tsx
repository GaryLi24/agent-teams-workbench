import type { SessionStatusSnapshot } from '@deepseek-ai/dsh-client-ui-session-status/client'
import { AgentSymbol, agentSymbolRole, type AgentSymbolRole } from './AgentSymbol'
import { memberVisualState, visualStateLabel } from './member-state'
import { tasksForMember } from './office-layout'
import type { TeamMemberView, TeamTaskView, TeamView, TeamBriefView } from './types'
import type { TeamActionProps } from './TeamAction'
import shell from './WorkbenchShell.module.css'
import { taskReading } from './FieldJournal'

export function OfficeActivity({ view, brief, sessionStatus, roles, tones, onMember, onTask, t }: {
  view: TeamView; brief?: TeamBriefView | null; sessionStatus?: SessionStatusSnapshot; roles: ReadonlyMap<string, AgentSymbolRole>; tones: ReadonlyMap<string, number>
  onMember: (member: TeamMemberView) => void; onTask: (task: TeamTaskView) => void; t: TeamActionProps['t']
}) {
  const priority = { awaiting: 0, failed: 1, provisioning: 2, running: 3 }
  const members = view.members.filter(member => ['running', 'awaiting', 'provisioning', 'failed'].includes(memberVisualState(member, sessionStatus?.get(member.id)))).sort((a, b) => priority[memberVisualState(a, sessionStatus?.get(a.id)) as keyof typeof priority] - priority[memberVisualState(b, sessionStatus?.get(b.id)) as keyof typeof priority])
  return <section className={shell.activityPanel} aria-label={t('office.activity')}>
    <h2>{t('office.activity')}</h2>
    {members.length === 0 && <p className={shell.windowNotice}>{t('office.noActivity')}</p>}
    {members.map(member => {
      const state = memberVisualState(member, sessionStatus?.get(member.id))
      const tasks = tasksForMember(view.tasks, member).filter(task => task.status === 'in_progress')
      return <article key={member.id} className={shell.activityMember}>
        <button type="button" className={shell.activityIdentity} onClick={() => onMember(member)}>
          <AgentSymbol role={roles.get(member.name) ?? agentSymbolRole(member)} tone={tones.get(member.name)} state={state} />
          <strong>{member.name}</strong><span data-state={state}>{visualStateLabel(state, t, sessionStatus?.get(member.id)?.pendingInteraction?.kind)}</span>
        </button>
        {tasks.length ? tasks.map(task => <button key={task.id} type="button" className={shell.activityTask} onClick={() => onTask(task)}>{taskReading(brief ?? null, task)?.title ?? task.subject}<span>↗</span></button>)
          : <p className={shell.windowNotice}>{t('office.noTask')}</p>}
      </article>
    })}
  </section>
}
