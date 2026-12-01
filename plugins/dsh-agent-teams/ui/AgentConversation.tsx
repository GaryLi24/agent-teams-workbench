import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { SessionReference, SessionTarget } from '@deepseek-ai/dsh-api-session-controller/client'
import type { FactoryLocalComponentPropsOf, PropsLocale, PropsRenderFactories, PropsRenderSlots, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { ConversationContentInputProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { TeamMemberView, TeamTaskView } from './types'
import type { TeamActionProps } from './TeamAction'
import { NS } from './locales'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import { acquireConversationSeat } from './WorkbenchLayout'
import { observeCompositionLayout } from './composition-layout'
import css from './TeamAction.module.css'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface SlotMap {
    'gary.team.conversation': { kind: 'single'; scope: 'session'; owner: { task?: TeamTaskView } & Pick<ConversationContentInputProps, 'onWorkspaceSelected'> }
  }
}

/** 在官方 views 席位提供正文滚动区，输入继续由原 composer 席位承载。 */
export function TeamTranscript({ renderSlot }: FactoryLocalComponentPropsOf<'conversation.content', 'views'>) {
  const viewport = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const node = viewport.current
    if (!node) return
    const update = () => {
      node.style.setProperty('--dsh-conversation-viewport-height', `${node.clientHeight}px`)
      node.style.setProperty('--dsh-conversation-viewport-width', `${node.clientWidth}px`)
    }
    const observer = new ResizeObserver(update)
    observer.observe(node)
    update()
    return () => observer.disconnect()
  }, [])
  return <div ref={viewport} data-gary-team-transcript data-conversation-scroll>
    {renderSlot('conversation.session', {})}
  </div>
}

export function ConversationBody(props: PropsRuntime<'gary.team.conversation'> & PropsRenderFactories & PropsLocale<typeof NS> & Pick<ConversationContentInputProps, 'onWorkspaceSelected'>) {
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = container.current
    if (!root) return
    const stop = observeCompositionLayout(root)
    // 通过宿主模块身份解析导航类，避免依赖桌面与 npm 构建的不同哈希。
    const style = root.ownerDocument.querySelector('style[data-plugin="@deepseek-ai/dsh-client-ui-chat"][data-path="src/client/chat/TurnNavigator.module.css"]')
    const frame = style?.textContent?.match(/\.([\w-]+_frame)\b/u)?.[1]
    if (!frame) return stop
    const mark = () => {
      for (const nav of Array.from(root.querySelectorAll(`nav.${frame}`))) nav.setAttribute('data-gary-team-navigator', '')
    }
    const observer = new MutationObserver(mark)
    observer.observe(root, { childList: true, subtree: true })
    mark()
    return () => { stop(); observer.disconnect(); for (const nav of Array.from(root.querySelectorAll('[data-gary-team-navigator]'))) nav.removeAttribute('data-gary-team-navigator') }
  }, [])
  const session = props.useSession(s => s)
  const [inserted, setInserted] = useState<string>()
  useEffect(() => {
    if (!props.task || inserted === props.task.id) return
    // 任务关联只写入可见草稿，保留原有文字、引用和附件；不自动发送。
    const span = props.inputActions.captureInsertion()
    if (props.inputActions.insertText(`\n[${props.task.id}] ${props.task.subject}\n`, span)) setInserted(props.task.id)
  }, [props.task, inserted, props.inputActions])
  const child = session.subagent !== null && session.subagent.address.mode !== 'continuable'
  const rejectFiles = () => {
    // 提示与草稿绑定当前面板，不能让左侧根会话的全局 drop 监听误收附件。
    setAttachmentNotice(props.t('conversation.childImages'))
  }
  const [attachmentNotice, setAttachmentNotice] = useState<string>()
  return <div ref={container} className={css.embeddedConversation} data-gary-team-conversation
    onDragOverCapture={event => { if (child && event.dataTransfer.types.includes('Files')) { event.preventDefault(); event.stopPropagation() } }}
    onDropCapture={event => { if (child && event.dataTransfer.files.length) { event.preventDefault(); event.stopPropagation(); rejectFiles() } }}
    onPasteCapture={event => { if (child && event.clipboardData.files.length) { event.preventDefault(); event.stopPropagation(); rejectFiles() } }}>
    {attachmentNotice && <p className={css.attachmentNotice} role="status">{attachmentNotice}</p>}
    {props.renderFactorySlot('conversation.content', {
      variant: 'embedded', phase: session.openState === 'loading' ? 'settling' : 'active', hero: false, onWorkspaceSelected: props.onWorkspaceSelected,
    }, { slots: { views: TeamTranscript } })}
  </div>
}

/** 只持有官方会话引用；卸载释放展示，不停止执行或撤销队列。 */
export function AgentConversation({ ctx, rootId, member, task, acquire, active, SessionProvider, renderSlot, t }: {
  ctx: Context; rootId: SessionId; member: TeamMemberView; task?: TeamTaskView; active: boolean
  acquire: (target: SessionTarget) => SessionReference
  t: TeamActionProps['t']
} & PropsRenderSlots<'gary.team.conversation'>) {
  const [reference, setReference] = useState<SessionReference>()
  const [error, setError] = useState(false)
  const [facetError, setFacetError] = useState(false)
  const [facetReady, setFacetReady] = useState(false)
  const [retry, setRetry] = useState(0)
  const [seatReady, setSeatReady] = useState(false)
  const current = useSyncExternalStore(ctx.uiSession.adapter.current.subscribe, ctx.uiSession.adapter.current.getSnapshot)
  const root = ctx.sessions.subagentAddress(rootId)?.parentSessionId ?? rootId
  const targetId = member.role === 'lead' ? root : member.id
  const sharesMain = current.key === targetId

  // 正文装配按「任一引用保留 conversation facet」工作：草稿引用只保对象与输入，所以这里为当前展示成员再持一个
  // facet 引用。它只随本组件存在——切换成员、收起面板、切根会话或卸载都会卸载本组件并释放，避免成员常驻历史。
  useEffect(() => {
    setFacetReady(false)
    setFacetError(false)
    if (!active) return
    let disposed = false
    let facet: SessionReference | undefined
    try {
      facet = ctx.sessions.retain(member.role === 'lead' ? root : {
        parentSessionId: member.parentSessionId!, childSessionId: member.id, mode: 'continuable',
      }, { source: 'garyAgentTeams', facets: { conversation: true } })
      facet.ready.then(() => { if (!disposed) setFacetReady(true) }, () => { if (!disposed) setFacetError(true) })
    } catch { setFacetError(true) }
    return () => { disposed = true; try { facet?.release() } catch {} }
  }, [active, ctx, root, member.id, member.role, member.parentSessionId, retry])

  useEffect(() => {
    let disposed = false
    setError(false)
    setReference(undefined)
    try {
      const owned = acquire(member.role === 'lead' ? root : {
        parentSessionId: member.parentSessionId!, childSessionId: member.id, mode: 'continuable',
      })
      owned.ready.then(() => { if (!disposed) setReference(owned) }, () => { if (!disposed) setError(true) })
    } catch { setError(true) }
    return () => { disposed = true }
  }, [acquire, root, member.id, member.role, member.parentSessionId, retry])

  useLayoutEffect(() => {
    setSeatReady(false)
    // 与停靠工作台共享编辑席位，也处理浮动面板与正常会话重合的情况。
    const release = sharesMain ? acquireConversationSeat(ctx) : undefined
    const frame = requestAnimationFrame(() => setSeatReady(true))
    return () => { cancelAnimationFrame(frame); release?.() }
  }, [ctx, targetId, sharesMain])

  if (error || (active && facetError)) return <div className={css.error} role="alert"><span>{t('conversation.readFailed')}</span><Button size="sm" variant="ghost" onClick={() => setRetry(value => value + 1)}>{t('conversation.retry')}</Button></div>
  if (!reference || !seatReady || (active && !facetReady)) return <div className={css.loading}>{t('conversation.loading')}</div>
  return <SessionProvider session={reference}>
    {renderSlot('gary.team.conversation', { ...(task ? { task } : {}), onWorkspaceSelected: (id, adopt) => ctx.uiWorkspace.openWorkspace(id, adopt) })}
  </SessionProvider>
}

