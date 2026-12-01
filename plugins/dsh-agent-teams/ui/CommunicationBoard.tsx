import { Component, useId, useMemo, useState, type ReactNode, type ComponentProps } from 'react'
import { Button, Menu, IconChevronRightOutlineMedium, IconCloseOutlineMedium, IconInfoOutlineMedium, MarkdownText, extractMarkdownPlainText, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import { AgentSymbol, agentSymbolRole, type AgentSymbolRole } from './AgentSymbol'
import { MessageTime } from './MessageTime'
import type { TeamMemberView, TeamMessageView, TeamView, TeamBriefView } from './types'
import type { TeamActionProps } from './TeamAction'
import css from './TeamAction.module.css'
import shell from './WorkbenchShell.module.css'

function textContent(blocks: TeamMessageView['content']): string {
  return blocks.flatMap(block => block.type === 'text' ? [block.text] : []).join('\n').trim()
}

/** 线路与消息共用官方消息窗口；筛选仅改变阅读范围，不推断送达或执行。 */
function MessageBoard({ view, brief, stamp, briefError, symbolRoles, symbolTones, onMember, onTask, onGoal, onClose, taskIds, embedded, t }: {
  view: TeamView; brief?: TeamBriefView | null; stamp?: ReactNode; briefError?: string; symbolRoles: ReadonlyMap<string, AgentSymbolRole>; symbolTones: ReadonlyMap<string, number>
  onMember: (member: TeamMemberView) => void; onTask?: (id: string) => void; onGoal?: (id: string) => void; onClose?: () => void
  taskIds?: string[]; embedded?: boolean; t: TeamActionProps['t']
}) {
  const bodyPrefix = useId()
  const [route, setRoute] = useState<string>()
  const [taskFilter, setTaskFilter] = useState('all')
  const [tasksOpen, setTasksOpen] = useState(false)
  const [routesOpen, setRoutesOpen] = useState(false)
  const [internal, setInternal] = useState(false)
  const [expandedMessages, setExpandedMessages] = useState<ReadonlySet<string>>(() => new Set())
  const messageMarkdownLabels = useMemo(() => ({ code: { copyLabel: t('markdown.copy'), copiedLabel: t('markdown.copied') }, footnotes: t('markdown.footnotes') }), [t])
  const routes = useMemo(() => {
    const map = new Map<string, { id: string; names: string[]; count: number }>()
    for (const message of view.messages) {
      const names = [...new Set([message.senderName, message.targetName])].sort()
      const id = JSON.stringify(names)
      const entry = map.get(id)
      if (entry) entry.count++
      else map.set(id, { id, names, count: 1 })
    }
    return [...map.values()]
  }, [view.messages])
  const selectedRoute = routes.find(item => item.id === route)
  const related = taskIds === undefined ? view.messages : view.messages.filter(message => message.taskIds?.some(id => taskIds.includes(id)))
  const byTask = taskFilter === 'all' ? related : taskFilter === 'unlinked'
    ? related.filter(message => !message.taskIds?.length)
    : related.filter(message => message.taskIds?.includes(taskFilter))
  const filtered = selectedRoute ? byTask.filter(message => JSON.stringify([...new Set([message.senderName, message.targetName])].sort()) === selectedRoute.id) : byTask
  const selectedTask = view.tasks.find(task => task.id === taskFilter)
  const taskOptions = view.tasks.filter(task => task.status !== 'deleted' && related.some(message => message.taskIds?.includes(task.id)))
  const readingFor = (id: string) => brief?.messages.find(row => row.id === id)
  const pending = filtered.filter(message => !brief?.sourceMessages.includes(message.id)).length
  const unavailable = filtered.filter(message => brief?.sourceMessages.includes(message.id) && !readingFor(message.id)?.dialogue).length
  const visibleMessages = filtered
  return <div className={`${css.messageBoard} ${shell.communications}`} data-task-communications data-embedded={embedded || undefined}>
    <header className={`${shell.drawerToolbar} ${shell.communicationHeader}`}>
      <strong>{t(embedded ? 'messages.taskThread' : 'messages.dialogueTitle')}{embedded ? ` ${filtered.length}` : ''}</strong>
      {!embedded && <Menu className={shell.palette} listClassName={`${shell.palette} ${shell.materialMenu} ${shell.routeMenu}`} open={tasksOpen} portal selectedId={taskFilter}
        items={[{ id: 'all', label: t('messages.allTasks') }, { id: 'unlinked', label: t('messages.unlinked') }, ...taskOptions.map(task => ({ id: task.id, label: task.subject }))]}
        onClose={() => setTasksOpen(false)} onSelect={id => { setTaskFilter(id); setTasksOpen(false) }}
        anchor={<Button variant="outline" size="sm" className={`${shell.routeChoice} ${shell.materialButton}`} aria-label={t('messages.filterTask')} aria-expanded={tasksOpen} aria-haspopup="menu" onClick={() => setTasksOpen(value => !value)}>{taskFilter === 'unlinked' ? t('messages.unlinked') : selectedTask?.subject ?? t('messages.allTasks')}</Button>} />}
      {!embedded &&
      <Menu className={shell.palette} listClassName={`${shell.palette} ${shell.materialMenu} ${shell.routeMenu}`} open={routesOpen} portal selectedId={selectedRoute?.id ?? 'all'}
        items={[{ id: 'all', label: t('messages.allRoutes') }, ...routes.map(item => ({ id: item.id,
          label: <span className={shell.routeOption}><span>{item.names.join(' ↔ ')}</span><small>{item.count}</small></span> }))]}
        onClose={() => setRoutesOpen(false)} onSelect={id => { setRoute(id === 'all' ? undefined : id); setRoutesOpen(false) }}
        anchor={<Button variant="outline" size="sm" className={`${shell.routeChoice} ${shell.materialButton}`} aria-label={t('messages.filterRoutes')}
          aria-haspopup="menu" aria-expanded={routesOpen} onClick={() => setRoutesOpen(current => !current)}>
          <span>{selectedRoute ? selectedRoute.names.join(' ↔ ') : t('messages.allRoutes')}</span>
          <small>{filtered.length}</small><span aria-hidden="true">▾</span>
        </Button>} />}
      {stamp}
      {filtered.length > 0 && <Button variant="ghost" size="sm" className={css.messageToggle} aria-pressed={internal} onClick={() => { setInternal(value => !value); setExpandedMessages(new Set()) }}>
        {internal ? t('messages.backToDialogue') : t('messages.internalRecords', { count: filtered.length })}
      </Button>}
      {view.messagesTruncated && <Tooltip label={t('messages.window')} portal><span className={shell.iconButton} tabIndex={0} aria-label={t('messages.window')}><IconInfoOutlineMedium size={15} /></span></Tooltip>}
      {onClose && <button type="button" className={shell.iconButton} aria-label={t('close')} onClick={onClose}><IconCloseOutlineMedium size={16} /></button>}
    </header>
    {briefError && <p className={shell.briefNotice} role="status">{briefError}</p>}
    {view.messageWarnings?.map(warning => <p key={warning} className={shell.diagnostic} role="status">{warning}</p>)}
    {filtered.length === 0 && <div className={css.empty}>{t(embedded ? 'messages.noTaskThread' : 'messages.empty')}</div>}
    {!internal && !embedded && pending > 0 && <p className={css.dialogueStatus} role="status">{t('messages.pendingDialogue', { count: pending })}</p>}
    {!internal && !embedded && unavailable > 0 && <p className={css.dialogueStatus}>{t('messages.unavailableDialogue', { count: unavailable })}</p>}
                <div className={css.messageList} aria-label={t('messages.latestFirst')}>
                  {[...visibleMessages].reverse().map((message) => {
                    const sender = view.members.find(member => member.name === message.senderName)
                    const target = view.members.find(member => member.name === message.targetName)
                    const senderRole = sender === undefined ? 'developer' : symbolRoles.get(sender.name) ?? agentSymbolRole(sender)
                    const targetRole = target === undefined ? 'developer' : symbolRoles.get(target.name) ?? agentSymbolRole(target)
                    const lead = view.members.find(member => member.role === 'lead')
                    const direction = message.senderName === lead?.name
                      ? 'outbound'
                      : message.targetName === lead?.name ? 'inbound' : 'peer'
                    const side = message.senderName === lead?.name ? 'right' : 'left'
                    if (!Array.isArray(message.content)) return <article key={message.id} data-message-row={message.id} data-status={message.status} className={shell.diagnostic} role="alert">{t('messages.renderFailed')}</article>
                    const source = textContent(message.content)
                    const body = source || t('messages.nonText')
                    const reading = readingFor(message.id)
                    // 默认气泡只显示整理后的对话；内部通信仅在用户主动打开二级入口时读取。
                    const preview = internal ? extractMarkdownPlainText(body).replace(/\s+/gu, ' ').trim() : reading?.dialogue ?? t('messages.pendingEntry')
                    const expandable = source.length > 0
                    const expanded = expandedMessages.has(message.id)
                    return (
                      <article
                        key={message.id}
                        className={`${css.messageRow} ${css.messageChatRow}`}
                        data-message-row={message.id}
                        data-direction={direction}
                        data-side={side}
                        data-status={message.status}
                        data-sender-symbol={senderRole}
                      >
                        <div className={css.messageAvatar} aria-hidden="true">
                          {sender !== undefined && <AgentSymbol role={senderRole} tone={symbolTones.get(sender.name)} className={css.messagePiece} />}
                        </div>
                        <div className={css.messageChatItem}>
                          <header className={css.messageChatHeading}>
                            <button type="button" className={css.messageActor} disabled={!sender} onClick={() => { if (sender) onMember(sender) }}><strong>{message.senderName}</strong></button>
                            <IconChevronRightOutlineMedium className={css.messageRouteArrow} size={14} aria-hidden="true" />
                            <button type="button" className={css.messageRecipient} disabled={!target} onClick={() => { if (target) onMember(target) }}>
                              {target !== undefined && <AgentSymbol role={targetRole} tone={symbolTones.get(target.name)} className={css.messageRecipientPiece} />}
                              <strong>{message.targetName}</strong>
                            </button>
                          </header>
                          <div id={`message-body:${bodyPrefix}:${message.id}`} className={css.messageBubble} data-expanded={expanded || undefined} data-reading-kind={internal || expanded ? 'original' : 'dialogue'}>
                            {expanded
                              ? <div className={css.messageMarkdown}><MarkdownText text={body} labels={messageMarkdownLabels} /></div>
                              : <p className={css.messagePreview}>{preview}</p>}
                            {expandable && <IconChevronRightOutlineMedium className={css.messageBubbleArrow} size={14} aria-hidden="true" />}
                          </div>
                          <div className={css.messageChatMeta} data-message-tasks>
                            {message.taskIds?.map(id => {
                              const task = view.tasks.find(task => task.id === id)
                              const goal = view.goals?.instructions.find(goal => goal.tasks.some(task => task.id === id && task.confidence !== 'window'))
                              return task && <button key={id} type="button" className={css.messageToggle} onClick={() => { if (goal && onGoal) onGoal(goal.id); else onTask?.(id) }} title={goal?.text ?? task.subject}>{task.subject}</button>
                            })}
                            {!message.taskIds?.length && <span>{t('messages.unlinked')}</span>}
                            {internal || expanded ? <span>{t('messages.internalTitle')}</span> : <span>{t('messages.dialogueSource')}</span>}
                            <MessageTime sentAt={message.sentAt} compact t={t} />
                            {internal && <span className={['delivered', 'recorded'].includes(message.status) ? css.delivered : css.queued}>{t(`messageStatus.${message.status}`)}</span>}
                            {expandable && <button type="button" aria-expanded={expanded} aria-controls={`message-body:${bodyPrefix}:${message.id}`} className={css.messageToggle}
                              aria-label={t(expanded ? 'messages.collapseLabel' : 'messages.expandLabel', { sender: message.senderName, target: message.targetName })}
                              onClick={() => setExpandedMessages(current => {
                                const next = new Set(current)
                                if (expanded) next.delete(message.id)
                                else next.add(message.id)
                                return next
                              })}>{t(expanded ? 'messages.collapse' : 'messages.internalRecord')}</button>}
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
  </div>
}

class CommunicationBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error) { console.error('[Gary Agent Teams] 通信面板渲染失败', error) }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}
export function CommunicationBoard(props: ComponentProps<typeof MessageBoard>) {
  return <CommunicationBoundary fallback={<><header className={shell.drawerToolbar}><strong>{props.t('view.messages')}</strong><button type="button" className={shell.iconButton} aria-label={props.t('close')} onClick={props.onClose}><IconCloseOutlineMedium size={16} /></button></header><p className={shell.diagnostic} role="alert">{props.t('messages.renderFailed')}</p></>}><MessageBoard {...props} /></CommunicationBoundary>
}
