import { Component, useMemo, useState, type ReactNode } from 'react'
import { DisclosureRow, IconChecklistOutlineMedium, MarkdownText } from '@deepseek-ai/dsh-client-ui-primitives'
import { AgentSymbol, agentSymbolRole, type AgentSymbolRole } from './AgentSymbol.tsx'
import type { TeamActionProps } from './TeamAction.tsx'
import type { TeamMessageView, TeamView } from './types.ts'
import css from './TeamAction.module.css'
import shell from './WorkbenchShell.module.css'
import { MessageTime } from './MessageTime.tsx'

type MessageInspectorProps = {
  message: TeamMessageView
  reading?: string
  members: TeamView['members']
  symbolRoles: ReadonlyMap<string, AgentSymbolRole>
  symbolTones: ReadonlyMap<string, number>
  t: TeamActionProps['t']
}

/** 详情中的渲染错误就地呈现，保留画布、布局租约及外层关闭操作。 */
class MessageDetailBoundary extends Component<{ children: ReactNode; t: TeamActionProps['t'] }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  componentDidCatch(error: Error) { console.error('[Gary Agent Teams] 通信详情渲染失败', error) }
  render() {
    return this.state.error
      ? <div className={css.inspectorContent} role="alert"><strong>{this.props.t('messages.renderFailed')}</strong><p>{this.state.error.message}</p></div>
      : this.props.children
  }
}

export function MessageInspector(props: MessageInspectorProps) {
  return <MessageDetailBoundary t={props.t}><MessageDocument {...props} /></MessageDetailBoundary>
}

function MessageDocument({ message, reading, members, symbolRoles, symbolTones, t }: MessageInspectorProps) {
  const [showInfo, setShowInfo] = useState(false)
  const labels = useMemo(() => ({ code: { copyLabel: t('markdown.copy'), copiedLabel: t('markdown.copied') }, footnotes: t('markdown.footnotes') }), [t])
  const body = message.content.flatMap(block => block.type === 'text' ? [block.text] : []).join('\n').trim()
  return <article className={`${css.inspectorContent} ${css.messageInspector}`}>
    <header className={css.messageInspectorHeader}>
      <h3>{t('inspector.message')}</h3>
      <MessageTime sentAt={message.sentAt} t={t} />
      <span className={['delivered', 'recorded'].includes(message.status) ? css.delivered : css.queued}>{t(`messageStatus.${message.status}`)}</span>
    </header>
    <div className={css.messageParticipants}>
      {([['messages.sender', message.senderName], ['messages.recipient', message.targetName]] as const).map(([label, name], index) => {
        const member = members.find(member => member.name === name)
        // 复用团队已固定的视觉身份；成员不在当前投影时仅显示通用造型，不猜测职责。
        const role = symbolRoles.get(name) ?? (member ? agentSymbolRole(member) : 'team')
        return <div key={label} className={css.messageParticipant}>
          {index === 1 && <span className={css.messageDirection} aria-hidden="true">→</span>}
          <AgentSymbol role={role} tone={symbolTones.get(name)} className={css.messageParticipantPiece} />
          <div><span>{t(label)}</span><strong>{name}</strong></div>
        </div>
      })}
    </div>
    <section className={shell.readingOverview} data-user-reading><h4>{t('brief.message')}</h4><p>{reading ?? t('brief.notRead')}</p></section>
    <details className={shell.rawRecord}><summary>{t('brief.raw')}</summary>
    <section className={css.messageDocument} aria-label={t('messages.body')}>
      <h4 className={css.messageSectionLabel}>{t('messages.body')}</h4>
      <MarkdownText text={body || t('messages.nonText')} labels={labels} />
    </section></details>
    <DisclosureRow title={t('messages.info')} icon={<IconChecklistOutlineMedium size={14} />}
      open={showInfo} expandable expandOnRowClick onToggle={() => setShowInfo(value => !value)} className={css.messageInfo}>
      <dl className={css.details}><dt>{t('id')}</dt><dd>{message.id}</dd></dl>
    </DisclosureRow>
  </article>
}
