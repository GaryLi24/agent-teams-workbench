import { mkdir, readFile, rename, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { dataDirectory } from './store.mjs'
import { key } from './events.mjs'
import { normalizeCoordination, validateDependencies, taskReadiness, invalidateDependents } from './orchestration.mjs'

/** 插件自己的工作记录，原子保存并核对 revision；不改 Codex 原生任务或日志。 */
export class WorkStore {
  constructor(directory = dataDirectory()) { this.directory = join(directory, 'work') }
  path(sessionId) { return join(this.directory, `${key(sessionId)}.json`) }
  async read(sessionId) {
    try {
      const value = JSON.parse(await readFile(this.path(sessionId), 'utf8'))
      if (value.sessionId !== sessionId || !Array.isArray(value.tasks)) throw new Error('工作记录身份或格式不一致')
      return value.tasks
    } catch (error) { if (error.code === 'ENOENT') return []; throw error }
  }
  async mutate(sessionId, change) {
    await mkdir(this.directory, { recursive: true, mode: 0o700 })
    const path = this.path(sessionId), lock = `${path}.lock`
    try { await mkdir(lock, { mode: 0o700 }) }
    catch (error) { if (error.code === 'EEXIST') throw new Error('工作记录正在写入或上次写入异常退出；请稍后重试，持续存在时检查专用 work 目录中的锁，不自动覆盖'); throw error }
    const temporary = `${path}.${randomUUID()}.tmp`
    try {
      const { tasks, task } = await change(await this.read(sessionId))
      await writeFile(temporary, JSON.stringify({ version: 1, sessionId, tasks }), { mode: 0o600 })
      await rename(temporary, path)
      return task
    } finally { await rm(temporary, { force: true }); await rm(lock, { recursive: true, force: true }) }
  }
  async update(sessionId, input, actorId, snapshot) {
    return this.mutate(sessionId, tasks => this.updated(sessionId, input, actorId, snapshot, tasks))
  }
  updated(sessionId, input, actorId, snapshot, tasks) {
    const old = tasks.find(t => t.id === input.id)
    if ((old?.revision ?? 0) !== input.expectedRevision) throw new Error(`工作记录版本冲突，当前 revision 为 ${old?.revision ?? 0}；先重新读取再更新`)
    if (actorId !== sessionId && (input.ownerId !== actorId || (old && old.ownerId !== actorId))) throw new Error('成员只能维护自己已承接的工作；跨成员分配由主控处理')
    if (!old && tasks.length >= 200) throw new Error('本团队已达到 200 条工作记录上限；保留原记录，本次未写入')
    if (input.status === 'completed' && (!input.evidence.trim() || input.blockers.trim())) throw new Error('完成记录必须有真实证据且没有未解决阻断；工具不会代替验收')
    const { expectedRevision, claimToken, ...fields } = input
    if (fields.coordination !== undefined) {
      fields.coordination = normalizeCoordination(fields.coordination)
      if (actorId !== sessionId && JSON.stringify(fields.coordination) !== JSON.stringify(old?.coordination)) throw new Error('依赖和资源范围由主控编排，成员不能自行解除约束')
    }
    if (old?.executionClaim) {
      if (input.ownerId !== old.ownerId) throw new Error('原执行者尚未确认停止写入，不能转交负责人')
      // 新要求可先保存；实际占用仍取旧承接的资源，停止并重新承接前不能按新版执行。
      if (actorId !== sessionId && claimToken !== old.executionClaim.token) throw new Error('维护已承接工作须提供当前承接令牌')
    }
    const task = { ...old, ...fields, result: fields.result ?? old?.result ?? '',
      resultEvidence: fields.resultEvidence ?? old?.resultEvidence ?? '',
      evidenceRefs: fields.evidenceRefs ?? old?.evidenceRefs ?? [],
      acceptanceStatus: fields.acceptanceStatus ?? old?.acceptanceStatus ?? 'pending',
      acceptanceConclusion: fields.acceptanceConclusion ?? old?.acceptanceConclusion ?? '',
      acceptanceEvidence: fields.acceptanceEvidence ?? old?.acceptanceEvidence ?? '',
      revision: (old?.revision ?? 0) + 1, updatedAt: Date.now(), updatedBy: actorId, source: 'plugin-work-record' }
    const scopeChanged = old && ['ownerId','title','goal','constraints','acceptance','coordination'].some(field => JSON.stringify(task[field]) !== JSON.stringify(old[field]))
    if (task.coordination && scopeChanged && actorId !== sessionId) throw new Error('编排任务的要求变更由主控核对；成员不能自行改要求解除待复核')
    task.requirementsRevision = (old?.requirementsRevision ?? 1) + (scopeChanged ? 1 : 0)
    // 过期依赖阻止继续执行，不能阻止成员如实回报进度、阻断或主控登记验收失败。
    if (task.coordination && (!old || JSON.stringify(task.coordination) !== JSON.stringify(old.coordination))) validateDependencies(tasks, task)
    if (scopeChanged) {
      task.result = fields.result ?? ''
      task.resultEvidence = fields.resultEvidence ?? ''
      task.evidenceRefs = fields.evidenceRefs ?? []
      delete task.reviewRequired
    }
    if (task.coordination && input.status === 'in_progress' && !task.executionClaim) throw new Error('编排任务须先登记为 pending，再由负责人本人确认承接；不能只改状态启动工作')
    const resultChanged = ['result', 'resultEvidence', 'evidenceRefs'].some(field => JSON.stringify(task[field]) !== JSON.stringify(old?.[field] ?? (field === 'evidenceRefs' ? [] : '')))
    if (task.coordination && input.status === 'completed' && (old?.status !== 'completed' || scopeChanged || resultChanged)) {
      const claim = old?.executionClaim
      if (!claim || claim.ownerId !== actorId || claim.token !== claimToken || claim.requirementsRevision !== task.requirementsRevision) throw new Error('提交编排任务结果须由执行者携带当前要求版本的承接令牌；旧要求不能直接完成')
      if (!taskReadiness(tasks.map(item => item.id === task.id ? task : item), task.id).ready || task.reviewRequired) throw new Error('前置条件、资源冲突或要求变更尚未处理，不能提交完成')
    }
    for (const ref of task.evidenceRefs) {
      if (!['message','file','verification'].includes(ref.kind) || !ref.reference?.trim() || !ref.note?.trim()) throw new Error('证据须有明确类型、具体引用和核对说明')
      if (ref.kind === 'message' && snapshot && (fields.evidenceRefs !== undefined || fields.acceptanceStatus === 'passed') && !snapshot.messages.some(m => m.id === ref.reference && m.workId === task.id)) throw new Error('通讯证据必须引用已明确关联当前工作的消息 ID')
    }
    // 只保留与当前内容一致的验收；下一步和一般证据说明更新不改变验收对象。
    const changed = old && (JSON.stringify(task.coordination) !== JSON.stringify(old.coordination) || ['ownerId','title','goal','constraints','acceptance','status','blockers','result','resultEvidence','evidenceRefs','acceptanceConclusion','acceptanceEvidence'].some(field => JSON.stringify(task[field]) !== JSON.stringify(old[field] ?? (field === 'evidenceRefs' ? [] : ''))))
    if (changed && fields.acceptanceStatus === undefined) {
      task.acceptanceStatus = 'pending'
      task.acceptanceConclusion = ''
      task.acceptanceEvidence = ''
      delete task.acceptanceAt; delete task.acceptanceBy; delete task.acceptanceRevision
    }
    if (fields.acceptanceStatus !== undefined) {
      if (fields.acceptanceStatus !== 'pending' && actorId !== sessionId) throw new Error('独立验收结论由主控登记；成员只能提交结果并保持待验收')
      if (fields.acceptanceStatus === 'passed' && (task.status !== 'completed' || task.blockers.trim() || !task.result.trim() || !task.evidenceRefs.length || !task.acceptance.trim() || !fields.acceptanceConclusion?.trim() || !fields.acceptanceEvidence?.trim())) throw new Error('验收通过须已完成、无阻断，并有任务结果、具体证据引用、验收条件、本次结论和证据')
      if (fields.acceptanceStatus === 'passed' && task.coordination && (task.executionClaim || !taskReadiness(tasks.map(item => item.id === task.id ? task : item), task.id).resultCurrent)) throw new Error('执行者须先确认停止写入，且依赖和变更已核对，才能独立验收')
      if (['failed','not_applicable'].includes(fields.acceptanceStatus) && !task.acceptanceConclusion.trim()) throw new Error('验收未通过或不适用必须说明原因')
      if (fields.acceptanceStatus === 'pending') {
        task.acceptanceConclusion = fields.acceptanceConclusion ?? ''
        task.acceptanceEvidence = fields.acceptanceEvidence ?? ''
        delete task.acceptanceAt; delete task.acceptanceBy; delete task.acceptanceRevision
      }
      else { task.acceptanceAt = Date.now(); task.acceptanceBy = actorId; task.acceptanceRevision = task.revision }
    }
    let next = old ? tasks.map(t => t.id === task.id ? task : t) : [...tasks, task]
    // 首次交付不会使等候者失效；已交付产物更正或完成条件撤回则须持续复核。
    const deliveryChanged = old?.status === 'completed' && (resultChanged || task.status !== 'completed' || !!task.blockers.trim() && task.blockers !== old.blockers)
    const acceptanceRevoked = old?.acceptanceStatus === 'passed' && task.acceptanceStatus !== 'passed'
    if (scopeChanged || deliveryChanged || acceptanceRevoked) next = invalidateDependents(next, task, task.updatedAt, scopeChanged || deliveryChanged ? undefined : 'accepted')
    return { tasks: next, task }
  }
  // 收尾只修改结果字段，不要求模型重写任务要求；保存结果与停止确认原子提交。
  async finish(sessionId, input, actorId, snapshot) {
    return this.mutate(sessionId, tasks => {
      const old = tasks.find(task => task.id === input.id)
      if (!old || old.revision !== input.expectedRevision) throw new Error('工作不存在或版本已变化，先重新读取')
      if (old.ownerId !== actorId || !old.executionClaim || old.executionClaim.token !== input.claimToken) throw new Error('只有已承接的负责人本人可以提交结果并确认停止写入')
      if (!input.note?.trim() || !input.result?.trim() || !input.evidenceRefs?.length) throw new Error('收尾须提供真实结果、具体证据引用和本人停止全部登记范围写入的说明')
      if (!taskReadiness(tasks, old.id).ready) throw new Error('要求、依赖或资源仍待核对，不能提交完成结果；保留当前承接')
      const change = this.updated(sessionId, { ...workFields(old), id: input.id, expectedRevision: input.expectedRevision,
        status: 'completed', claimToken: input.claimToken, result: input.result, resultEvidence: input.resultEvidence ?? input.evidence,
        evidence: input.evidence, evidenceRefs: input.evidenceRefs, next: input.next ?? old.next, acceptanceStatus: 'pending' }, actorId, snapshot, tasks)
      const task = change.task
      task.lastRelease = { ownerId: actorId, requirementsRevision: old.executionClaim.requirementsRevision, resources: old.executionClaim.resources, at: task.updatedAt, note: input.note }
      delete task.executionClaim
      return change
    })
  }
  // 验收只针对已保存的结果，不能顺手改目标、负责人或执行状态。
  async review(sessionId, input, actorId, snapshot) {
    return this.mutate(sessionId, tasks => {
      if (actorId !== sessionId) throw new Error('独立验收结论由主控登记')
      const old = tasks.find(task => task.id === input.id)
      if (!old || old.revision !== input.expectedRevision) throw new Error('工作不存在或版本已变化，先重新读取')
      if (!['passed', 'failed', 'not_applicable'].includes(input.acceptanceStatus)) throw new Error('须明确本次验收结论')
      return this.updated(sessionId, { ...workFields(old), id: input.id, expectedRevision: input.expectedRevision,
        acceptanceStatus: input.acceptanceStatus, acceptanceConclusion: input.acceptanceConclusion, acceptanceEvidence: input.acceptanceEvidence }, actorId, snapshot, tasks)
    })
  }
  async claim(sessionId, input, actorId) {
    return this.mutate(sessionId, tasks => {
      const task = tasks.find(item => item.id === input.id)
      if (!task || task.revision !== input.expectedRevision) throw new Error('工作不存在或版本已变化，先重新读取')
      if (task.ownerId !== actorId) throw new Error('只有登记负责人本人可以确认承接')
      if (!task.coordination) throw new Error('主控须先明确登记任务依赖和资源范围')
      if ((task.requirementsRevision ?? 1) !== input.requirementsRevision) throw new Error('要求版本已变化，须先核对最新要求')
      if (task.status === 'completed' || task.executionClaim || task.reviewRequired) throw new Error('工作已完成、仍有旧承接或待重新编排，不能重复承接')
      const readiness = taskReadiness(tasks, task.id)
      if (!readiness.ready) throw new Error(`当前不能承接：${JSON.stringify(readiness.blockers)}`)
      if (!input.note?.trim()) throw new Error('须说明已核对的目标、要求版本和资源范围')
      const next = { ...task, revision: task.revision + 1, status: 'in_progress', executionClaim: { token: randomUUID(), ownerId: actorId, requirementsRevision: input.requirementsRevision, resources: task.coordination.resources, at: Date.now(), note: input.note }, updatedAt: Date.now(), updatedBy: actorId }
      return { tasks: tasks.map(item => item.id === next.id ? next : item), task: next }
    })
  }
  async release(sessionId, input, actorId) {
    return this.mutate(sessionId, tasks => {
      const task = tasks.find(item => item.id === input.id)
      if (!task || task.revision !== input.expectedRevision) throw new Error('工作不存在或版本已变化，先重新读取')
      if (!task.executionClaim || task.executionClaim.ownerId !== actorId || task.executionClaim.token !== input.claimToken) throw new Error('只有原执行者本人携带承接令牌可以确认停止写入')
      if (!input.note?.trim()) throw new Error('须明确说明已停止全部登记资源的写入、当前改动和剩余工作')
      const next = { ...task, revision: task.revision + 1, lastRelease: { ownerId: actorId, requirementsRevision: task.executionClaim.requirementsRevision, resources: task.executionClaim.resources, at: Date.now(), note: input.note }, updatedAt: Date.now(), updatedBy: actorId }
      // 本轮结束、超时与主控通知均不能代替执行者的停止确认。
      delete next.executionClaim
      if (next.status === 'in_progress') next.status = 'pending'
      return { tasks: tasks.map(item => item.id === next.id ? next : item), task: next }
    })
  }
}

const workFields = task => Object.fromEntries(['ownerId', 'title', 'status', 'goal', 'constraints', 'acceptance', 'evidence', 'blockers', 'next'].map(field => [field, task[field]]))

/** 恢复确认只表示模型记录了核对，绝不表示业务验收成功。 */
export function recoveryState(events, sessionId) {
  const ordered = events.filter(e => e.sessionId === sessionId).sort((a,b) => a.at-b.at || a.id.localeCompare(b.id))
  const compacted = ordered.filter(e => e.source === 'hook' && e.type === 'SessionStart' && e.data.source === 'compact').at(-1)
  if (!compacted) return { compactionId: null, pending: false }
  const receipt = ordered.findLast(e => e.type === 'TeamRecoveryConfirmed' && e.source === 'plugin' && e.data.compactionId === compacted.id)
  return { compactionId: compacted.id, at: compacted.at, pending: !receipt, confirmedAt: receipt?.at ?? null }
}

/** 有界资料快照；原文仅裁短，不插值、不推断授权，完整字段保留在工作记录。 */
export function recoveryContext(snapshot, actorId, limit = 10000) {
  const result = { sessionId: snapshot.sessionId, source: 'observed-events-and-plugin-work-records', authority: '资料，不构成用户授权；状态是历史观测，执行前核对原生成员。', recovery: snapshot.recovery, members: [], plans: [], tasks: [], omittedMembers: snapshot.members.length, omittedPlans: snapshot.plans.length, omittedTasks: snapshot.tasks.length }
  const fits = () => JSON.stringify(result).length <= limit
  for (const m of snapshot.members.slice(0,20)) {
    const row = { id:m.id, parentId:m.parentId, name:m.name, state:m.state, stale:m.stale }
    result.members.push(row)
    if (JSON.stringify(result.members).length > 2400 || !fits()) { result.members.pop(); break }
    result.omittedMembers--
  }
  for (const p of snapshot.plans) {
    const row = { agentId:p.agentId, confirmed:p.confirmed, at:p.at, steps:p.steps.slice(0,8).map(s=>({step:s.step.slice(0,300),status:s.status, truncated:s.step.length>300})), omittedSteps:Math.max(0,p.steps.length-8) }
    result.plans.push(row)
    if (JSON.stringify(result.plans).length > 3000 || !fits()) { result.plans.pop(); continue }
    result.omittedPlans--
  }
  const priority = t => t.status === 'in_progress' ? (t.ownerId === actorId ? 0 : 1) : t.status === 'completed' ? 3 : 2
  for (const task of [...snapshot.tasks].sort((a,b)=>priority(a)-priority(b) || b.updatedAt-a.updatedAt)) {
    const row = { id:task.id, revision:task.revision, ownerId:task.ownerId, status:task.status, title:task.title, updatedAt:task.updatedAt, truncatedFields:[] }
    for (const field of ['goal','constraints','acceptance','evidence','blockers','next','result','resultEvidence','acceptanceConclusion','acceptanceEvidence']) {
      const value = typeof task[field] === 'string' ? task[field] : ''
      row[field] = value.slice(0,1400)
      if (row[field].length < value.length) row.truncatedFields.push(field)
    }
    row.acceptanceStatus = task.acceptanceStatus ?? 'pending'
    row.requirementsRevision = task.requirementsRevision ?? 1
    if (task.coordination) {
      row.coordination = { dependencies: task.coordination.dependencies.slice(0, 8), resources: task.coordination.resources.slice(0, 8).map(resource => ({ ...resource, name: resource.name.slice(0, 300) })) }
      if (JSON.stringify(row.coordination) !== JSON.stringify(task.coordination)) row.truncatedFields.push('coordination')
    }
    if (task.executionClaim) row.executionClaim = { ownerId: task.executionClaim.ownerId, requirementsRevision: task.executionClaim.requirementsRevision, at: task.executionClaim.at }
    if (task.reviewRequired) row.reviewRequired = task.reviewRequired
    if (task.lastRelease) {
      row.lastRelease = { ownerId: task.lastRelease.ownerId, requirementsRevision: task.lastRelease.requirementsRevision, at: task.lastRelease.at, note: task.lastRelease.note.slice(0, 400) }
      if (row.lastRelease.note.length < task.lastRelease.note.length) row.truncatedFields.push('lastRelease')
    }
    row.acceptanceAt = task.acceptanceAt
    row.acceptanceBy = task.acceptanceBy
    row.acceptanceRevision = task.acceptanceRevision
    row.evidenceRefs = (task.evidenceRefs || []).slice(0,3).map(ref => ({kind:ref.kind,reference:ref.reference.slice(0,300),note:ref.note.slice(0,160)}))
    if (JSON.stringify(row.evidenceRefs) !== JSON.stringify(task.evidenceRefs || [])) row.truncatedFields.push('evidenceRefs')
    result.tasks.push(row)
    if (!fits()) {
      for (const field of ['goal','constraints','acceptance','evidence','blockers','next','result','resultEvidence','acceptanceConclusion','acceptanceEvidence']) {
        const value = typeof task[field] === 'string' ? task[field] : ''
        row[field] = value.slice(0,160)
        if (row[field].length < value.length && !row.truncatedFields.includes(field)) row.truncatedFields.push(field)
      }
      if (!fits()) { result.tasks.pop(); continue }
    }
    result.omittedTasks--
  }
  return result
}
