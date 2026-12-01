import { useState } from 'react'
import { Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { TeamBriefView, TeamTaskView, TeamView } from './types'
import type { TeamActionProps } from './TeamAction'
import { agentColorStyle, agentSymbolRole, type AgentSymbolRole } from './AgentSymbol'
import css from './FieldJournal.module.css'

export function taskReading(brief: TeamBriefView | null, task: TeamTaskView) {
  return brief?.sourceTasks.some(source => source.id === task.id && source.revision === task.revision) ? brief.tasks.find(row => row.id === task.id) : undefined
}
export function Reading({ row, onSource, t }: { row: Pick<TeamBriefView['tasks'][number], 'now' | 'done' | 'blocker' | 'next' | 'evidence'>; onSource?: (id: string) => void; t: TeamActionProps['t'] }) {
  return <div className={css.reading} data-user-reading>
    {row.now && <p>{row.now}</p>}
    <dl>{(['done', 'blocker', 'next'] as const).map(key => row[key] && <div key={key} data-kind={key}><dt>{t(`brief.${key}`)}</dt><dd>{row[key]}</dd></div>)}</dl>
    {onSource && <details><summary>{t('brief.evidence')}</summary><div className={css.sources}>{row.evidence.map((id, index) => <button type="button" key={id} onClick={() => onSource(id)}>{t('brief.source', { count: index + 1 })}</button>)}</div></details>}
  </div>
}
function briefScope(brief: TeamBriefView | null, t: TeamActionProps['t']) {
  if (brief && (brief.omittedTasks > 0 || brief.omittedMessages > 0)) return t('brief.window', { tasks: brief.omittedTasks, messages: brief.omittedMessages })
}

export function BriefNotes({ brief, error, t }: { brief: TeamBriefView | null; error?: string; t: TeamActionProps['t'] }) {
  const scope = briefScope(brief, t)
  return <>
    {scope && <p className={css.briefNote}>{scope}</p>}
    {error && <p className={css.briefNote} role="status">{error}</p>}
  </>
}

/** 解读由插件自动续排；这里只呈现状态、时间与范围，不提供手动刷新。 */
export function BriefStamp({ brief, pending, error, compact, scopeInTooltip, t }: { compact?: boolean; scopeInTooltip?: boolean; brief: TeamBriefView | null; pending: boolean; error?: string; t: TeamActionProps['t'] }) {
  const status = pending ? t('brief.loading') : brief?.stale ? t('brief.stale') : brief ? t('brief.ai') : t('brief.none')
  const time = brief ? new Date(brief.generatedAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : undefined
  const scope = scopeInTooltip ? briefScope(brief, t) : undefined
  return <div className={compact ? css.compactStamp : css.stamp}>
    {compact ? <Tooltip label={[status, time, scope].filter(Boolean).join(' · ')} portal><span tabIndex={0}>{status}</span></Tooltip> : <span>{pending ? t('brief.loading') : brief ? t('brief.ai') : t('brief.none')}{brief && <> · <time dateTime={new Date(brief.generatedAt).toISOString()}>{new Date(brief.generatedAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</time>{brief.stale && <> · {t('brief.stale')}</>}</>}</span>}
    {!compact && <BriefNotes brief={brief} error={error} t={t} />}
  </div>
}
export function FieldJournal({ view, brief, roles, tones, onTask, onSource, t }: { view: TeamView; brief: TeamBriefView | null; roles: ReadonlyMap<string, AgentSymbolRole>; tones: ReadonlyMap<string, number>; onTask: (task: TeamTaskView) => void; onSource: (id: string) => void; t: TeamActionProps['t'] }) {
  const [all, setAll] = useState(false)
  const rank = { in_progress: 0, pending: 1, completed: 2, deleted: 3 }
  const tasks = view.tasks.filter(task => task.status !== 'deleted' && (all || task.status === 'in_progress')).sort((a, b) => rank[a.status] - rank[b.status])
  return <section className={css.journal} aria-label={t('brief.tasks')}>
    <header>{!all && <p className={css.caption}>{t('brief.currentCount', { count: tasks.length })}</p>}<button type="button" aria-pressed={all} onClick={() => setAll(value => !value)}>{t(all ? 'brief.currentOnly' : 'office.allTasks')}</button></header>
    {tasks.length === 0 && <p>{t('brief.noCurrent')}</p>}
    {tasks.map(task => {
      const row = taskReading(brief, task)
      const owner = task.ownerId ? view.members.find(member => member.id === task.ownerId) : view.members.find(member => member.name === task.ownerName)
      return <article key={task.id} className={css.entry} data-status={task.status}>
        <header><span className={css.taskOwner} data-agent-owner={owner?.id} style={owner && agentColorStyle(roles.get(owner.name) ?? agentSymbolRole(owner), tones.get(owner.name))}>{owner?.name ?? task.ownerName ?? t('unowned')}</span><strong>{t(`status.${task.status === 'deleted' ? 'completed' : task.status}`)}</strong></header>
        <button type="button" className={css.taskTitle} onClick={() => onTask(task)} aria-label={t('openTask', { subject: task.subject })}>{row?.title ?? task.subject}</button>
        {row ? <Reading row={row} onSource={onSource} t={t} /> : <p className={css.caption}>{t('brief.notRead')}</p>}
        {task.blockedBy.some(id => view.tasks.find(t => t.id === id)?.status !== 'completed') && <p className={css.dependency}>{t('plan.blocked')}</p>}
      </article>
    })}
  </section>
}
