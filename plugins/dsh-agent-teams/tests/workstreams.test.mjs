import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
const built = await build({ entryPoints: [fileURLToPath(new URL('../ui/workstreams.ts', import.meta.url))], bundle: true, write: false, format: 'cjs' })
const module = { exports: {} }
new Function('module', 'exports', built.outputFiles[0].text)(module, module.exports)
const { workstreams, workstreamState } = module.exports
const task = { id: 't1', subject: '实现列表', status: 'in_progress', blockedBy: [], confidence: 'source', revision: 1 }
const goal = (id, seq, text, tasks = []) => ({ id, seq, sentAt: seq, text, tasks, completion: { status: 'responded', basis: 'turn' } })
const first = goal('u1', 1, '重做任务面板', [task]), extra = goal('u2', 2, '还要保留原文')
const view = { members: [], tasks: [task], messages: [{ id: 'm1', taskIds: ['t1'] }, { id: 'm2', taskIds: [] }], goals: { instructions: [extra, first], unattributed: [] } }
const reading = { id: 'u1', title: '整理任务及沟通脉络', instructionIds: ['u1', 'u2'], taskIds: ['t1'], messageIds: ['m1'], now: '处理列表', done: null, blocker: null, next: null, evidence: ['instruction:u1'] }
const brief = { workstreams: [reading], sourceTasks: [{ id: 't1', revision: 1 }] }
test('补充归入同一用户任务，进度与通信依据实时事实，未知通信保留核对入口', () => {
  const before = structuredClone(view), rows = workstreams(view, brief)
  assert.equal(rows[0].title, reading.title)
  assert.deepEqual(rows[0].instructions.map(goal => goal.id), ['u1', 'u2'])
  assert.deepEqual(rows[0].messages.map(message => message.id), ['m1'])
  assert.deepEqual(rows[1].messages.map(message => message.id), ['m2'])
  assert.equal(rows[1].unlinked, true)
  assert.equal(workstreamState(rows[0]).status, 'running')
  assert.equal(workstreamState(rows[0]).done, 0)
  const changed = structuredClone(view)
  changed.tasks[0].revision++; changed.tasks[0].status = 'completed'
  changed.goals.instructions[1].tasks[0].status = 'completed'
  const latest = workstreams(changed, brief)[0]
  assert.equal(latest.reading, undefined, 'revision 改变后旧进展不充当当前动作')
  assert.equal(workstreamState(latest).done, 1)
  assert.equal(workstreamState(latest).status, 'responded', '后续回复结束不等于用户任务验收')
  assert.deepEqual(view, before)
})
test('没有概括仍可阅读原始任务；新输入不会被旧归组吞掉，关联推断不算确认完成', () => {
  const rows = workstreams(view, null)
  assert.equal(rows.filter(row => !row.unlinked).length, 2)
  const changed = structuredClone(view)
  changed.goals.instructions.unshift(goal('u3', 3, '处理另一项独立需求'))
  assert.equal(workstreams(changed, brief)[0].id, 'u3')
  changed.goals.instructions[2].tasks[0].confidence = 'window'
  changed.goals.instructions[2].tasks[0].status = 'completed'
  assert.equal(workstreamState(workstreams(changed, brief).find(row => row.id === 'u1')).status, 'responded')
})
