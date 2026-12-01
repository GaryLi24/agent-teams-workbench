import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type {
  TeamMemberView as TeamMember,
  TeamTaskAction,
  TeamTaskId,
  TeamTaskMutationResult,
  TeamTaskView as TeamTask,
  TeamView,
  TeamBriefView,
  TeamSelection,
} from './types.ts'
import type { Result } from './types'
import {
  IconCloseOutlineMedium,
  IconRefreshOutlineMedium, Button, Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import { AgentSymbol, assignAgentSymbols, type AgentAppearance } from './AgentSymbol.tsx'
import { TeamOffice } from './TeamOffice.tsx'
import { ConversationDock } from './ConversationDock'
import { MemberInspector } from './MemberInspector'
import { OfficeActivity } from './OfficeActivity'
import { BriefStamp, Reading } from './FieldJournal'
import { GoalTimeline, type GoalUiState } from './GoalTimeline'
import { workstreams } from './workstreams'
import { BRIEF_MAX_ATTEMPTS, briefRetryDelay } from './brief-schedule'
import { observeWorkbenchMaterials } from './workbench-materials'
import { memberVisualState } from './member-state'
import shell from './WorkbenchShell.module.css'
import { NS, type TeamKey } from './locales.ts'
import { taskErrorKey } from './task-errors.ts'
import css from './TeamAction.module.css'


export type TeamActionResult<T> = Result<T>


export type TeamTaskActionResult = Result<TeamTaskMutationResult>


export interface TeamActionInjected {
  confirmDelete?: (task: TeamTask) => Promise<boolean | undefined>
  subscribeView: (sessionId: SessionId, listener: () => void) => () => void
  load: (sessionId: SessionId) => Promise<TeamActionResult<TeamView>>
  createTask: (sessionId: SessionId, input: {
    subject: string
    description: string
    blockedBy: TeamTaskId[]
    writeScopes: string[]
  }) => Promise<TeamTaskActionResult>
  updateTask: (sessionId: SessionId, input: {
    taskId: TeamTaskId
    expectedRevision: number
    action: TeamTaskAction
    subject?: string
    description?: string
    blockedBy?: TeamTaskId[]
    writeScopes?: string[]
    owner?: string
  }) => Promise<TeamTaskActionResult>
  requestAssignment: (sessionId: SessionId, input: { taskId: TeamTaskId; expectedRevision: number; owner: string }) => Promise<Result<{ accepted: true; task: TeamTask }>>
  loadBrief?: (sessionId: SessionId, signal?: AbortSignal) => Promise<TeamActionResult<TeamBriefView | null>>
  renderConversation: (member: TeamMember, task: TeamTask | undefined, active: boolean) => ReactNode
  /** 关闭因隐藏/切换而收不到 pointerleave 的官方 hover 提示。 */
  dismissHover: () => void
}


export interface TeamTriggerInjected {
  openTeam: () => void
}


export type TeamTriggerProps =
  PropsRuntime<'conversation.session.header.actions'> & TeamTriggerInjected & PropsLocale<typeof NS>


export type TeamActionProps =
  PropsRuntime<'sidebar.right.pane.tab'> & TeamActionInjected & PropsLocale<typeof NS>

type ViewMode = 'office' | 'tasks'

/** 解读错误只给中性中文提示；不把内部错误码展示给用户。 */
function briefFailureKey(code: string): TeamKey {
  switch (code) {
    case 'GARY_TEAM_BRIEF_FORMAT': return 'brief.formatError'
    case 'GARY_TEAM_BRIEF_BUSY': case 'GARY_TEAM_BRIEF_THROTTLE': return 'brief.waiting'
    case 'GARY_TEAM_BRIEF_MODEL': case 'GARY_TEAM_BRIEF_SERVICE': return 'brief.serviceUnavailable'
    default: return 'brief.retrying'
  }
}

export function TeamAction({
  sessionId, useTabInfo, useSessionStatus, load, subscribeView, renderConversation, loadBrief, dismissHover, t,
}: TeamActionProps) {
  const surface = useRef<HTMLElement>(null)
  useEffect(() => surface.current ? observeWorkbenchMaterials(surface.current, shell.palette) : undefined, [])
  const visible = useTabInfo().tab.visible
  const sessionStatus = useSessionStatus(statuses => statuses)
  const [mode, setMode] = useState<ViewMode>('office')
  const [loading, setLoading] = useState(false)
  const [view, setView] = useState<TeamView | null>(null)
  const [selection, setSelection] = useState<TeamSelection | null>(null)
  // 写操作错误只留中性文案 key：可关闭、超时消失、成功或切视图后清除，不展示内部码。
  const [alert, setAlert] = useState<{ key: TeamKey; id: number } | null>(null)
  const alertSeq = useRef(0)
  const showAlert = useCallback((key: TeamKey) => { alertSeq.current += 1; setAlert({ key, id: alertSeq.current }) }, [])
  const dismissAlert = useCallback(() => setAlert(null), [])
  const [conversationMemberId, setConversationMemberId] = useState<string>()
  const [conversationMinimized, setConversationMinimized] = useState(true)
  const [activityOpen, setActivityOpen] = useState(false)
  // 同一个任务入口贯通用户需求、执行步骤与通信。
  const [goalSelectedId, setGoalSelectedId] = useState<string>()
  const goalUi = useRef<GoalUiState>({ listScroll: 0, goalFocus: '', taskFocus: '' })
  const [brief, setBrief] = useState<TeamBriefView | null>(null)
  const [briefPending, setBriefPending] = useState(false)
  const [briefFailure, setBriefFailure] = useState<{ code: string; message: string }>()
  const briefError = briefFailure ? t(briefFailureKey(briefFailure.code)) : undefined
  const briefAttemptAt = useRef(0)
  const briefRequest = useRef<AbortController>()
  const briefRunning = useRef<Promise<boolean>>()
  const briefLoadedSignature = useRef<string>()
  const briefSignature = JSON.stringify([sessionId, view?.goals?.instructions.map(goal => [goal.id, goal.text, goal.answer?.seq]), view?.goals?.replies?.map(reply => reply.id), view?.tasks.map(task => [task.id, task.revision]), view?.messages.map(message => [message.id, message.status])])
  const briefInterval = brief && view?.messages.slice(-20).some(message => !brief.sourceMessages.includes(message.id)) ? 10000 : 90000
  const briefGeneratedAt = brief?.generatedAt ?? 0
  const latestBriefSignature = useRef(briefSignature)
  latestBriefSignature.current = briefSignature
  useEffect(() => { setBrief(null); setBriefFailure(undefined); briefAttemptAt.current = 0; briefLoadedSignature.current = undefined }, [sessionId])
  useEffect(() => {
    setBriefPending(false)
    return () => { briefRequest.current?.abort(); briefRequest.current = undefined }
  }, [visible, sessionId])
  // 自动整理：数据变化、限频结束和失败退避都在这里续排，不提供手动触发。单次仍是一次只读模型调用。
  useEffect(() => {
    if (!visible || !view || !loadBrief || (!view.tasks.length && !view.messages.length && !view.goals?.instructions.length)) return
    setBrief(current => current && briefLoadedSignature.current !== briefSignature ? { ...current, stale: true } : current)
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const sleep = (delay: number) => new Promise<void>(resolve => { timer = setTimeout(resolve, delay) })
    const attempt = async (): Promise<boolean> => {
      // 同一会话只留一个在途请求：等前一轮结束再判断，避免并发与重复计费。
      if (briefRunning.current) await briefRunning.current
      if (cancelled) return true
      const controller = new AbortController()
      briefRequest.current = controller
      briefAttemptAt.current = Date.now()
      setBriefPending(true); setBriefFailure(undefined)
      const task = (async (): Promise<boolean> => {
        try {
          const result = await loadBrief(sessionId, controller.signal)
          if (controller.signal.aborted) return false
          if (!result.ok) { setBriefFailure(result.error); return false }
          briefLoadedSignature.current = briefSignature
          setBrief(result.value ? { ...result.value, stale: result.value.stale || latestBriefSignature.current !== briefSignature } : null)
          return true
        } catch (error) {
          if (!controller.signal.aborted) setBriefFailure({ code: 'GARY_TEAM_CLIENT', message: String(error) })
          return false
        } finally {
          if (briefRequest.current === controller) { briefRequest.current = undefined; setBriefPending(false) }
        }
      })()
      briefRunning.current = task
      try { return await task } finally { if (briefRunning.current === task) briefRunning.current = undefined }
    }
    void (async () => {
      let failures = 0
      while (!cancelled) {
        // 首次按客户端限频等待；失败后按服务端 interval 退避，连续失败到上限转为低频复查。
        const delay = failures === 0
          ? Math.max(200, briefInterval - (Date.now() - briefAttemptAt.current), briefInterval - (Date.now() - briefGeneratedAt))
          : briefRetryDelay(failures, briefInterval)
        await sleep(delay)
        if (cancelled) return
        const done = await attempt()
        if (cancelled || done) return
        failures = Math.min(failures + 1, BRIEF_MAX_ATTEMPTS)
      }
    })()
    return () => { cancelled = true; if (timer !== undefined) clearTimeout(timer) }
  }, [visible, sessionId, briefSignature, loadBrief, briefInterval, briefGeneratedAt])
  const sessionRef = useRef(sessionId)
  const activeRef = useRef(visible)
  const wasVisible = useRef(false)
  const refreshGeneration = useRef(0)
  const refreshPending = useRef(0)
  sessionRef.current = sessionId
  activeRef.current = visible

  useEffect(() => {
    activeRef.current = visible
    return () => {
      refreshGeneration.current += 1
      activeRef.current = false
    }
  }, [sessionId, visible])

  useEffect(() => {
    refreshGeneration.current += 1
    setMode('office')
    setLoading(false)
    setView(null)
    setSelection(null)
    dismissAlert()
    setConversationMemberId(undefined)
    setConversationMinimized(true)
    setActivityOpen(false)
    setGoalSelectedId(undefined)
    goalUi.current = { listScroll: 0, goalFocus: '', taskFocus: '' }
  }, [sessionId])

  useEffect(() => {
    if (visible && !wasVisible.current) {
      setMode('office')
      setSelection(null)
    }
    wasVisible.current = visible
  }, [visible])

  // 工作台切视图、收起对话、换会话或关闭面板时，隐藏官方子树会让 hover 提示收不到 pointerleave。
  const shownView = useRef({ mode, minimized: conversationMinimized, sessionId })
  useEffect(() => {
    const previous = shownView.current
    shownView.current = { mode, minimized: conversationMinimized, sessionId }
    if (previous.mode !== mode || previous.sessionId !== sessionId
      || (!previous.minimized && conversationMinimized)) dismissHover()
  }, [mode, conversationMinimized, sessionId, dismissHover])

  useEffect(() => () => { dismissHover() }, [dismissHover])

  const refresh = useCallback(async (quiet = false): Promise<boolean> => {
    if (!activeRef.current || (quiet && refreshPending.current > 0)) return false
    const requestedSession = sessionId
    const generation = ++refreshGeneration.current
    refreshPending.current += 1
    if (!quiet) setLoading(true)
    let result: TeamActionResult<TeamView>
    try { result = await load(requestedSession) }
    catch (reason) {
      if (activeRef.current && sessionRef.current === requestedSession && refreshGeneration.current === generation) {
        setLoading(false)
        showAlert(taskErrorKey(reason))
      }
      return false
    } finally { refreshPending.current -= 1 }
    if (!activeRef.current || sessionRef.current !== requestedSession || refreshGeneration.current !== generation) return false
    setLoading(false)
    if (!result.ok) {
      showAlert(taskErrorKey(result.error))
      return false
    }
    setView(result.value)
    setSelection((current) => {
      if (current === null) return null
      if (current?.type === 'member') {
        const member = result.value.members.find(candidate => candidate.id === current.member.id)
        if (member !== undefined) return { ...current, member }
      }
      if (current?.type === 'task') {
        const task = result.value.tasks.find(candidate => candidate.id === current.task.id && candidate.status !== 'deleted')
        if (task !== undefined) return { type: 'task', task }
      }
      if (current?.type === 'message') {
        const message = result.value.messages.find(candidate => candidate.id === current.message.id)
        if (message !== undefined) return { type: 'message', message }
      }
      return null
    })
    if (!quiet) dismissAlert()
    return true
  }, [load, sessionId, showAlert, dismissAlert])

  // 提示不常驻：8 秒自动消失，Esc 或关闭按钮手动清除；切视图/切筛选/重开面板都会清空。
  useEffect(() => {
    if (alert === null) return
    const timer = setTimeout(dismissAlert, 8000)
    return () => clearTimeout(timer)
  }, [alert, dismissAlert])

  useEffect(() => {
    if (alert === null) return
    const closeOnEscape = (event: KeyboardEvent): void => { if (event.key === 'Escape') dismissAlert() }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [alert, dismissAlert])

  // 只在真正切视图/切面板/换选择目标时清空；同一任务的一次 revision 刷新不能把刚给的提示吞掉。
  const selectionKey = selection?.type === 'task' ? `task:${selection.task.id}`
    : selection?.type === 'member' ? `member:${selection.member.id}`
      : selection?.type === 'message' ? `message:${selection.message.id}` : ''
  useEffect(() => { dismissAlert() }, [mode, visible, sessionId, selectionKey, dismissAlert])

  useEffect(() => {
    if (!visible) return
    void refresh()
  }, [refresh, visible])

  const polling = view === null || view.members.some(member => member.status === 'running' || member.status === 'provisioning')
  useEffect(() => {
    if (!visible) return
    let timer: number | undefined
    let dirty = false
    let disposed = false
    const schedule = () => {
      dirty = true
      if (timer !== undefined || disposed) return
      timer = window.setTimeout(async () => {
        timer = undefined
        if (disposed) return
        if (refreshPending.current > 0) { schedule(); return }
        dirty = false
        await refresh(true)
        if (dirty && !disposed) schedule()
      }, 120)
    }
    const unsubscribe = subscribeView(sessionId, schedule)
    // live Agents 的运行状态不是 team/* 持久事件，保留低频补充读取。
    const poll = polling ? window.setInterval(schedule, 2_000) : undefined
    return () => { disposed = true; unsubscribe(); window.clearInterval(poll); window.clearTimeout(timer) }
  }, [refresh, subscribeView, sessionId, visible, polling])

  useEffect(() => {
    if (selection === null && !activityOpen && goalSelectedId === undefined) return
    const closeOnEscape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented || (event.target as HTMLElement)?.closest('input, textarea, [contenteditable], [role=menu], [role=dialog]')) return
      // 目标详情优先返回目标列表并恢复来源行焦点；没有打开详情时才清任务/活动选择。
      if (goalSelectedId !== undefined) { goalUi.current.goalFocus = goalSelectedId; setGoalSelectedId(undefined); return }
      setSelection(null); setActivityOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => { window.removeEventListener('keydown', closeOnEscape) }
  }, [selection, activityOpen, goalSelectedId])

  const running = view?.members.filter(member => memberVisualState(member, sessionStatus?.get(member.id)) === 'running').length ?? 0
  const appearance = useMemo(() => ({ current: { roles: new Map(), tones: new Map() } as AgentAppearance }), [sessionId])
  const { roles: symbolRoles, tones: symbolTones } = useMemo(() => {
    appearance.current = assignAgentSymbols(view?.members ?? [], appearance.current)
    return appearance.current
  }, [appearance, view?.members])
  const lead = view?.members.find(member => member.role === 'lead')
  const conversationMember = view?.members.find(member => member.id === conversationMemberId) ?? lead
  useEffect(() => {
    if (view && conversationMemberId && !view.members.some(member => member.id === conversationMemberId)) {
      setConversationMemberId(undefined)
    }
  }, [view, conversationMemberId])
  const showInspector = (activityOpen || selection !== null) && mode === 'office'
  const goalText = brief?.headline ?? t('brief.overview')
  const setModeAndSelection = (next: ViewMode): void => {
    setMode(next)
    setSelection(null)
    setActivityOpen(false)
    setConversationMinimized(true)
  }
  const openMemberConversation = (member: TeamMember): void => {
    setConversationMemberId(member.id)
    setConversationMinimized(false)
    setMode('office'); setSelection(null); setActivityOpen(false)
  }
  const openMemberDetails = (member: TeamMember): void => {
    setMode('office')
    setSelection({ type: 'member', member })
    setActivityOpen(false)
    setConversationMinimized(true)
  }
  const select = (next: TeamSelection | null): void => {
    setActivityOpen(false)
    if (next?.type === 'member') { openMemberConversation(next.member); return }
    if (next?.type === 'message') {
      const row = view ? workstreams(view, brief).find(row => row.messages.some(message => message.id === next.message.id)) : undefined
      setGoalSelectedId(row?.id); setMode('tasks'); setSelection(null); setConversationMinimized(true); return
    }
    setSelection(next)
    setConversationMinimized(true)
  }
  const openTask = (task: TeamTask): void => {
    setSelection({ type: 'task', task })
    setActivityOpen(false)
    setConversationMinimized(true)
    setMode('tasks')
    const group = view ? workstreams(view, brief).find(row => row.tasks.some(item => item.id === task.id)) : undefined
    setGoalSelectedId(group?.id)
  }
  const navigateOffice = (target: 'tasks' | 'messages' | 'activity'): void => {
    if (target === 'activity') { setSelection(null); setActivityOpen(true); setConversationMinimized(true) }
    else setModeAndSelection('tasks')
  }
  const openSource = (source: string): void => {
    if (!view) return
    if (source.startsWith('task:')) { const task = view.tasks.find(task => task.id === source.slice(5)); if (task) { openTask(task) } }
    else if (source.startsWith('instruction:') || source.startsWith('reply:')) {
      const group = workstreams(view, brief).find(row => source.startsWith('instruction:') ? row.instructions.some(goal => goal.id === source.slice(12)) : row.replies.some(reply => reply.id === source.slice(6)))
      if (group) { setGoalSelectedId(group.id); setMode('tasks'); setSelection(null); setActivityOpen(false); setConversationMinimized(true) }
    }
    else if (source.startsWith('message:')) { const message = view.messages.find(message => message.id === source.slice(8)); if (message) select({ type: 'message', message }) }
  }
  // 无任务也无通信时不请求模型，也不显示“尚未整理”这种未完成态。
  const hasBriefInput = (view?.tasks.some(task => task.status !== 'deleted') ?? false) || (view?.messages.length ?? 0) > 0 || (view?.goals?.instructions.length ?? 0) > 0
  // 解读由插件自动续排，工作进展不再提供手动刷新入口。
  const stamp = <BriefStamp brief={brief} pending={briefPending} error={briefError} t={t} />

  return (
    <section ref={surface} className={`${css.panel} ${shell.workbench}`} role="region" aria-label={t('trigger')} data-team-panel data-view={mode}>
      <header className={css.panelHeader}>
        <AgentSymbol role="team" className={shell.brand} />
        <div className={css.panelTitle}>
          <div className={css.panelTitleMain}>
            <strong>{t('trigger')}</strong>
            <span className={css.teamSummary}>{t('teamSummary', { members: view?.members.length ?? 0, running })}</span>
          </div>
          <div className={shell.goal}><span>{t('goal')}</span><strong title={goalText}>{goalText}</strong></div>
        </div>
        <div className={css.headerActions}>
          <Button className={shell.materialButton} variant="outline" size="sm" disabled={!lead} onClick={() => { if (lead) openMemberConversation(lead) }}>{t('dock.openLead')}</Button>
          <Tooltip label={t('refresh')} side="bottom" portal><button type="button" className={css.iconButton} aria-label={t('refresh')} data-team-refresh onClick={() => { void refresh() }}><IconRefreshOutlineMedium /></button></Tooltip>
        </div>
      </header>
      <nav className={css.tabs} role="tablist" aria-label={t('views')}>
        {(['office', 'tasks'] as const).map(item => (
          <button key={item} type="button" role="tab" data-team-view={item} tabIndex={mode === item ? 0 : -1} aria-selected={mode === item}
            onKeyDown={event => {
              const modes: ViewMode[] = ['office', 'tasks']
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
              event.preventDefault()
              const next = event.key === 'Home' ? 0 : event.key === 'End' ? modes.length - 1 : (modes.indexOf(item) + (event.key === 'ArrowRight' ? 1 : modes.length - 1)) % modes.length
              setModeAndSelection(modes[next]!)
              ;(event.currentTarget.parentElement?.children[next] as HTMLElement)?.focus()
            }} onClick={() => { setModeAndSelection(item) }}>
            {t(`view.${item}`)}
            {item === 'tasks' && view !== null && <span>{workstreams(view, brief).filter(row => !row.unlinked).length}</span>}
          </button>
        ))}
      </nav>
      {alert !== null && <div className={css.error} role="alert" data-team-error>
        <span>{t(alert.key)}</span>
        <button type="button" className={css.errorClose} aria-label={t('task.error.close')} onClick={dismissAlert}>×</button>
      </div>}
      {loading && view === null && <div className={css.loading}>{t('loading')}</div>}
      {view !== null && (
        <div className={`${css.panelBody} ${shell.body}`}>
          {view.readOnly === 'automatic-subagents' && <div className={css.notice} role="status">{t('automatic.readOnly')}</div>}
          <div className={shell.viewport} data-inspector={showInspector}>
            <main className={css.main}>
              <TeamOffice key={`office:${sessionId}`} view={view} sessionStatus={sessionStatus} active={visible} hidden={false} brief={brief} briefPending={briefPending} symbolRoles={symbolRoles} symbolTones={symbolTones}
                selectedMemberId={selection?.type === 'member' ? selection.member.id : conversationMember?.id} onSelect={select} onNavigate={navigateOffice} t={t} />
              <div className={`${css.taskMode} ${shell.fieldDrawer}`} hidden={mode !== 'tasks'} data-field-drawer="tasks">
                <header className={shell.taskDrawerHeader}>
                  <div className={shell.drawerToolbar}>
                    <strong>任务</strong>
                    <div className={shell.taskDrawerActions}>
                      {briefPending && <span className={css.readingState} role="status">整理中</span>}
                      {briefError && <Tooltip label={briefError} portal><span className={css.readingState} tabIndex={0}>按原始记录展示</span></Tooltip>}
                      <button type="button" className={shell.iconButton} aria-label={t('close')} onClick={() => setModeAndSelection('office')}><IconCloseOutlineMedium size={16} /></button>
                    </div>
                  </div>
                </header>
                <div className={shell.drawerContent}><GoalTimeline goals={view.goals} view={view} brief={brief} roles={symbolRoles} tones={symbolTones}
                  sessionStatus={sessionStatus} selectedId={goalSelectedId} selectedTaskId={selection?.type === 'task' ? selection.task.id : undefined} ui={goalUi}
                  onSelect={id => { setGoalSelectedId(id); setSelection(null) }} onMember={openMemberConversation}
                  onTask={id => { const task = view.tasks.find(candidate => candidate.id === id && candidate.status !== 'deleted'); if (task) openTask(task) }} t={t} /></div>
              </div>
            </main>
            {showInspector && <aside className={`${css.inspector} ${shell.contextPanel}`} data-context-panel data-task-inspector={selection?.type === 'task' ? 'true' : undefined}>
              <button type="button" className={`${css.iconButton} ${css.inspectorClose}`} aria-label={t('close')} onClick={() => { setSelection(null); setActivityOpen(false) }}><IconCloseOutlineMedium size={14} /></button>
              {stamp}{activityOpen ? <><div className={shell.readingOverview}>{brief ? <><h2>{brief.headline}</h2><Reading row={brief} onSource={openSource} t={t} /></> : <p>{t(hasBriefInput ? 'brief.unread' : 'brief.empty')}</p>}</div><OfficeActivity brief={brief} view={view} sessionStatus={sessionStatus} roles={symbolRoles} tones={symbolTones} onMember={openMemberDetails} onTask={openTask} t={t} /></>
                : selection?.type === 'member' ? <MemberInspector member={selection.member} view={view} brief={brief} roles={symbolRoles} tones={symbolTones} sessionStatus={sessionStatus} onOpenConversation={openMemberConversation} onTask={openTask} t={t} />
                : null}
            </aside>}
          </div>
          <ConversationDock brief={brief} minimized={conversationMinimized} view={view} member={conversationMember} sessionStatus={sessionStatus} roles={symbolRoles} tones={symbolTones} onMember={member => { setConversationMemberId(member.id) }} onTask={openTask}
            onMinimize={() => setConversationMinimized(value => !value)}
            conversation={visible && conversationMember ? renderConversation(conversationMember, undefined, !conversationMinimized) : null} t={t} />
        </div>
      )}
    </section>
  )
}
