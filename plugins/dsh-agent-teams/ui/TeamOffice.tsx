import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Button, Tooltip, IconRefreshOutlineMedium } from '@deepseek-ai/dsh-client-ui-primitives'
import type { SessionStatusSnapshot } from '@deepseek-ai/dsh-client-ui-session-status/client'
import type { TeamView, TeamMemberView, TeamBriefView } from './types.ts'
import type { TeamSelection } from './types.ts'
import type { TeamActionProps } from './TeamAction.tsx'
import { AgentSymbol, agentColorStyle, agentSymbolRole, type AgentSymbolRole } from './AgentSymbol.tsx'
import { memberVisualState, visualStateLabel } from './member-state.ts'
import { officeFixtures, officeSeats, tasksForMember, type OfficeSeat } from './office-layout.ts'
import { planMessageMotion, type MessageMotionPlan } from './message-motion.ts'
import { planOfficeArrivals, type OfficeArrivals } from './office-motion'
import { OfficeScene } from './OfficeScene.tsx'
import css from './TeamOffice.module.css'
import { taskReading } from './FieldJournal'
import { workstreams, workstreamState } from './workstreams'

type Props = {
  view: TeamView
  brief?: TeamBriefView | null
  briefPending?: boolean
  sessionStatus?: SessionStatusSnapshot
  symbolRoles: ReadonlyMap<string, AgentSymbolRole>
  symbolTones: ReadonlyMap<string, number>
  onSelect: (selection: TeamSelection | null) => void
  onNavigate: (target: 'tasks' | 'messages' | 'activity') => void
  selectedMemberId?: string
  t: TeamActionProps['t']
  active: boolean
  hidden: boolean
}
export function TeamOffice({ view, sessionStatus, symbolRoles, symbolTones, onSelect, onNavigate, selectedMemberId, brief, briefPending, t, active, hidden }: Props) {
  const seats = useRef(new Map<string, OfficeSeat>())
  seats.current = officeSeats(view.members, seats.current)
  const layout = seats.current
  const [zoom, setZoom] = useState(1)
  const [cameraReset, setCameraReset] = useState(0)
  const [reduced, setReduced] = useState(false)
  const [pageVisible, setPageVisible] = useState(true)
  const [motion, setMotion] = useState<MessageMotionPlan>()
  const motionRef = useRef<MessageMotionPlan>()
  const [arrivals, setArrivals] = useState<OfficeArrivals>()
  const arrivalsRef = useRef<OfficeArrivals>()
  const memberCountsId = useId()
  const animated = active && pageVisible && !hidden && !reduced
  const openMember = (member: TeamMemberView) => {
    onSelect({ type: 'member', member })
  }
  const stateOf = (member: TeamMemberView) => memberVisualState(member, sessionStatus?.get(member.id))
  const labelOf = (member: TeamMemberView) => visualStateLabel(stateOf(member), t, sessionStatus?.get(member.id)?.pendingInteraction?.kind)
  const grouped = workstreams(view, brief ?? null).filter(row => !row.unlinked)
  const messages = view.messages
  useEffect(() => {
    const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const sync = () => { setReduced(preference?.matches ?? false); setPageVisible(!document.hidden) }
    sync(); preference?.addEventListener('change', sync); document.addEventListener('visibilitychange', sync)
    return () => { preference?.removeEventListener('change', sync); document.removeEventListener('visibilitychange', sync) }
  }, [])
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const update = () => {
      const now = performance.now()
      const next = planMessageMotion(motionRef.current, messages, now, !animated)
      motionRef.current = next; setMotion(next)
      const until = Math.min(...[...next.flights.values()].map(flight => flight.until))
      if (Number.isFinite(until)) timer = setTimeout(update, Math.max(1, until - now))
    }
    update()
    return () => clearTimeout(timer)
  }, [messages, animated])
  useLayoutEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const update = () => {
      const now = performance.now()
      const next = planOfficeArrivals(arrivalsRef.current, view.members.map(member => ({ ...member, seat: layout.get(member.id)!, stationary: ['failed', 'awaiting', 'blocked'].includes(stateOf(member)) })), now, !animated)
      arrivalsRef.current = next; setArrivals(next)
      const until = Math.min(...[...next.entries.values()].map(entry => entry.until))
      if (Number.isFinite(until)) timer = setTimeout(update, Math.max(1, until - now))
    }
    update()
    return () => clearTimeout(timer)
  }, [view.members, sessionStatus, animated])
  const states = view.members.map(stateOf)
  const running = states.filter(state => state === 'running').length
  const idle = states.filter(state => state === 'idle' || state === 'inactive' || state === 'completed').length
  const waiting = states.filter(state => state === 'awaiting').length
  // 任一 agent（含主控）在执行就不停；等待审批/输入不算执行，沿用「等待你处理」。
  const busy = running > 0 || (view.busyNow === true && waiting === 0)
  const failed = states.filter(state => state === 'failed').length
  const starting = states.filter(state => state === 'provisioning').length
  // 没有任务也没有通信时不显示“尚未整理”，避免把空数据说成待办。
  const nothingToRead = !view.tasks.some(task => task.status !== 'deleted') && view.messages.length === 0 && !(view.goals?.instructions.length)
  const flightIds = new Set([...(motion?.flights.values() ?? [])].map(flight => flight.messageId))
  return <section className={css.office} data-team-office data-animated={animated} hidden={hidden} aria-label={t('view.office')}>
    <button type="button" className={css.progress} data-office-progress onClick={() => onNavigate('activity')}>
      <span>{t(brief?.stale ? 'brief.lastOverview' : 'brief.overview')}</span>
      <strong>{brief?.now ?? t(briefPending ? 'brief.loading' : nothingToRead ? 'brief.empty' : 'brief.unread')}</strong>
    </button>
    <div className={css.summary}>
      <button type="button" onClick={() => onNavigate('activity')} aria-label={t('office.activity')} aria-describedby={memberCountsId}>
        <span id={memberCountsId} className={css.memberCounts}>
          <span><i className={css.liveDot} data-live={running > 0} /><span>{t('office.runningAgents')} <strong>{running}</strong>{t('office.agentCountUnit')}</span></span>{' '}
          <span><i className={css.liveDot} /><span>{t('office.idleAgents')} <strong>{idle}</strong>{t('office.agentCountUnit')}</span></span>
        </span>
      </button>
      <Tooltip label="查看用户任务与执行步骤" portal><button type="button" className={css.taskCount} data-office-instructions onClick={() => onNavigate('tasks')}>
        <span>用户任务</span><strong>{grouped.length}<small> · {grouped.filter(row => workstreamState(row).status === 'running').length} 进行中</small></strong>
      </button></Tooltip>
      {waiting > 0 && <button type="button" data-attention="awaiting" onClick={() => onNavigate('activity')}><i className={css.waitDot} /><strong>{waiting}</strong><span>{t('memberStatus.awaiting')}</span></button>}
      {starting > 0 && <button type="button" data-attention="provisioning" onClick={() => onNavigate('activity')}><strong>{starting}</strong><span>{t('memberStatus.provisioning')}</span></button>}
      {failed > 0 && <button type="button" data-attention="failed" onClick={() => onNavigate('activity')}><strong>{failed}</strong><span>{t('memberStatus.failed')}</span></button>}
      {view.readOnly && <span className={css.readOnly}>{t('office.readOnly')}</span>}
    </div>
    <div className={css.stage}>
      <OfficeScene actors={view.members.map(member => ({ member, seat: layout.get(member.id)!, state: stateOf(member), role: symbolRoles.get(member.name) ?? agentSymbolRole(member), tone: symbolTones.get(member.name), label: labelOf(member), progress: (() => { const task = tasksForMember(view.tasks, member).find(task => task.status === 'in_progress'); return task ? taskReading(brief ?? null, task)?.now ?? undefined : undefined })() }))}
        flights={view.messages.filter(message => flightIds.has(message.id)).map(message => ({ id: message.id, from: message.senderName, to: message.targetName, start: motion!.flights.get(message.id)!.until - 2400 }))}
        arrivals={arrivals?.entries} animated={animated} timeActive={active && pageVisible && !hidden} clockLabel={t('office.clock')}
        leisureLines={{ coffee: t('office.leisureCoffee'), stretch: t('office.leisureStretch'),
          board: t('office.leisureBoard'), weights: t('office.leisureWeights'), sofa: t('office.leisureSofa'),
          briefing: t('office.leisureBriefing'), window: t('office.leisureWindow'), salute: t('office.leisureSalute') }}
        chatterLine={(role, phase, line) => t(`office.chatter.${role}.${phase}${line === 1 ? 'Alt' : ''}`)}
        catLabel={t('cat.name')} catLines={{
          yarn: [t('cat.yarn.ducks'), t('cat.yarn.focus'), t('cat.yarn.thread')],
          lead: [t('cat.lead.meeting'), t('cat.lead.delegation'), t('cat.lead.keyboard')],
          desk: [t('cat.desk.tabs'), t('cat.desk.task'), t('cat.desk.review')],
          sofa: [t('cat.sofa.rest'), t('cat.sofa.priority'), t('cat.sofa.chair')],
          coffee: [t('cat.coffee.taste'), t('cat.coffee.machine'), t('cat.coffee.cup')],
        }}
        runLabel={t('office.executionTime')} runState={t(running ? 'office.teamRunning' : waiting ? 'office.teamWaiting' : failed ? 'memberStatus.failed' : starting ? 'memberStatus.provisioning' : 'office.teamRest')}
        runStartedAt={busy ? (view.teamBusySince ?? view.executionStartedAt) : undefined} running={busy}
        runDurationMs={busy ? undefined : view.lastBusyDurationMs}
        zoom={zoom} cameraReset={cameraReset} selected={selectedMemberId} onOpen={openMember} onNavigate={onNavigate} objects={[{ id: 'tasks', at: [officeFixtures.tasks[0], officeFixtures.tasks[1] + 1, officeFixtures.tasks[2]], label: t('office.taskObject'), count: grouped.length }, { id: 'messages', at: [officeFixtures.coffee[0] + .48, 2.7, -2.85], label: t('office.messageObject'), count: view.messages.length }]} unavailable={t('office.webglUnavailable')} sceneLabel={t('office.scene')} />
      <div className={css.cameraControls}>
        <Tooltip label={t('office.zoomOut')} portal><Button size="sm" aria-label={t('office.zoomOut')} disabled={zoom <= .8} onClick={() => setZoom(value => Math.max(.8, value - .2))}>−</Button></Tooltip>
        <Tooltip label={t('office.resetView')} portal><Button size="sm" aria-label={t('office.resetView')} onClick={() => { setZoom(1); setCameraReset(value => value + 1) }}><IconRefreshOutlineMedium size={14} /></Button></Tooltip>
        <Tooltip label={t('office.zoomIn')} portal><Button size="sm" aria-label={t('office.zoomIn')} disabled={zoom >= 1.8} onClick={() => setZoom(value => Math.min(1.8, value + .2))}>+</Button></Tooltip>
      </div>
    </div>
    <details className={css.crewList}><summary>{t('office.members')}</summary><div className={css.activity}>
      <div className={css.roster} aria-label={t('office.members')}>
        {view.members.map(member => {
          const role = symbolRoles.get(member.name) ?? agentSymbolRole(member), tone = symbolTones.get(member.name)
          const tasks = tasksForMember(view.tasks, member)
          const current = tasks.find(task => task.status === 'in_progress') ?? tasks.find(task => task.status === 'pending')
          return <div key={member.id} className={css.memberRow} data-state={stateOf(member)} data-selected={selectedMemberId === member.id} style={agentColorStyle(role, tone) as CSSProperties}>
            <button type="button" className={css.memberButton} onClick={() => openMember(member)} title={member.name}>
              <AgentSymbol role={role} tone={tone} state={stateOf(member)} className={css.avatar} />
              <span><strong>{member.name}</strong><small>{labelOf(member)}</small></span>
            </button>
            {current ? <button type="button" className={css.currentTask} title={current.subject} onClick={() => onSelect({ type: 'task', task: current })}>
              <i data-task-status={current.status} />{taskReading(brief ?? null, current)?.title ?? current.subject}
            </button> : <span className={css.noTask}>{tasks.length ? t('office.completedCount', { count: tasks.filter(task => task.status === 'completed').length }) : t('office.noTask')}</span>}
          </div>
        })}
      </div>
      <div className={css.messages} aria-label={t('view.messages')}>
        <header><strong>{t('view.messages')}</strong><span>{view.messages.length}</span><button type="button" className={css.viewAll} onClick={() => onNavigate('messages')}>{t('messages.all')}</button></header>
        {view.messageWarnings?.map(warning => <p key={warning} className={css.warning}>{warning}</p>)}
        {view.messages.length === 0 && <p className={css.noTask}>{t('messages.empty')}</p>}
        {view.messages.slice(-3).reverse().map(message => <button type="button" key={message.id} onClick={() => onSelect({ type: 'message', message })}>
          <span><strong>{message.senderName}</strong><i>→</i><strong>{message.targetName}</strong><small>{t(`messageStatus.${message.status}`)}</small></span>
          <p>{Array.isArray(message.content) ? message.content.filter(part => part.type === 'text').map(part => part.text).join(' ') || t('messages.nonText') : t('messages.renderFailed')}</p>
        </button>)}
        {view.messagesTruncated && <p className={css.noTask}>{t('messages.window')}</p>}
      </div>
    </div></details>
  </section>
}
