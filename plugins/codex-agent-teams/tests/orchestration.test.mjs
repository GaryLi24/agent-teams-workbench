import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeCoordination, validateDependencies, taskReadiness, resourcesOverlap, invalidateDependents } from '../src/orchestration.mjs'
import { WorkStore } from '../src/work.mjs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const resource = (name, access = 'write', kind = 'path') => ({ kind, name, access })
const work = (id, extra = {}) => ({ id, revision: 1, requirementsRevision: 1, ownerId: id, status: 'pending', blockers: '', coordination: { dependencies: [], resources: [] }, ...extra })
const dependency = (taskId, condition = 'accepted', requirementsRevision = 1) => ({ taskId, condition, requirementsRevision })

test('依赖未验收时阻止承接，独立D继续；循环、错版本与不存在的前置条件拒绝保存', () => {
  const b = work('B', { status: 'completed', acceptanceStatus: 'pending' })
  const c = work('C', { coordination: { dependencies: [dependency('B')], resources: [] } })
  const d = work('D')
  assert.equal(taskReadiness([b, c, d], 'C').ready, false)
  assert.equal(taskReadiness([b, c, d], 'D').ready, true)
  assert.equal(taskReadiness([{ ...b, acceptanceStatus: 'passed' }, c], 'C').ready, true)
  assert.equal(taskReadiness([{ ...b, acceptanceStatus: 'passed', reviewRequired: { taskId: 'upstream' } }, c], 'C').ready, false)
  assert.throws(() => validateDependencies([b, c], { ...b, coordination: { dependencies: [dependency('C')], resources: [] } }), /循环/)
  assert.throws(() => validateDependencies([b], { ...c, coordination: { dependencies: [dependency('missing')], resources: [] } }), /不存在/)
  assert.throws(() => validateDependencies([b], { ...c, coordination: { dependencies: [dependency('B', 'accepted', 2)], resources: [] } }), /版本/)
})

test('路径按目录边界比较；读读并行、读写冲突，Git与浏览器资源同样互斥', () => {
  assert.equal(resourcesOverlap(resource('/project/ui'), resource('/project/ui/main.tsx', 'read')), true)
  assert.equal(resourcesOverlap(resource('/project/ui'), resource('/project/ui-other/main.tsx')), false)
  assert.equal(resourcesOverlap(resource('/project/ui', 'read'), resource('/project/ui/main.tsx', 'read')), false)
  assert.equal(resourcesOverlap(resource('git:index', 'write', 'shared'), resource('git:index', 'read', 'shared')), true)
  assert.equal(resourcesOverlap(resource('browser:tab-1', 'write', 'shared'), resource('browser:tab-2', 'write', 'shared')), false)
  const b = work('B', { executionClaim: { ownerId: 'b', requirementsRevision: 1, resources: [resource('/project/ui')] } })
  const c = work('C', { coordination: { dependencies: [], resources: [resource('/project/ui/main.tsx')] } })
  assert.equal(taskReadiness([b, c, work('D')], 'C').blockers[0].kind, 'resource_conflict')
  assert.equal(taskReadiness([b, c, work('D')], 'D').ready, true)
})

test('旧承接未释放时保留原资源，不能靠完成状态、要求变更或成员空闲交接', () => {
  const b = work('B', { requirementsRevision: 2, status: 'completed', acceptanceStatus: 'passed', executionClaim: { ownerId: 'B', requirementsRevision: 1, resources: [resource('/project/shared.ts')] } })
  const c = work('C', { coordination: { dependencies: [dependency('B', 'accepted', 2)], resources: [resource('/project/shared.ts')] } })
  assert.ok(taskReadiness([b, c], 'B').blockers.some(item => item.kind === 'requirements_changed'))
  const state = taskReadiness([b, c], 'C')
  assert.ok(state.blockers.some(item => item.kind === 'dependency_pending'))
  assert.ok(state.blockers.some(item => item.kind === 'resource_conflict'))
  assert.equal(taskReadiness([{ ...b, executionClaim: undefined }, c], 'C').ready, true)
})

test('上游变更使下游和间接下游待复核，保留旧结果，独立任务不受影响', () => {
  const b = work('B', { requirementsRevision: 2, updatedBy: 'root' })
  const c = work('C', { status: 'completed', result: '历史结果', acceptanceStatus: 'passed', acceptanceBy: 'root', coordination: { dependencies: [dependency('B')], resources: [] } })
  const e = work('E', { coordination: { dependencies: [dependency('C')], resources: [] } })
  const d = work('D')
  const updated = invalidateDependents([b, c, e, d], b, 20)
  assert.equal(updated[1].acceptanceStatus, 'pending')
  assert.equal(updated[1].acceptanceBy, undefined)
  assert.equal(updated[1].result, '历史结果')
  assert.equal(updated[2].reviewRequired.taskId, 'B')
  assert.equal(updated[1].revision, 2)
  assert.deepEqual(updated[3], d)
  assert.equal(taskReadiness(updated, 'C').resultCurrent, false)
  assert.equal(taskReadiness(updated, 'E').resultCurrent, false)
})

test('范围未知不能假定无冲突；非法通配路径拒绝，不把自然语言自动当依赖', () => {
  const old = { id: 'old', status: 'in_progress', goal: '先做B然后做C' }
  const c = work('C', { coordination: { dependencies: [], resources: [resource('/project/c.ts')] } })
  assert.ok(taskReadiness([old, c], 'C').blockers.some(item => item.kind === 'scope_unknown'))
  assert.equal(taskReadiness([old, work('read')], 'read').ready, true)
  assert.throws(() => normalizeCoordination({ dependencies: [], resources: [resource('ui/*')] }), /绝对路径/)
  assert.deepEqual(normalizeCoordination({ dependencies: [], resources: [resource('/project/ui/../src/')] }).resources, [resource('/project/src')])
})

const fields = (id, extra = {}) => ({ id, expectedRevision: 0, ownerId: id, title: id, status: 'pending', goal: '真实目标', constraints: '用户本会话授权', acceptance: '结果与验证证据', evidence: '', blockers: '', next: '执行', coordination: { dependencies: [], resources: [] }, ...extra })
async function isolated(t) {
  const dir = await mkdtemp(join(tmpdir(), 'agent-teams-orchestration-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return new WorkStore(dir)
}

test('原子承接阻止不同任务争写同一路径；负责人本人确认停止后才能转交', async t => {
  const store = await isolated(t), scope = { dependencies: [], resources: [resource('/project/shared.ts')] }
  await store.update('root', fields('B', { coordination: scope }), 'root')
  await store.update('root', fields('C', { coordination: scope }), 'root')
  const results = await Promise.allSettled(['B', 'C'].map(id => store.claim('root', { id, expectedRevision: 1, requirementsRevision: 1, note: '核对目标和资源' }, id)))
  assert.equal(results.filter(item => item.status === 'fulfilled').length, 1)
  const claimed = results.find(item => item.status === 'fulfilled').value
  await assert.rejects(store.update('root', fields(claimed.id, { expectedRevision: 2, ownerId: 'new', coordination: scope }), 'root'), /停止写入/)
  await assert.rejects(store.release('root', { id: claimed.id, expectedRevision: 2, claimToken: claimed.executionClaim.token, note: '替成员释放' }, 'root'), /原执行者/)
  const released = await store.release('root', { id: claimed.id, expectedRevision: 2, claimToken: claimed.executionClaim.token, note: '已停止全部登记资源写入；当前改动无；剩余实现交接' }, claimed.ownerId)
  assert.equal(released.executionClaim, undefined)
  assert.equal(released.lastRelease.ownerId, claimed.ownerId)
  const transferred = await store.update('root', fields(claimed.id, { expectedRevision: 3, ownerId: 'new', coordination: scope }), 'root')
  assert.equal(transferred.ownerId, 'new')
  assert.equal(transferred.requirementsRevision, 2)
})

test('运行中调整要求保留旧资源，旧令牌不能提交结果；释放并核对新版才能继续', async t => {
  const store = await isolated(t), input = fields('A', { coordination: { dependencies: [], resources: [resource('/project/a.ts')] } })
  await store.update('root', input, 'root')
  const claimed = await store.claim('root', { id: 'A', expectedRevision: 1, requirementsRevision: 1, note: '接受第一版目标' }, 'A')
  const revised = await store.update('root', { ...input, expectedRevision: 2, goal: '用户调整后的目标', status: 'in_progress' }, 'root')
  assert.equal(revised.requirementsRevision, 2)
  assert.equal(revised.executionClaim.requirementsRevision, 1)
  await assert.rejects(store.update('root', { ...input, expectedRevision: 3, goal: '成员自行解除新版复核', status: 'in_progress', claimToken: claimed.executionClaim.token }, 'A'), /主控核对/)
  await assert.rejects(store.update('root', { ...input, expectedRevision: 3, goal: revised.goal, status: 'completed', evidence: '旧结果', result: '旧实现', claimToken: claimed.executionClaim.token }, 'A'), /旧要求/)
  await store.release('root', { id: 'A', expectedRevision: 3, claimToken: claimed.executionClaim.token, note: '已停止全部写入，保留现有diff，待新版核对' }, 'A')
  const latest = await store.claim('root', { id: 'A', expectedRevision: 4, requirementsRevision: 2, note: '已重新核对新版目标和当前diff' }, 'A')
  assert.equal(latest.executionClaim.requirementsRevision, 2)
  assert.notEqual(latest.executionClaim.token, claimed.executionClaim.token)
})

test('提交、停止写入与验收分离；上游调整原子使下游旧验收失效', async t => {
  const store = await isolated(t), input = fields('B')
  await store.update('root', input, 'root')
  const claimed = await store.claim('root', { id: 'B', expectedRevision: 1, requirementsRevision: 1, note: '核对契约' }, 'B')
  const completed = { ...input, expectedRevision: 2, status: 'completed', result: '契约已确定', evidence: '真实测试报告', evidenceRefs: [{ kind: 'verification', reference: 'tests/contracts', note: '契约验证' }], claimToken: claimed.executionClaim.token }
  await store.update('root', completed, 'B')
  const accept = { ...input, expectedRevision: 3, status: 'completed', evidence: '真实报告', acceptanceStatus: 'passed', acceptanceConclusion: '契约一致', acceptanceEvidence: '独立检查' }
  await assert.rejects(store.update('root', accept, 'root'), /停止写入/)
  await store.release('root', { id: 'B', expectedRevision: 3, claimToken: claimed.executionClaim.token, note: '已停止全部写入，提交契约与测试' }, 'B')
  await store.update('root', { ...accept, expectedRevision: 4 }, 'root')
  await assert.rejects(store.update('root', { ...accept, expectedRevision: 5, goal: '直接把新目标沿用旧完成状态' }, 'root'), /旧要求/)
  await assert.rejects(store.update('root', { ...accept, expectedRevision: 5, result: '主控替换执行者结果' }, 'root'), /旧要求/)
  const child = fields('C', { coordination: { dependencies: [dependency('B')], resources: [] } })
  await store.update('root', child, 'root')
  assert.equal(taskReadiness(await store.read('root'), 'C').ready, true)
  await store.update('root', { ...input, expectedRevision: 5, goal: '用户改变公共契约' }, 'root')
  const saved = await store.read('root')
  assert.equal(saved.find(item => item.id === 'C').reviewRequired.taskId, 'B')
  assert.equal(saved.find(item => item.id === 'C').revision, 2)
  assert.equal(taskReadiness(saved, 'C').ready, false)
})
