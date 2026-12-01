import type { TeamMemberView, TeamTaskView, TeamView } from './types'
import { writeConflictPairs } from '../scope-conflict.mjs'

/** 任务不能立即开始/并行的真实原因；优先级 blocked > scopeConflict > memberRunning > available。 */
export type SerialReason = 'blocked' | 'scopeConflict' | 'memberRunning' | 'available'

export interface ParallelConflict { left: string; right: string }

export interface ParallelPlan {
  /** 写域互相冲突的任务连成一组，组内只能串行；组与组之间可并行。 */
  groups: string[][]
  conflicts: ParallelConflict[]
  /** 可直接开始（官方 ready，且未被前置阻塞）的任务。 */
  ready: string[]
  reasons: Record<string, SerialReason>
  /** 每个任务直接冲突的其他任务 id，用于卡片提示与无写域保守说明。 */
  conflictsByTask: Record<string, string[]>
}

export function taskReady(task: TeamTaskView, view: TeamView): boolean {
  if (task.status !== 'pending') return false
  return task.blockedBy.every(id => view.tasks.find(candidate => candidate.id === id)?.status === 'completed')
}

export function taskBlocked(task: TeamTaskView, view: TeamView): boolean {
  return task.status === 'pending' && !taskReady(task, view)
}

/**
 * 并行/冲突分组。写域重叠规则与官方一致（相等或前缀包含）；
 * 无写域视为无法证明互不重叠，按冲突保守处理。只做 advisory 提示，不改变官方依赖或队列。
 */
export function parallelPlan(view: TeamView, running: (owner: string) => boolean): ParallelPlan {
  const open = view.tasks.filter(task => task.status === 'pending' || task.status === 'in_progress')
  const pairs = writeConflictPairs(open) as Array<{ left: string; right: string }>
  const conflictsByTask: Record<string, string[]> = {}
  for (const pair of pairs) {
    const left = conflictsByTask[pair.left] ?? []
    left.push(pair.right)
    conflictsByTask[pair.left] = left
    const right = conflictsByTask[pair.right] ?? []
    right.push(pair.left)
    conflictsByTask[pair.right] = right
  }
  // 并查集把冲突任务连成串行组；无冲突任务各自成组，组间可并行。
  const parent = new Map(open.map(task => [String(task.id), String(task.id)]))
  const find = (id: string): string => {
    let current = id
    while (parent.get(current) !== current) current = parent.get(current)!
    while (parent.get(id) !== current) { const next = parent.get(id)!; parent.set(id, current); id = next }
    return current
  }
  for (const pair of pairs) {
    const left = find(pair.left), right = find(pair.right)
    if (left !== right) parent.set(left, right)
  }
  const grouped = new Map<string, string[]>()
  for (const task of open) {
    const root = find(task.id)
    grouped.set(root, [...(grouped.get(root) ?? []), task.id])
  }
  const ready = open.filter(task => taskReady(task, view)).map(task => task.id)
  const reasons: Record<string, SerialReason> = {}
  for (const task of open) {
    if (taskBlocked(task, view)) reasons[task.id] = 'blocked'
    else if ((conflictsByTask[task.id] ?? []).length > 0) reasons[task.id] = 'scopeConflict'
    else if (task.ownerName !== undefined && task.ownerName !== '' && running(task.ownerName)) reasons[task.id] = 'memberRunning'
    else reasons[task.id] = 'available'
  }
  return { groups: [...grouped.values()], conflicts: pairs, ready, reasons, conflictsByTask }
}

/** 批量指派的目标：只允许仍 ready、未被前置阻塞的任务。 */
export function batchable(plan: ParallelPlan, selected: ReadonlySet<string>): string[] {
  return plan.ready.filter(id => selected.has(id))
}

export function memberRunningOf(members: readonly TeamMemberView[], owner: string): boolean {
  return members.some(member => member.name === owner && member.status === 'running')
}
