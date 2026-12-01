import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WorkStore } from '../src/work.mjs'
import { taskReadiness } from '../src/orchestration.mjs'

const scope = name => ({ dependencies: [], resources: [{ kind: 'path', name, access: 'write' }] })
const fields = (id, extra = {}) => ({ id, ownerId: id, expectedRevision: 0, title: id, status: 'pending', goal: '用户明确提出的目标', constraints: '仅修改登记范围', acceptance: '结果满足目标且验证通过', evidence: '', blockers: '', next: '执行', coordination: { dependencies: [], resources: [] }, ...extra })
const dep = (taskId, condition = 'accepted') => ({ taskId, requirementsRevision: 1, condition })
const proof = [{ kind: 'verification', reference: 'isolated:daily-scenario', note: '隔离场景验证记录' }]
const acceptance = task => ({ id: task.id, expectedRevision: task.revision, acceptanceStatus: 'passed', acceptanceConclusion: '独立核对满足目标', acceptanceEvidence: '核对当前结果及验证记录' })
async function isolated(t) {
  const dir = await mkdtemp(join(tmpdir(), 'agent-teams-daily-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const store = new WorkStore(dir)
  const read = async id => (await store.read('root')).find(task => task.id === id)
  const create = input => store.update('root', input, 'root')
  const claim = async id => {
    const task = await read(id)
    return store.claim('root', { id, expectedRevision: task.revision, requirementsRevision: task.requirementsRevision, note: '核对最新目标、前置与范围' }, task.ownerId)
  }
  const finish = task => store.finish('root', { id: task.id, expectedRevision: task.revision, claimToken: task.executionClaim.token, result: `${task.id} 的真实结果`, evidence: '验证通过', evidenceRefs: proof, note: '已停止全部登记范围写入，保留验证记录' }, task.ownerId)
  const complete = async input => { await create(input); return finish(await claim(input.id)) }
  return { store, read, create, claim, finish, complete }
}

test('A运行中调整范围先保存新版；旧范围持续占用，新范围须停止重领后才占用', async t => {
  const { store, read, create, claim, finish } = await isolated(t)
  const original = fields('A', { coordination: scope('/project/old.ts') })
  await create(original)
  const active = await claim('A')
  const revised = await create({ ...original, expectedRevision: active.revision, status: 'in_progress', goal: '用户调整目标及文件范围', coordination: scope('/project/new.ts') })
  assert.equal(revised.requirementsRevision, 2)
  assert.deepEqual(revised.executionClaim.resources, original.coordination.resources)
  await create(fields('B', { coordination: scope('/project/old.ts') }))
  await assert.rejects(claim('B'), /resource_conflict/)
  await create(fields('D', { coordination: scope('/project/new.ts') }))
  const independent = await claim('D')
  assert.equal(independent.status, 'in_progress')
  await assert.rejects(finish(revised), /待核对/)
  await assert.rejects(create({ ...original, expectedRevision: revised.revision, ownerId: 'other', coordination: revised.coordination }), /停止写入/)
  await store.release('root', { id: 'A', expectedRevision: revised.revision, claimToken: active.executionClaim.token, note: '已停止旧范围全部写入；现有diff保留，按新版继续' }, 'A')
  await assert.rejects(claim('A'), /resource_conflict/)
  await finish(independent)
  const resumed = await claim('A')
  assert.equal(resumed.executionClaim.requirementsRevision, 2)
  assert.deepEqual(resumed.executionClaim.resources, revised.coordination.resources)
  assert.notEqual(resumed.executionClaim.token, active.executionClaim.token)
  assert.equal((await read('B')).status, 'pending')
})

test('A已收尾后B使用同范围，不阻止主控验收A；重新写入仍受资源互斥约束', async t => {
  const { store, create, claim, complete } = await isolated(t)
  const finished = await complete(fields('A', { coordination: scope('/project/shared.ts') }))
  await create(fields('B', { coordination: scope('/project/shared.ts') }))
  await claim('B')
  await create(fields('C', { coordination: scope('/project/shared.ts') }))
  await assert.rejects(claim('C'), /resource_conflict/)
  const accepted = await store.review('root', acceptance(finished), 'root')
  assert.equal(accepted.acceptanceStatus, 'passed')
  assert.equal(accepted.result, finished.result)
})

test('上游验收撤回使依赖验收的下游及间接下游持续失效；completed条件及独立D不陪等', async t => {
  const { store, read, create, claim, complete } = await isolated(t)
  let b = await complete(fields('B'))
  b = await store.review('root', acceptance(b), 'root')
  let c = await complete(fields('C', { coordination: { dependencies: [dep('B')], resources: [] } }))
  c = await store.review('root', acceptance(c), 'root')
  await create(fields('E', { coordination: { dependencies: [dep('C')], resources: [] } }))
  await create(fields('F', { coordination: { dependencies: [dep('B', 'completed')], resources: [] } }))
  await create(fields('D'))
  const before = await store.read('root')
  b = await store.review('root', { ...acceptance(b), acceptanceStatus: 'failed', acceptanceConclusion: '复核发现前置验证不完整' }, 'root')
  assert.equal((await read('C')).acceptanceStatus, 'pending')
  assert.equal((await read('C')).reviewRequired.taskId, 'B')
  assert.equal((await read('E')).reviewRequired.taskId, 'B')
  assert.deepEqual(await read('F'), before.find(task => task.id === 'F'))
  assert.deepEqual(await read('D'), before.find(task => task.id === 'D'))
  await claim('D')
  await claim('F')
  await store.review('root', acceptance(b), 'root')
  assert.equal(taskReadiness(await store.read('root'), 'C').resultCurrent, false)
  await assert.rejects(store.review('root', acceptance(await read('C')), 'root'), /依赖和变更/)
})

test('已完成上游产物更正也清理下游验收；首次提交结果不使等待任务无故待复核', async t => {
  const { store, read, create, claim, finish } = await isolated(t)
  const legacy = fields('B', { coordination: undefined, status: 'completed', evidence: '旧版有效证据', result: '第一版契约', evidenceRefs: proof })
  await create(legacy)
  await create(fields('C', { coordination: { dependencies: [dep('B', 'completed')], resources: [] } }))
  await create({ ...legacy, expectedRevision: 1, result: '修正后的契约' })
  assert.equal((await read('C')).reviewRequired.taskId, 'B')
  await create(fields('X'))
  await create(fields('Y', { coordination: { dependencies: [dep('X', 'completed')], resources: [] } }))
  await finish(await claim('X'))
  assert.equal((await read('Y')).reviewRequired, undefined)
  assert.equal(taskReadiness(await store.read('root'), 'Y').ready, true)
})

test('B要求变更后C仍可回报真实阻断并停止；不能承接或完成过期依赖', async t => {
  const { store, read, create, claim, complete } = await isolated(t)
  const bInput = fields('B')
  let b = await complete(bInput)
  b = await store.review('root', acceptance(b), 'root')
  const cInput = fields('C', { coordination: { dependencies: [dep('B')], resources: [] } })
  await create(cInput)
  const active = await claim('C')
  await create({ ...bInput, expectedRevision: b.revision, goal: '用户调整公共契约' })
  const stale = await read('C')
  const blocked = await store.update('root', { ...cInput, expectedRevision: stale.revision, claimToken: active.executionClaim.token, status: 'blocked', evidence: '已保留当前有效diff', blockers: '等待公共契约新版核对', next: '停止旧范围并报告交接' }, 'C')
  assert.equal(blocked.reviewRequired.taskId, 'B')
  assert.equal(blocked.blockers, '等待公共契约新版核对')
  const failed = await store.review('root', { ...acceptance(blocked), acceptanceStatus: 'failed', acceptanceConclusion: '上游要求改变，当前结果未满足新版契约' }, 'root')
  await store.release('root', { id: 'C', expectedRevision: failed.revision, claimToken: active.executionClaim.token, note: '已停止全部范围写入；当前diff保留，剩余等待新版契约' }, 'C')
  await assert.rejects(claim('C'), /待重新编排/)
  await assert.rejects(create({ ...cInput, expectedRevision: (await read('C')).revision, coordination: { dependencies: [dep('B')], resources: scope('/project/new.ts').resources } }), /版本已变化/)
})
