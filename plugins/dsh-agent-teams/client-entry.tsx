import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type { SessionReference, SessionTarget } from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type {} from '@deepseek-ai/dsh-client-ui-input-trigger/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-session-status/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import { AgentConversation, ConversationBody } from './ui/AgentConversation'
import { SessionRowRunBadge } from './ui/SessionRowRunBadge'
import { useWorkbenchLayout } from './ui/WorkbenchLayout'
import css from './ui/TeamAction.module.css'
import type { PropsRenderSlots } from '@deepseek-ai/dsh-client-ui-slots'
import { TeamAction, type TeamActionProps, type TeamActionInjected } from './ui/TeamAction'
import { TeamTrigger } from './ui/TeamGuide'
import { createOnboarding, type Onboarding } from './ui/onboarding'
import { createActions, rootSessionId as findRoot } from './client-actions.mjs'
import { createHoverDismisser } from './ui/hover-dismiss'
import { NS, zh, en, type TeamKey } from './ui/locales'
import { TEAM_MARKERS } from './authorization.mjs'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap { 'gary-agent-teams': TeamKey }
}
declare module '@deepseek-ai/dsh-api-session-controller/client' {
  interface SessionReferenceSourceMap { garyAgentTeams: unknown }
}
const TAB = '@gary/dsh-agent-teams'
// 工作台使用独立扩展页签，不替换官方 subagent 入口及任务面板。
const KIND = 'agent-team'
export const inject = ['sessions', 'slots', 'locale', 'sidebarRight', 'sidebarRightTabs', 'inputTriggers', 'uiWorkspace', 'remote', 'remote.subagents', 'uiSession', 'uiSession.sessionStatus', 'conversation']

function Panel(props: Omit<TeamActionProps, keyof TeamActionInjected> & { ctx: Context; guide: Onboarding } & PropsRenderSlots<'gary.team.conversation'>) {
  const rootSessionId = findRoot(props.ctx.sessions, props.sessionId)
  const actions = useMemo(() => createActions(props.ctx), [props.ctx])
  const references = useMemo(() => new Map<string, SessionReference>(), [props.ctx, rootSessionId])
  const acquireConversation = useMemo(() => (target: SessionTarget) => {
    const id = typeof target === 'string' ? target : target.childSessionId
    let reference = references.get(id)
    if (!reference) {
      reference = props.ctx.sessions.retain(target, { source: 'garyAgentTeams' })
      references.set(id, reference)
      const owned = reference
      // 失败的打开引用不能永久留在草稿缓存；重试允许重新 retain，成功引用仍复用。
      void owned.ready.catch(() => {
        if (references.get(id) !== owned) return
        references.delete(id)
        try { owned.release() } catch {}
      })
    }
    return reference
  }, [props.ctx, references])
  // 关闭成员面板后仍保留本工作台已访问会话的草稿；切换根会话或插件卸载时统一释放。
  useEffect(() => () => { for (const reference of references.values()) reference.release(); references.clear() }, [references])
  const tabInfo = props.useTabInfo()
  const visible = tabInfo.tab.visible
  const workbenchContainer = useWorkbenchLayout(props.ctx, visible, tabInfo.panel.id)
  // 工作台隐藏/收起/切视图时官方提示收不到 pointerleave，这里补发并保证最多一个。
  const hover = useRef<ReturnType<typeof createHoverDismisser> | undefined>(undefined)
  const dismissHover = useCallback(() => { hover.current?.close() }, [])
  useEffect(() => {
    const node = workbenchContainer.current
    if (node === null) return
    const handle = createHoverDismisser(node)
    hover.current = handle
    return () => { hover.current = undefined; handle.dispose() }
  }, [workbenchContainer])
  useEffect(() => { if (!visible) dismissHover() }, [visible, dismissHover])
  useEffect(() => { if (visible) props.guide.opened() }, [props.guide, visible])
  useEffect(() => {
    if (!visible) actions.cancelRequests()
    return () => actions.cancelRequests()
  }, [actions, props.sessionId, visible])
  return <div ref={workbenchContainer} className={css.workbenchSurface} data-gary-team-surface={visible ? 'active' : undefined}><TeamAction key={rootSessionId} {...props} {...actions} dismissHover={dismissHover} sessionId={rootSessionId} renderConversation={(member, task, active) => member.role !== 'lead' && member.subagentMode !== 'continuable'
    ? <p className={css.conversationUnavailable}>{props.t('conversation.oneShotReadOnly')}</p>
    : <AgentConversation acquire={acquireConversation} ctx={props.ctx} rootId={rootSessionId} member={member} task={task} active={active}
      SessionProvider={props.SessionProvider} renderSlot={props.renderSlot} t={props.t} />} /></div>
}

export function apply(ctx: Context) {
  ctx.effect(() => {
    const style = document.createElement('style')
    // 官方加载器会认领无归属样式；必须在插入前标明本插件身份，避免其他插件更新时误删。
    style.dataset.plugin = TAB
    style.dataset.pluginCss = TAB + '/client.css'
    style.dataset.garyAgentTeams = '0.1.83'
    style.textContent = '__GARY_TEAM_CSS__'
    document.head.append(style)
    return () => style.remove()
  }, 'Gary 团队：主题样式')
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'Gary 团队：中英文')
  const t = ctx.locale.bind(NS)
  let feedback: { confirm: (question: { title: string; message: string; confirmLabel: string; cancelLabel: string; danger: boolean }) => Promise<boolean> } | undefined
  ctx.inject(['garyFeedback'], child => {
    const service = child.get('garyFeedback') as NonNullable<typeof feedback>
    feedback = service
    child.effect(() => () => { if (feedback === service) feedback = undefined })
  })
  const confirmDelete: TeamActionInjected['confirmDelete'] = async task => {
    const service = feedback
    if (!service) return undefined
    const accepted = await service.confirm({ title: t('deleteConfirm'), message: task.subject + '\n' + t('deleteDescription'),
      confirmLabel: t('delete'), cancelLabel: t('cancel'), danger: true })
    return accepted && feedback === service
  }
  const guide = createOnboarding(window.localStorage, window)
  ctx.effect(() => () => guide.dispose(), 'Agent Teams 工作台：入口引导生命周期')
  guide.setBlocked(false)
  ctx.effect(() => ctx.sidebarRightTabs.register({
    id: TAB, kind: KIND, priority: 'extension', title: () => t('trigger'),
  }), 'Gary 团队：页签')
  ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
    name: 'conversation.session.header.actions', id: 'gary-agent-teams', priority: -10, order: -20, locale: NS,
    inject: () => ({ ctx, guide, openTeam: () => ctx.sidebarRight.openTab(KIND) }),
  }, TeamTrigger))
  ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
    name: 'sidebar.right.pane.tab', key: TAB, locale: NS,
    children: { 'gary.team.conversation': { kind: 'single', scope: 'session' } }, inject: () => ({ ctx, guide, confirmDelete }),
  }, Panel))
  ctx.slots.inject('gary.team.conversation', () => ctx.slots.register({ name: 'gary.team.conversation', locale: NS }, ConversationBody))
  // 官方侧栏会话行的附加 loading：团队有成员执行时显示，只读官方快照，不改官方 sessionStatus。
  ctx.slots.inject('sidebar.session.row.trailing', () => ctx.slots.register({
    name: 'sidebar.session.row.trailing', id: 'gary-agent-teams-team-running', order: 10, locale: NS,
    inject: () => ({ ctx }),
  }, SessionRowRunBadge))
  const candidates = TEAM_MARKERS.map(marker => ({
    name: marker.slice(1), description: '使用智能体团队并延续后续协作；原消息只发送一次', value: marker,
  }))
  ctx.effect(() => ctx.inputTriggers.registerSource({
    trigger: '/', name: 'Agent Teams 工作台', order: -10, showGroupTitle: false,
    async candidates(session, request) {
      if (ctx.sessions.subagentAddress(session.sessionId)) return []
      // 菜单始终提供入口；官方能力未启用由面板和执行工具明确提示，不能默默挂起。
      return candidates.filter(candidate => candidate.name.includes(request.query.toLowerCase()))
    },
    lexicon(session) { return ctx.sessions.subagentAddress(session.sessionId) ? [] : candidates.map(candidate => candidate.name) },
    onPick({ candidate }) { return { text: candidate.value + ' ' } },
  }), 'Gary 团队：组队指令候选')
}
