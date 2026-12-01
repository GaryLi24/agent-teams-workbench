import { teamSessionIds } from '../view.mjs'
/** 会话列表行的团队运行判定：只读官方 client 快照里的子 Agent 目录与运行标记。 */
export interface SessionListSnapshot {
  readonly byId?: Record<string, { readonly running?: boolean } | undefined>
  readonly projectionsBySession?: Record<string, { readonly values?: { readonly subagentCatalog?: readonly { readonly id: string; readonly mode?: string }[] } } | undefined>
}

/**
 * 团队里正在执行的成员数（不含根主控，根自身由官方行状态显示）。
 * 只认官方 running 标记；失败/完成/外部成员都不算，避免把停止误显示为 loading。
 */
export function runningMemberCount(snapshot: SessionListSnapshot | undefined, rootId: string): number {
  return teamSessionIds(snapshot, rootId).filter(id => id !== rootId && snapshot?.byId?.[id]?.running === true).length
}
