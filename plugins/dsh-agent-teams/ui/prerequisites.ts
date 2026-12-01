import type { TeamTaskView, TeamView } from './types'
import type { TeamKey } from './locales.ts'

/** 前置任务在界面上的真实状态；已删除与解析不到分开表达，不编造标题。 */
export type PrerequisiteStatus = 'in_progress' | 'pending' | 'completed' | 'deleted' | 'unknown'

export interface Prerequisite {
  id: string
  status: PrerequisiteStatus
  /** 只有真实解析到任务卡时才有标题；不可见时保持 undefined。 */
  subject?: string
  ownerName?: string
  /** deleted/unknown 无法打开现有详情。 */
  openable: boolean
}

export function prerequisites(task: { readonly blockedBy: readonly string[] }, view: TeamView): Prerequisite[] {
  return task.blockedBy.map(id => {
    const found = view.tasks.find(candidate => candidate.id === id)
    if (found === undefined) return { id, status: 'unknown', openable: false }
    if (found.status === 'deleted') return { id, subject: found.subject, status: 'deleted', ownerName: found.ownerName, openable: false }
    return { id, subject: found.subject, status: found.status, ownerName: found.ownerName, openable: true }
  })
}

/** 卡片与详情只列未完成的前置；已完成的依赖不再占等待说明。 */
export function openPrerequisites(task: TeamTaskView, view: TeamView): Prerequisite[] {
  return prerequisites(task, view).filter(prerequisite => prerequisite.status !== 'completed')
}

/**
 * 是否真的在等待前置：已删除或解析不到的 ID 也算阻塞（永远不会变成 completed），
 * 不能因为查不到任务卡就把等待原因隐藏掉。
 */
export function waitsForPrerequisites(task: TeamTaskView, view: TeamView): boolean {
  return prerequisites(task, view).some(prerequisite => prerequisite.status !== 'completed')
}

export function prerequisiteStateKey(status: PrerequisiteStatus): TeamKey {
  if (status === 'deleted') return 'plan.prereqDeleted'
  if (status === 'unknown') return 'plan.prereqUnknown'
  return `status.${status}`
}
