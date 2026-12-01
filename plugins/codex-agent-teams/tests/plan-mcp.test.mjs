import test from 'node:test'
import assert from 'node:assert/strict'
import { modelSnapshot } from '../src/summary.mjs'

test('全团队有界摘要与精确任务、通信查询不夹带执行正文或其他任务', () => {
 const team = {
  sessionId: 'root', observedAt: 1, lastAt: 1, warnings: [],
  members: Array.from({ length: 200 }, (_, index) => ({ id: `agent-${index}`, name: '名字'.repeat(1000), path: '/root/a', state: 'running' })),
  tasks: [{ id: 'work', ownerId: 'agent-0', title: '历史审查', goal: '只读检查', constraints: '禁止修改', result: '真实结果' }, { id: 'other-work', ownerId: 'agent-1', result: '其他任务结果' }],
  messages: [{ id: 'message', sender: 'root', target: 'agent-0', tool: 'send_message', text: '原文'.repeat(6000), at: 1 }],
  plans: [], activities: [{ output: '不应进入模型的执行日志'.repeat(30000) }], history: [{ detail: '不应进入模型的历史' }],
 }
 const summary = modelSnapshot(team)
 assert.ok(JSON.stringify(summary).length <= 12000)
 assert.ok(summary.omitted.members > 0)
 assert.equal(summary.activities, undefined)
 assert.doesNotMatch(JSON.stringify(summary), /不应进入模型|其他任务结果|原文/)
 const task = modelSnapshot(team, { workId: 'work' })
 assert.equal(task.tasks[0].constraints, '禁止修改')
 assert.equal(task.tasks[0].result, '真实结果')
 assert.deepEqual(task.members.map(member => member.id), ['agent-0'])
 assert.deepEqual(task.messages, [])
 assert.doesNotMatch(JSON.stringify(task), /other-work|不应进入模型/)
 const message = modelSnapshot(team, { messageId: 'message' })
 assert.equal(message.messages[0].text.length, 4000)
 assert.ok(message.truncatedFields.includes('message:text'))
 assert.ok(JSON.stringify(message).length < 12000)
 assert.throws(() => modelSnapshot(team, { workId: 'missing' }), /未找到/)
})
