import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { WorkStore } from '../src/work.mjs'

const fields = { id: 'audit', expectedRevision: 0, ownerId: 'worker', title: '只读审查', status: 'pending', goal: '查明真实问题', constraints: '不修改业务源码', acceptance: '报告问题与验证边界', evidence: '', blockers: '', next: '审查', coordination: { dependencies: [], resources: [{ kind: 'path', name: '/project/src', access: 'read' }] } }
const completion = task => ({ id: task.id, expectedRevision: task.revision, claimToken: task.executionClaim.token, result: '发现监听器未清理；未进行页面验收', evidence: '静态源码与调用点检查记录', evidenceRefs: [{ kind: 'file', reference: '/project/src/events.js:10', note: '监听器注册与清理' }], note: '已停止全部登记范围写入；本次只读无 diff，后续修复待安排' })
const review = task => ({ id: task.id, expectedRevision: task.revision, acceptanceStatus: 'passed', acceptanceConclusion: '静态问题与源码一致，仅验收只读报告', acceptanceEvidence: '主控独立核对引用的注册与清理源码' })
async function isolated(t) {
  const dir = await mkdtemp(join(tmpdir(), 'agent-teams-completion-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const store = new WorkStore(dir)
  await store.update('root', fields, 'root')
  const task = await store.claim('root', { id: fields.id, expectedRevision: 1, requirementsRevision: 1, note: '核对只读范围及第一版目标' }, 'worker')
  return { store, task }
}

test('原子收尾一次保存结果与停止确认；主控只提交验收字段，不重写目标或结果', async t => {
  const { store, task } = await isolated(t)
  const finished = await store.finish('root', completion(task), 'worker', { messages: [] })
  assert.equal(finished.revision, 3)
  assert.equal(finished.status, 'completed')
  assert.equal(finished.executionClaim, undefined)
  assert.equal(finished.lastRelease.ownerId, 'worker')
  assert.equal(finished.acceptanceStatus, 'pending')
  assert.equal(finished.requirementsRevision, 1)
  const accepted = await store.review('root', review(finished), 'root', { messages: [] })
  for (const field of ['goal', 'constraints', 'acceptance', 'title', 'result', 'resultEvidence', 'evidenceRefs', 'lastRelease', 'coordination']) assert.deepEqual(accepted[field], finished[field])
  assert.equal(accepted.status, 'completed')
  assert.equal(accepted.acceptanceBy, 'root')
  assert.equal(accepted.acceptanceRevision, 4)
  assert.equal(accepted.requirementsRevision, 1)
})

test('冒充成员、错误令牌、无停止说明或错误通讯证据均不部分写入或释放', async t => {
  const { store, task } = await isolated(t), input = completion(task)
  await assert.rejects(store.finish('root', input, 'root'), /负责人本人/)
  await assert.rejects(store.finish('root', { ...input, claimToken: 'wrong' }, 'worker'), /负责人本人/)
  await assert.rejects(store.finish('root', { ...input, note: '' }, 'worker'), /停止/)
  await assert.rejects(store.finish('root', { ...input, evidenceRefs: [] }, 'worker'), /证据/)
  await assert.rejects(store.finish('root', { ...input, evidenceRefs: [{ kind: 'message', reference: 'invented', note: '猜测的回传消息' }] }, 'worker', { messages: [] }), /关联当前工作/)
  assert.deepEqual(await store.read('root'), [task])
  await assert.rejects(store.review('root', review(task), 'root'), /验收通过须已完成/)
  await assert.rejects(store.review('root', review(task), 'worker'), /主控/)
  assert.deepEqual(await store.read('root'), [task])
})

test('要求变更与依赖未验收拒绝收尾，保留承接；并发旧版本不能覆盖已保存结果', async t => {
  const { store, task } = await isolated(t)
  const changed = await store.update('root', { ...fields, expectedRevision: 2, status: 'in_progress', goal: '追加审查目标' }, 'root')
  await assert.rejects(store.finish('root', { ...completion(task), expectedRevision: 3 }, 'worker'), /待核对/)
  assert.deepEqual(await store.read('root'), [changed])
  const other = await isolated(t)
  const upstream = { ...fields, id: 'upstream', ownerId: 'root', coordination: { dependencies: [], resources: [] } }
  await other.store.update('root', upstream, 'root')
  const upstreamClaim = await other.store.claim('root', { id: 'upstream', expectedRevision: 1, requirementsRevision: 1, note: '核对前置契约' }, 'root')
  const upstreamDone = await other.store.finish('root', completion(upstreamClaim), 'root')
  const upstreamAccepted = await other.store.review('root', review(upstreamDone), 'root')
  await other.store.update('root', { ...fields, expectedRevision: 2, status: 'in_progress', coordination: { ...fields.coordination, dependencies: [{ taskId: 'upstream', requirementsRevision: 1, condition: 'accepted' }] } }, 'root')
  await other.store.release('root', { id: 'audit', expectedRevision: 3, claimToken: other.task.executionClaim.token, note: '停止全部写入，重新核对依赖' }, 'worker')
  const claimed = await other.store.claim('root', { id: 'audit', expectedRevision: 4, requirementsRevision: 2, note: '核对当前依赖' }, 'worker')
  await other.store.review('root', { ...review(upstreamAccepted), acceptanceStatus: 'failed', acceptanceConclusion: '复核发现前置不满足' }, 'root')
  await assert.rejects(other.store.finish('root', completion(claimed), 'worker'), /版本已变化/)
  const invalidated = (await other.store.read('root')).find(item => item.id === 'audit')
  await assert.rejects(other.store.finish('root', { ...completion(claimed), expectedRevision: invalidated.revision }, 'worker'), /待核对/)
  assert.ok((await other.store.read('root')).find(item => item.id === 'audit').executionClaim)
  const clean = await isolated(t), finished = await clean.store.finish('root', completion(clean.task), 'worker')
  await assert.rejects(clean.store.finish('root', completion(clean.task), 'worker'), /版本已变化/)
  assert.deepEqual(await clean.store.read('root'), [finished])
})

