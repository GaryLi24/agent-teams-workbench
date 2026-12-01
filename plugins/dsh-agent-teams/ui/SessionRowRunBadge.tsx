import { useEffect, useState } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { rootSessionId } from '../client-actions.mjs'
import { NS } from './locales'
import { runningMemberCount, type SessionListSnapshot } from './session-row-status'
import css from './SessionRowRunBadge.module.css'

/**
 * 官方侧栏会话行的附加 loading：只在团队有成员执行时出现，全员空闲立即移除。
 * 只读官方快照，不改 sessionStatus、不保留/绑定 Session、不拦截指针与键盘。
 */
export function SessionRowRunBadge(props: PropsRuntime<'sidebar.session.row.trailing'> & PropsLocale<typeof NS> & { ctx: Context }) {
  const { ctx, sessionId, t } = props
  const [count, setCount] = useState(0)
  useEffect(() => {
    setCount(0)
    const list = ctx.sessions.list
    if (list?.getSnapshot === undefined || list.subscribe === undefined) return
    let rootId: string
    try { rootId = rootSessionId(ctx.sessions, sessionId) }
    catch { return }
    // 只在根会话行显示；子成员会话行不重复叠加同一个团队的指示。
    if (rootId !== sessionId) return
    const read = () => {
      const snapshot = list.getSnapshot() as SessionListSnapshot
      // 根自身执行时官方行已有 loading；只补主控空闲、子成员仍运行的缺口。
      setCount(snapshot.byId?.[rootId]?.running === true ? 0 : runningMemberCount(snapshot, rootId))
    }
    read()
    return list.subscribe(read)
  }, [ctx, sessionId])
  if (count === 0) return null
  return <span className={css.badge} role="img" aria-label={t('row.teamRunning', { count })} data-team-run-loading data-team-run-count={count}>
    <span className={css.spinner} aria-hidden="true" />
  </span>
}
