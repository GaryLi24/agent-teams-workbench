import type { SessionStatusSnapshot } from '@deepseek-ai/dsh-client-ui-session-status/client'
import type { TeamGoalsView, TeamMemberView, TeamTaskView, TeamView } from './types'
import { waitsForPrerequisites } from './prerequisites'
import type { TeamKey } from './locales.ts'

/** 任务卡的真实分配原因；completed 只为让卡片继续显示完成态。 */
export type AssignmentState = 'waitingPrereq' | 'executing' | 'queued' | 'assigned' | 'unassigned' | 'completed'

/** 成员是否真实运行：优先客户端官方 live 状态，其次 Host 成员状态。 */
export function memberRunning(member: TeamMemberView | undefined, sessionStatus?: SessionStatusSnapshot): boolean {
  if (member === undefined) return false
  return sessionStatus?.get(member.id)?.running ?? member.status === 'running'
}

/**
 * 四类真实原因 + 一个如实补充：
 * - waitingPrereq：前置任务未完成（不是「未分配」）；
 * - executing：任务卡已是 in_progress（不保证当前正在执行）；
 * - 不从成员运行态推导 queued；投递确认和队列事实须另外核对。
 * - assigned：已转交、成员当前空闲（等它开始，不谎称并行或排队）；
 * - unassigned：没有负责人，才叫未分配。
 */
export function assignmentState(task: TeamTaskView, view: TeamView): AssignmentState {
  if (task.status === 'completed') return 'completed'
  // 已经在执行的卡优先显示真实执行态；前置未完成仍由卡片的前置清单与分配预检表达，不隐藏阻塞。
  if (task.status === 'in_progress') return 'executing'
  if (waitsForPrerequisites(task, view)) return 'waitingPrereq'
  // 负责人运行只说明它在处理某轮工作，不能证明这张任务已经入队。
  if (task.ownerName) return 'assigned'
  return 'unassigned'
}

export function assignmentKey(state: AssignmentState): TeamKey {
  switch (state) {
    case 'waitingPrereq': return 'plan.waitingPrereq'
    case 'executing': return 'plan.executing'
    case 'queued': return 'plan.queued'
    case 'assigned': return 'plan.assigned'
    case 'unassigned': return 'plan.unassigned'
    default: return 'status.completed'
  }
}

/** 排队位次只数「本面板已提交、任务卡 revision 仍未变化」的转交，其它来源无法核对。 */
export function queuedCount(submitted: ReadonlyMap<string, { revision: number; owner: string }>, view: TeamView, owner: string): number {
  let count = 0
  for (const [id, request] of submitted) {
    if (request.owner !== owner) continue
    const task = view.tasks.find(candidate => candidate.id === id)
    if (task !== undefined && task.revision === request.revision && task.status !== 'completed') count += 1
  }
  return count
}

/** 给运行中成员分配时的提示；没有可核对的数量就只说「将排队」。 */
export function queueHint(running: boolean, queued: number): { key: TeamKey; count?: number } | undefined {
  if (!running) return undefined
  return queued > 0 ? { key: 'plan.queueAhead', count: queued } : { key: 'plan.queueBehind' }
}

/** 分配菜单里的成员参考：最近任务标题优先，其次创建说明；只帮助判断，不阻止分配。 */
export function memberHint(member: TeamMemberView, goals?: TeamGoalsView): string | undefined {
  const owned = [...(goals?.instructions.flatMap(goal => goal.tasks) ?? []), ...(goals?.unattributed ?? [])]
    .filter(task => task.ownerId === member.id)
  const latest = owned.reduce<(typeof owned)[number] | undefined>((best, task) => {
    if (best === undefined) return task
    const active = task.status === 'in_progress', bestActive = best.status === 'in_progress'
    if (active !== bestActive) return active ? task : best
    return task.updatedAt > best.updatedAt ? task : best
  }, undefined)
  const text = latest?.subject ?? member.description
  if (!text) return undefined
  return text.length > 14 ? `${text.slice(0, 14)}…` : text
}
