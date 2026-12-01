/** 写域重叠与官方 task-view 一致：规范化路径相等，或一个前缀包含另一个（按路径段）。 */
export function scopesOverlap(left, right) {
  const a = String(left ?? '').trim().replace(/\/+$/u, '')
  const b = String(right ?? '').trim().replace(/\/+$/u, '')
  if (!a || !b) return false
  return a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`)
}

/** 无写域不能证明互不重叠，按冲突保守处理；空数组也与任何任务冲突。 */
export function tasksConflict(left, right) {
  const a = Array.isArray(left?.writeScopes) ? left.writeScopes : []
  const b = Array.isArray(right?.writeScopes) ? right.writeScopes : []
  if (a.length === 0 || b.length === 0) return true
  return a.some(scope => b.some(other => scopesOverlap(scope, other)))
}

export function isOpenTask(task) {
  return task?.status === 'pending' || task?.status === 'in_progress'
}

/** 未完成任务的写域冲突对；只用于 advisory 提示，不是锁。 */
export function writeConflictPairs(tasks) {
  const open = tasks.filter(isOpenTask)
  const pairs = []
  for (let left = 0; left < open.length; left++) {
    for (let right = left + 1; right < open.length; right++) {
      if (tasksConflict(open[left], open[right])) pairs.push({ left: open[left].id, right: open[right].id })
    }
  }
  return pairs
}

/** 供 Lead 动态快照使用的紧凑摘要：不新增读取、不调用工具。 */
export function dispatchSummary(tasks, members) {
  const running = members.filter(member => member.status === 'running').length
  return {
    ready: tasks.filter(task => task.ready === true && task.status === 'pending').length,
    scope_conflicts: writeConflictPairs(tasks).length,
    running_members: running,
    idle_members: members.filter(member => member.role !== 'lead' && member.status === 'inactive' && member.subagentMode === 'continuable').length,
    available_members: members.filter(member => member.role !== 'lead' && member.status === 'inactive' && member.subagentMode === 'continuable').slice(0, 8).map(member => member.name),
    ready_tasks: tasks.filter(task => task.ready === true && task.status === 'pending').slice(0, 8).map(task => ({ task_id: task.id,
      conflicts_with: tasks.filter(other => other.id !== task.id && other.status === 'in_progress' && tasksConflict(task, other)).slice(0, 6).map(other => other.id),
    })),
  }
}
