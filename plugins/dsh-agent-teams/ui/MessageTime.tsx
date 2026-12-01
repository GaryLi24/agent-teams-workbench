import type { TeamActionProps } from './TeamAction.tsx'
import css from './TeamAction.module.css'

/** 旧 Host 尚未刷新或时间无效时如实标记缺失，不能让日期格式化卸载工作台。 */
export function MessageTime({ sentAt, compact = false, t }: {
  sentAt: number | undefined
  compact?: boolean
  t: TeamActionProps['t']
}) {
  const date = new Date(typeof sentAt === 'number' ? sentAt : NaN)
  if (!Number.isFinite(date.getTime())) return <span className={css.messageTime}>{t('messages.timeUnavailable')}</span>
  return <time className={css.messageTime} dateTime={date.toISOString()} title={date.toLocaleString()}>
    {compact ? date.toLocaleString(undefined, { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) : date.toLocaleString()}
  </time>
}
