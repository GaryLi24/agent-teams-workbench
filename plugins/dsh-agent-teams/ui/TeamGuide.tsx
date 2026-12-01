import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import type { Context } from '@deepseek-ai/cordis'
import { Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import { teamIntent } from '../authorization.mjs'
import { createActions } from '../client-actions.mjs'
import { AgentSymbol } from './AgentSymbol'
import type { TeamActionInjected, TeamTriggerProps } from './TeamAction'
import type { Onboarding } from './onboarding'
import buttonCss from './TeamAction.module.css'
import css from './TeamGuide.module.css'

/** 入口独立读取真实团队状态，不依赖工作台是否展开，也不激活冷会话。 */
function useTeamRunning(ctx: Context, sessionId: TeamTriggerProps['sessionId'], openState: string, child: boolean) {
  const actions = useMemo<Pick<TeamActionInjected, 'load' | 'subscribeView'> & { cancelRequests: () => void }>(() => createActions(ctx), [ctx])
  const [activity, setActivity] = useState({ sessionId, running: false })
  useEffect(() => {
    setActivity({ sessionId, running: false })
    if (child) return
    let disposed = false, pending = false, dirty = false
    let timer: number | undefined
    const refresh = async () => {
      if (disposed || document.hidden) return
      if (pending) { dirty = true; return }
      pending = true
      dirty = false
      try {
        const result = await actions.load(sessionId)
        if (disposed || document.hidden) return
        // 官方给所有根会话补一个 lead；普通单 Agent 执行不能误亮团队入口。
        let requested = false
        for (const entry of ctx.sessions.binding(sessionId)?.eventSource.getSnapshot().entries ?? []) {
          if (entry.type !== 'event') continue
          const event = entry.event
          if (event.type === 'turn/start' || event.type === 'turn/end') requested = false
          if (event.type === 'user/message' && event.data.source?.kind === 'user') {
            requested = teamIntent(event.data.content.filter(block => block.type === 'text').map(block => block.text).join('\n'))
          }
        }
        const team = result?.ok && (requested || result.value.members.some(member => member.role === 'teammate')
          || result.value.tasks.length > 0 || result.value.messages.length > 0)
        setActivity({ sessionId, running: Boolean(team && result.ok && result.value.members.some(member => member.status === 'running')) })
      } finally {
        pending = false
        if (dirty && !disposed && !document.hidden) schedule()
      }
    }
    const schedule = () => {
      if (disposed || document.hidden || timer !== undefined) return
      timer = window.setTimeout(() => { timer = undefined; void refresh() }, 120)
    }
    const visibility = () => {
      window.clearTimeout(timer)
      timer = undefined
      actions.cancelRequests()
      setActivity({ sessionId, running: false })
      if (!document.hidden) void refresh()
    }
    const unsubscribe = actions.subscribeView(sessionId, schedule)
    const poll = window.setInterval(schedule, 2_000)
    document.addEventListener('visibilitychange', visibility)
    void refresh()
    return () => {
      disposed = true
      unsubscribe()
      window.clearTimeout(timer)
      window.clearInterval(poll)
      document.removeEventListener('visibilitychange', visibility)
      actions.cancelRequests()
    }
  }, [actions, ctx, sessionId, openState, child])
  return activity.sessionId === sessionId && activity.running
}

/** 入口提示不抢输入焦点；只有已经送达的用户指令触发对话引导。 */
export function TeamTrigger({ ctx, guide, sessionId, useSession, openTeam, t }: TeamTriggerProps & { ctx: Context; guide: Onboarding }) {
  useSyncExternalStore(guide.subscribe, guide.getSnapshot)
  const openState = useSession(snapshot => snapshot.openState)
  const child = ctx.sessions.subagentAddress(sessionId)
  const running = useTeamRunning(ctx, sessionId, openState, Boolean(child))
  const kind = child ? null : guide.kind(sessionId)
  const anchor = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top: number; side: string; arrow: number } | null>(null)
  useEffect(() => {
    if (child) return
    const source = ctx.sessions.binding(sessionId)?.eventSource
    if (!source) return
    const observe = () => {
      const snapshot = source.getSnapshot()
      if (snapshot.change.kind !== 'append' && snapshot.change.kind !== 'replace') return
      // 初始历史只补看本次启用之后的消息，翻页不会触发历史指令。
      const entries = snapshot.change.kind === 'append' ? snapshot.change.entries : snapshot.entries
      for (const entry of entries) {
        const event = entry.event
        if (entry.type !== 'event' || event.type !== 'user/message' || event.time < guide.startedAt) continue
        if (event.data.source?.kind !== 'user') continue
        const text = event.data.content.filter(block => block.type === 'text').map(block => block.text).join('\n').trim()
        if ((text.startsWith('/agent-teams') || text.endsWith('/agent-teams')) && teamIntent(text)) guide.activate(sessionId)
      }
    }
    const dispose = source.subscribe(observe)
    observe()
    return dispose
  }, [ctx, guide, sessionId, openState, child])
  useLayoutEffect(() => {
    if (!kind) { setPosition(null); return }
    const place = () => {
      const rect = anchor.current?.getBoundingClientRect()
      const bubble = panel.current
      if (!rect || !bubble) return
      const margin = 12, gap = 10
      const width = bubble.offsetWidth, height = bubble.offsetHeight
      const side = rect.bottom + gap + height > window.innerHeight - margin && rect.top - gap - height >= margin ? 'top' : 'bottom'
      const left = Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin))
      const top = Math.max(margin, Math.min(side === 'top' ? rect.top - gap - height : rect.bottom + gap, window.innerHeight - height - margin))
      setPosition({ left, top, side, arrow: Math.max(16, Math.min(rect.left + rect.width / 2 - left, width - 16)) })
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(panel.current!)
    observer.observe(anchor.current!)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => { observer.disconnect(); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [kind, sessionId])
  const dismiss = () => {
    const returnFocus = panel.current?.contains(document.activeElement)
    guide.dismiss()
    if (returnFocus) anchor.current?.focus()
  }
  useEffect(() => {
    if (!kind) return
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); dismiss() }
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [kind, guide, sessionId])
  const open = () => { openTeam(); guide.opened() }
  return <>
    <Tooltip label={t('trigger.open')} side="bottom" portal disabled={kind !== null}>
      <button ref={anchor} type="button" className={buttonCss.trigger} data-running={running} aria-label={running ? `${t('trigger.open')} · ${t('memberStatus.running')}` : t('trigger.open')} onClick={open}>
        <AgentSymbol role="team" className={buttonCss.triggerPiece} />
      </button>
    </Tooltip>
    {kind && createPortal(<div ref={panel} className={css.bubble} role="region" aria-label={t('guide.title')}
      data-side={position?.side} style={{ left: position?.left ?? 0, top: position?.top ?? 0, visibility: position ? 'visible' : 'hidden', '--guide-arrow': `${position?.arrow ?? 16}px` } as CSSProperties}>
      <div className={css.content}>
      <p aria-live="polite">{t('guide.description')}</p>
      <div className={css.actions}>
        <button type="button" onClick={dismiss}>{t('guide.dismiss')}</button>
        <button type="button" className={css.open} onClick={open}>{t('guide.open')}</button>
      </div>
      </div>
    </div>, document.body)}
  </>
}
