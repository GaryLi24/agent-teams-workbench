import test from 'node:test'
import assert from 'node:assert/strict'
import { project } from '../src/project.mjs'
import { transcriptEvents } from '../src/events.mjs'

const e = (id, sessionId, type, data = {}, turnId = 't1', at = Number(id.replace(/\D/gu, '')) || 1) => ({ id, sessionId, type, data, turnId, at, source: 'transcript' })
const call = (id, tool, input, turn = 't1', at = 5) => e(id, 'root', 'tool.started', { callId: id, tool, input }, turn, at)
const output = (id, value, turn = 't1', at = 6) => e(`${id}-out`, 'root', 'tool.output', { callId: id, output: value }, turn, at)

test('只读取真实UserMessage，不把response用户注入重复当指令', () => {
  const row = { type: 'event_msg', ordinal: 2, timestamp: '2026-12-01T00:00:00Z', payload: { type: 'item_completed', turn_id: 't1', item: { type: 'UserMessage', id: 'u1', content: [{ type: 'text', text: '审查界面' }, { type: 'image', image_url: '不读取图片' }] } } }
  const [event] = transcriptEvents(row, 'root')
  assert.equal(event.type, 'user.message'); assert.equal(event.data.text, '审查界面'); assert.equal(event.data.attachments, 1)
  assert.deepEqual(transcriptEvents({ ...row, type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: '自动注入' }] } }, 'root'), [])
})

test('用户任务关联同轮原生派发与确认计划，轮次结束不冒充验收', () => {
  const events = [e('1', 'root', 'turn.started'), e('2', 'root', 'user.message', { messageId: 'u1', text: '审查任务面板' }), e('3', 'child', 'metadata', { parentId: 'root', name: '审核' }),
    call('spawn', 'spawn_agent', { message: '只读检查布局' }), output('spawn', { agent_id: 'child' }), call('plan', 'update_plan', { plan: [{ step: '核对布局', status: 'completed' }] }, 't1', 7), output('plan', { text: 'Plan updated' }, 't1', 8), e('9', 'root', 'assistant.final', { text: '代码检查通过，客户端待确认' }), e('10', 'root', 'turn.completed')]
  const before = JSON.stringify(events), snapshot = project(events, 'root', 12), task = snapshot.userTasks[0]
  assert.equal(task.title, '审查任务面板'); assert.equal(task.sourceId, 'u1'); assert.equal(task.state, 'responded')
  assert.equal(task.assignments[0].agentId, 'child'); assert.equal(task.assignments[0].title, '只读检查布局')
  assert.equal(task.plans[0].confirmed, true); assert.equal(task.plans[0].steps[0].status, 'completed')
  assert.equal(task.replies[0].text, '代码检查通过，客户端待确认'); assert.ok(task.messageIds.includes('root:spawn'))
  assert.equal(JSON.stringify(events), before, '阅读投影不得改写原始事件')
})

test('同轮多条输入及复用成员保留歧义，不按最近输入猜测结果归属', () => {
  const multi = project([e('1', 'root', 'turn.started'), e('2', 'root', 'user.message', { text: '需求甲' }), e('3', 'root', 'user.message', { text: '需求乙' }), call('p', 'update_plan', { plan: [{ step: '未知归属步骤', status: 'completed' }] }), output('p', { text: 'Plan updated' })], 'root', 10)
  assert.equal(multi.userTasks.length, 2); assert.ok(multi.userTasks.every(task => task.plans.length === 0 && task.state === 'unknown'))
  const events = [e('1', 'root', 'turn.started'), e('2', 'root', 'user.message', { text: '需求甲' }), e('3', 'child', 'metadata', { parentId: 'root' }), call('spawn', 'spawn_agent', { message: '甲' }), output('spawn', { agent_id: 'child' }), e('7', 'root', 'turn.completed'), e('8', 'root', 'turn.started', {}, 't2'), e('9', 'root', 'user.message', { text: '需求乙' }, 't2'), call('follow', 'followup_task', { target: 'child', message: '乙' }, 't2', 10), output('follow', { ok: true }, 't2', 11), e('12', 'child', 'turn.completed', { text: '无法仅凭成员身份分配的结果' }, 'c1')]
  const snapshot = project(events, 'root', 15)
  assert.equal(snapshot.userTasks[0].assignments[0].tool, 'followup_task')
  const result = snapshot.messages.find(message => message.tool === 'agent_result')
  assert.ok(snapshot.userTasks.every(task => !task.messageIds.includes(result.id)), '复用成员的输出不能按时间猜挂到最近任务')
})

test('团队计时取轮次并集，成员结束不重置，缺起点不补造', async () => {
  const { projectTiming } = await import('../src/timing.mjs')
  const events = [e('a', 'root', 'turn.started', {}, 'r', 100), e('b', 'child', 'turn.started', {}, 'c', 150), e('c', 'root', 'turn.completed', {}, 'r', 200)]
  const members = [{ id: 'root', state: 'completed', lastAt: 200 }, { id: 'child', state: 'running', lastAt: 150 }]
  assert.equal(projectTiming(events, members, 250).teamBusySince, 100)
  const closed = projectTiming([...events, e('d', 'child', 'turn.completed', {}, 'c', 300)], members.map(member => ({ ...member, state: 'completed' })), 350)
  assert.equal(closed.lastBusyDurationMs, 200); assert.equal(closed.teamBusySince, undefined)
  assert.equal(projectTiming([], [{ id: 'child', state: 'running', lastAt: 10 }], 20).teamBusySince, undefined)
  const reopened = [e('a', 'root', 'turn.started', {}, 'old', 10), e('b', 'root', 'turn.started', {}, 'new', 100), e('c', 'root', 'turn.completed', {}, 'new', 200)]
  assert.equal(projectTiming(reopened, [{ id: 'root', state: 'completed', lastAt: 200 }], 250).lastBusyDurationMs, 100, '不将历史缺失结束的轮次延伸到新轮次')
  assert.equal(projectTiming([e('a', 'root', 'turn.started', {}, 'old', 10)], [{ id: 'root', state: 'running', lastAt: 10 }], 130000).teamBusySince, undefined)
})

test('过期的未结束用户任务不冒充仍在执行，旧版结束正文仍可阅读', () => {
  const events = [e('1', 'root', 'turn.started'), e('2', 'root', 'user.message', { text: '核对任务状态' })]
  assert.equal(project(events, 'root', 10).userTasks[0].state, 'running')
  assert.equal(project(events, 'root', 130000).userTasks[0].state, 'unknown')
  assert.equal(project([...events, e('3', 'root', 'turn.completed')], 'root', 10).userTasks[0].state, 'unknown', '结束事件没有可读回复时不宣称已回复')
  const closed = project([...events, e('3', 'root', 'turn.completed', { text: '检查结果，客户端尚待验证' })], 'root', 10).userTasks[0]
  assert.equal(closed.replies[0].text, '检查结果，客户端尚待验证')
})
