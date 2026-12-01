import { isAbsolute, normalize, sep } from 'node:path'

/** 编排记录只约束插件的承接流程，不拦截原生工具或锁定源码。 */
export function normalizeCoordination(value) {
  if (!value || !Array.isArray(value.dependencies) || !Array.isArray(value.resources)) throw new Error('编排须明确提供 dependencies 和 resources，空数组表示已明确没有该类依赖')
  if (value.dependencies.length > 30 || value.resources.length > 30) throw new Error('单项工作最多登记 30 个前置条件和 30 个资源范围')
  const dependencies = value.dependencies.map(dependency => {
    if (!dependency.taskId?.trim() || !Number.isInteger(dependency.requirementsRevision) || dependency.requirementsRevision < 1 || !['completed', 'accepted'].includes(dependency.condition)) throw new Error('前置条件须指定任务 ID、要求版本及 completed/accepted 条件')
    return { taskId: dependency.taskId, requirementsRevision: dependency.requirementsRevision, condition: dependency.condition }
  })
  if (new Set(dependencies.map(item => item.taskId)).size !== dependencies.length) throw new Error('不能重复登记同一前置任务')
  const resources = value.resources.map(resource => {
    if (!['path', 'shared'].includes(resource.kind) || !['read', 'write'].includes(resource.access) || !resource.name?.trim()) throw new Error('资源须明确类型、名称和 read/write 访问方式')
    const name = resource.name.trim()
    if (name.length > 3000) throw new Error('资源名称过长')
    if (resource.kind === 'path' && (!isAbsolute(name) || /[*?\[\]{}]/u.test(name))) throw new Error('路径范围须为无通配符的绝对路径；目录包含其下所有文件')
    const path = resource.kind === 'path' ? normalize(name) : name
    return { kind: resource.kind, name: path.length > 1 && path.endsWith(sep) ? path.slice(0, -1) : path, access: resource.access }
  })
  return { dependencies, resources }
}

export function validateDependencies(tasks, candidate) {
  const all = new Map(tasks.map(task => [task.id, task]))
  all.set(candidate.id, candidate)
  // 只校验本次修改的依赖版本；其他工作的过期引用保留为待重新编排事实。
  for (const dependency of candidate.coordination?.dependencies ?? []) {
    const source = all.get(dependency.taskId)
    if (!source || dependency.requirementsRevision !== (source.requirementsRevision ?? 1)) throw new Error(`前置任务不存在或要求版本已变化：${dependency.taskId}`)
  }
  const detectCycle = (id, visiting = new Set(), visited = new Set()) => {
    if (visiting.has(id)) throw new Error('任务依赖存在循环，不能保存')
    if (visited.has(id)) return
    visiting.add(id)
    for (const dependency of all.get(id)?.coordination?.dependencies ?? []) {
      if (!all.has(dependency.taskId)) throw new Error(`前置任务不存在：${dependency.taskId}`)
      detectCycle(dependency.taskId, visiting, visited)
    }
    visiting.delete(id); visited.add(id)
  }
  detectCycle(candidate.id)
}

export function resourcesOverlap(left, right) {
  if (left.kind !== right.kind || left.access === 'read' && right.access === 'read') return false
  if (left.kind === 'shared') return left.name === right.name
  const a = left.name, b = right.name
  return a === b || a.startsWith(b.endsWith(sep) ? b : b + sep) || b.startsWith(a.endsWith(sep) ? a : a + sep)
}

/** 仅依据显式数据计算；不从任务正文、昵称或成员当前状态猜依赖。 */
export function taskReadiness(tasks, taskId) {
  const all = new Map(tasks.map(task => [task.id, task]))
  const task = all.get(taskId)
  if (!task) throw new Error('工作不存在')
  const blockers = [], visited = new Set()
  if (task.reviewRequired) blockers.push({ kind: 'review_required', taskId: task.reviewRequired.taskId })
  if (task.blockers?.trim()) blockers.push({ kind: 'work_blocked', taskId: task.id })
  const inspect = (current, trail = new Set()) => {
    if (trail.has(current.id)) { blockers.push({ kind: 'dependency_cycle', taskId: current.id }); return }
    if (visited.has(current.id)) return
    visited.add(current.id)
    const nextTrail = new Set([...trail, current.id])
    for (const dependency of current.coordination?.dependencies ?? []) {
      const source = all.get(dependency.taskId)
      if (!source) { blockers.push({ kind: 'dependency_missing', taskId: dependency.taskId }); continue }
      if ((source.requirementsRevision ?? 1) !== dependency.requirementsRevision) blockers.push({ kind: 'dependency_changed', taskId: source.id, expected: dependency.requirementsRevision, actual: source.requirementsRevision ?? 1 })
      if (source.status !== 'completed' || source.executionClaim || source.reviewRequired || source.blockers?.trim() || dependency.condition === 'accepted' && source.acceptanceStatus !== 'passed') blockers.push({ kind: 'dependency_pending', taskId: source.id, condition: dependency.condition })
      inspect(source, nextTrail)
    }
  }
  inspect(task)
  const resources = task.coordination?.resources ?? []
  const unknownScopes = []
  for (const other of tasks) {
    if (other.id === task.id) continue
    const occupied = other.executionClaim?.resources ?? (other.status === 'in_progress' ? other.coordination?.resources : undefined)
    if (!occupied) { if (other.status === 'in_progress') unknownScopes.push(other.id); continue }
    for (const resource of resources) for (const existing of occupied) if (resourcesOverlap(resource, existing)) blockers.push({ kind: 'resource_conflict', taskId: other.id, ownerId: other.executionClaim?.ownerId ?? other.ownerId, resource: resource.name, occupied: existing.name })
  }
  const claim = task.executionClaim
  if (claim && (claim.ownerId !== task.ownerId || claim.requirementsRevision !== (task.requirementsRevision ?? 1))) blockers.push({ kind: 'requirements_changed', taskId: task.id, expected: claim.requirementsRevision, actual: task.requirementsRevision ?? 1 })
  // 旧工作未登记范围时，不能证明写入安全；只读工作仍可继续。
  if (resources.some(resource => resource.access === 'write')) for (const id of unknownScopes) blockers.push({ kind: 'scope_unknown', taskId: id })
  return { managed: !!task.coordination, ready: blockers.length === 0, blockers, unknownScopes, requirementsRevision: task.requirementsRevision ?? 1, claimed: !!claim, claimCurrent: !!claim && claim.ownerId === task.ownerId && claim.requirementsRevision === (task.requirementsRevision ?? 1), resultCurrent: !task.reviewRequired && !blockers.some(blocker => ['dependency_changed', 'dependency_pending', 'dependency_missing', 'dependency_cycle', 'requirements_changed'].includes(blocker.kind)) }
}

/** 要求或产物变更使下游验收失效；仅撤回验收时，直接下游按依赖条件筛选。 */
export function invalidateDependents(tasks, changed, at, condition) {
  const affected = new Set([changed.id])
  for (let round = 0; round < tasks.length; round++) {
    let added = false
    for (const task of tasks) if (!affected.has(task.id) && task.coordination?.dependencies.some(dependency => affected.has(dependency.taskId) && (dependency.taskId !== changed.id || !condition || dependency.condition === condition))) { affected.add(task.id); added = true }
    if (!added) break
  }
  return tasks.map(task => {
    if (task.id === changed.id || !affected.has(task.id)) return task
    const next = { ...task, revision: task.revision + 1, reviewRequired: { taskId: changed.id, requirementsRevision: changed.requirementsRevision, at }, acceptanceStatus: 'pending', acceptanceConclusion: '', acceptanceEvidence: '', updatedAt: at, updatedBy: changed.updatedBy }
    delete next.acceptanceAt; delete next.acceptanceBy; delete next.acceptanceRevision
    return next
  })
}
