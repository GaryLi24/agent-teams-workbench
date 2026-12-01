import test from 'node:test'
import assert from 'node:assert/strict'
import { presentGoals, referencedTaskIds } from '../goals.mjs'

const root = 'root-session'
const at = hour => 1_790_000_000_000 + hour * 3_600_000
let seq = 0
const event = (type, data, hour, extra = {}) => ({ type, seq: seq++, time: at(hour), data, ...extra })
const turnStart = (turn, hour) => event('turn/start', { turn }, hour)
const turnEnd = (turn, hour) => event('turn/end', { turn, reason: { kind: 'completed' } }, hour)
const user = (id, text, hour, source = 'user') => event('user/message', { id, role: 'user', source: { kind: source }, content: [{ type: 'text', text }] }, hour)
const assistant = (content, hour) => event('assistant/message', { message: { role: 'assistant', content } }, hour)
const reply = (text, hour) => assistant([{ type: 'text', text }], hour)
const ended = (turn, kind, hour) => event('turn/end', { turn, reason: { kind } }, hour)
const compaction = hour => event('compaction/end', {}, hour)
const create = (turn, subject, hour, extra = {}) => event('tool/call', { turn, step: 1, callId: `call-${seq}`, name: 'team_task_create', arguments: JSON.stringify({ subject, description: `${subject} 说明`, ...extra }) }, hour)
const task = (id, revision, subject, status, hour, extra = {}) => event('team/task', { version: 2, teamId: root, task: { id, revision, subject, description: '', status, blockedBy: [], writeScopes: [], ...extra } }, hour)
const viewTask = (id, subject, status = 'in_progress', extra = {}) => ({ id, revision: 2, subject, description: '', status, blockedBy: [], writeScopes: [], ready: true, writeScopeWarnings: [], ...extra })
const reset = () => { seq = 0 }

test('同轮两个任务都归到该轮指令，并保留首次/最近时间', () => {
  reset()
  const events = [
    turnStart(1, 0), user('m1', '把插件盘点清楚', 0.01),
    create(1, '盘点 plugins 目录', 0.02), create(1, '汇总 Git 现状', 0.03),
    task('t1', 1, '盘点 plugins 目录', 'pending', 0.04), task('t2', 1, '汇总 Git 现状', 'pending', 0.05),
    task('t1', 2, '盘点 plugins 目录', 'in_progress', 0.06), turnEnd(1, 0.07),
  ]
  const goals = presentGoals(root, [viewTask('t1', '盘点 plugins 目录', 'in_progress'), viewTask('t2', '汇总 Git 现状', 'completed')], events)
  assert.equal(goals.instructions.length, 1)
  assert.equal(goals.instructions[0].text, '把插件盘点清楚')
  assert.deepEqual(goals.instructions[0].tasks.map(row => row.id), ['t1', 't2'])
  assert.deepEqual(goals.instructions[0].tasks.map(row => row.confidence), ['tool', 'tool'])
  assert.equal(goals.instructions[0].tasks[0].firstSeenAt, at(0.04))
  assert.equal(goals.instructions[0].tasks[0].updatedAt, at(0.06), '只保留最近一次 revision 时间')
  assert.equal(goals.unattributed.length, 0)
  assert.equal(goals.readability, 'full')
})

test('同轮同名 subject 的创建调用有歧义时降级为时间窗归组', () => {
  reset()
  const events = [
    turnStart(1, 0), user('m1', '做两件同样的事', 0.01),
    create(1, '同名任务', 0.02), create(1, '同名任务', 0.03),
    task('t1', 1, '同名任务', 'pending', 0.04), task('t2', 1, '同名任务', 'pending', 0.05), turnEnd(1, 0.06),
  ]
  const goals = presentGoals(root, [viewTask('t1', '同名任务', 'pending'), viewTask('t2', '同名任务', 'pending')], events)
  assert.deepEqual(goals.instructions[0].tasks.map(row => row.confidence), ['window', 'window'])
})

test('后台轮次的任务保持未归属，不能按最近消息猜来源', () => {
  reset()
  const events = [
    turnStart(1, 0), user('m1', '先实现加载态', 0.01), create(1, '实现加载态', 0.02), task('t1', 1, '实现加载态', 'pending', 0.03), turnEnd(1, 0.04),
    turnStart(2, 1), create(2, '补充独立复验', 1.01), task('t2', 1, '补充独立复验', 'pending', 1.02), turnEnd(2, 1.03),
  ]
  const goals = presentGoals(root, [viewTask('t1', '实现加载态'), viewTask('t2', '补充独立复验')], events)
  assert.equal(goals.instructions.length, 1, '没有用户消息的轮次不产生指令行')
  const rows = goals.instructions[0].tasks
  assert.deepEqual(rows.map(row => [row.id, row.confidence]), [['t1', 'tool']])
  assert.deepEqual(goals.unattributed.map(row => [row.id, row.confidence]), [['t2', 'none']])
})

test('成员后台创建的任务（落在所有 turn 之外）进入未归属分组', () => {
  reset()
  const events = [
    turnStart(1, 0), user('m1', '整理任务', 0.01), create(1, '整理任务', 0.02), task('t1', 1, '整理任务', 'pending', 0.03), turnEnd(1, 0.04),
    task('t2', 1, '成员自己登记的任务', 'pending', 5.0),
  ]
  const goals = presentGoals(root, [viewTask('t1', '整理任务'), viewTask('t2', '成员自己登记的任务', 'pending')], events)
  assert.deepEqual(goals.instructions[0].tasks.map(row => row.id), ['t1'])
  assert.deepEqual(goals.unattributed.map(row => [row.id, row.confidence]), [['t2', 'none']])
})

test('读不到用户指令时如实降级，任务按登记时间列出且不编造标题', () => {
  reset()
  const events = [
    turnStart(1, 0), user('m1', '自动续跑提醒', 0.01, 'goal'), user('m2', '成员消息', 0.02, 'agent-message'),
    task('t1', 1, '真实任务标题', 'pending', 0.03), turnEnd(1, 0.04),
  ]
  const goals = presentGoals(root, [viewTask('t1', '真实任务标题', 'pending')], events)
  assert.equal(goals.readability, 'no-instructions')
  assert.equal(goals.instructions.length, 0, 'goal／agent-message 来源不得当作指令')
  assert.deepEqual(goals.unattributed.map(row => row.subject), ['真实任务标题'])
})

test('删除态任务不计入，legacy 版本事件直接报错，任务与投影不被改写', () => {
  reset()
  const events = [
    turnStart(1, 0), user('m1', '清理任务', 0.01), create(1, '保留任务', 0.02), create(1, '删除任务', 0.03),
    task('t1', 1, '保留任务', 'pending', 0.04), task('t2', 1, '删除任务', 'pending', 0.05), turnEnd(1, 0.06),
  ]
  const tasks = [viewTask('t1', '保留任务', 'in_progress'), { ...viewTask('t2', '删除任务'), status: 'deleted' }]
  const before = structuredClone(tasks)
  const goals = presentGoals(root, tasks, events)
  assert.deepEqual(tasks, before, '不得改写官方投影任务')
  assert.deepEqual(goals.instructions[0].tasks.map(row => row.id), ['t1'])
  assert.deepEqual(goals.unattributed, [])
  assert.throws(() => presentGoals(root, [], [event('team/task', { version: 1, teamId: root, task: { id: 'x', revision: 1, subject: 'x', status: 'pending' } }, 1)]), { code: 'TEAM_EVENT_VERSION' })
})

test('超过 30 条仍下发全部根指令，页面负责分批展示', () => {
  reset()
  const events = []
  // 最早一条指令带任务，必须保留，不能因上限被截断。
  events.push(turnStart(1, 0), user('m0', '第 1 条指令', 0.01), create(1, '最早的任务', 0.02), task('t-old', 1, '最早的任务', 'pending', 0.03), turnEnd(1, 0.04))
  for (let index = 1; index < 34; index += 1) {
    events.push(turnStart(index + 1, index), user(`m${index}`, `第 ${index + 1} 条指令`, index + 0.1), turnEnd(index + 1, index + 0.2))
  }
  const goals = presentGoals(root, [viewTask('t-old', '最早的任务', 'pending')], events)
  assert.equal(goals.omittedInstructions, 0)
  assert.equal(goals.instructions.length, 34, '全部根指令下发，由页面分批展示')
  const owner = goals.instructions.find(goal => goal.tasks.length > 0)
  assert.equal(owner.id, 'm0', '带任务的旧指令仍挂在原指令下')
})

test('900 字原文完整保留，非法 arguments JSON 不抛错、同轮唯一匹配', () => {
  reset()
  const long = '长'.repeat(900)
  const events = [
    turnStart(1, 0), user('m1', long, 0.01),
    event('tool/call', { turn: 1, step: 1, callId: 'bad', name: 'team_task_create', arguments: '{broken' }, 0.02),
    create(1, '唯一匹配任务', 0.03), task('t1', 1, '唯一匹配任务', 'pending', 0.04), turnEnd(1, 0.05),
  ]
  const goals = presentGoals(root, [viewTask('t1', '唯一匹配任务', 'pending')], events)
  const instruction = goals.instructions[0]
  assert.equal(instruction.text.length, 900)
  assert.equal(instruction.textLength, 900)
  assert.equal(instruction.truncated, false)
  assert.equal(instruction.tasks[0].confidence, 'tool')
})

test('完成时间与流转只用真实 team/task 事件，重开后不沿用旧完成时间', () => {
  reset()
  const events = [
    turnStart(1, 0), user('m1', '实现详情', 0.01), create(1, '实现详情', 0.02),
    task('t1', 1, '实现详情', 'pending', 0.03), task('t1', 2, '实现详情', 'in_progress', 0.04),
    task('t1', 3, '实现详情', 'completed', 0.05), turnEnd(1, 0.06),
  ]
  const goal = presentGoals(root, [viewTask('t1', '实现详情', 'completed')], events).instructions[0]
  assert.equal(goal.tasks[0].completedAt, at(0.05))
  assert.deepEqual(goal.tasks[0].transitions.map(step => step.status), ['pending', 'in_progress', 'completed'])
  assert.deepEqual(goal.completion, {
    status: 'completed', basis: 'tasks', completedAt: at(0.05), durationMs: at(0.05) - at(0.01),
  })
  // 重开：completed → in_progress，完成时间与状态必须回退，不能沿用旧值。
  events.push(task('t1', 4, '实现详情', 'in_progress', 0.07))
  const reopened = presentGoals(root, [viewTask('t1', '实现详情', 'in_progress')], events).instructions[0]
  assert.equal(reopened.completion.status, 'running')
  assert.equal(reopened.tasks[0].completedAt, undefined)
  assert.deepEqual(reopened.tasks[0].transitions.map(step => step.status), ['pending', 'in_progress', 'completed', 'in_progress'])
})

test('无任务卡时按真实 turn 结束判定，未闭合与缺失记录都不猜完成', () => {
  reset()
  const completed = [turnStart(1, 0), user('m1', '纯问答', 0.01), turnEnd(1, 0.05)]
  assert.deepEqual(presentGoals(root, [], completed).instructions[0].completion, {
    status: 'responded', basis: 'turn', completedAt: at(0.05), durationMs: at(0.05) - at(0.01), turnEndKind: 'completed',
  })
  const open = [turnStart(1, 0), user('m1', '纯问答', 0.01)]
  assert.deepEqual(presentGoals(root, [], open).instructions[0].completion, { status: 'running', basis: 'turn' })
  const failed = [turnStart(1, 0), user('m1', '纯问答', 0.01), event('turn/end', { turn: 1, reason: { kind: 'error' } }, 0.05)]
  const failure = presentGoals(root, [], failed).instructions[0].completion
  assert.equal(failure.status, 'failed')
  assert.equal(failure.turnEndKind, 'error')
  assert.equal(failure.completedAt, at(0.05))
  const unknown = [user('m1', '轮次开始前', 0.01)]
  assert.deepEqual(presentGoals(root, [], unknown).instructions[0].completion, { status: 'unknown', basis: 'none' })
})

test('指令缺少可信下发时间时保留完成时间但不计算耗时，不用 0 冒充', () => {
  reset()
  const missing = { ...user('m1', '时间缺失', 0.01), time: 0 }
  const events = [
    turnStart(1, 0), missing, create(1, '缺失时间任务', 0.02),
    task('t1', 1, '缺失时间任务', 'completed', 0.03), turnEnd(1, 0.04),
  ]
  const goal = presentGoals(root, [viewTask('t1', '缺失时间任务', 'completed')], events).instructions[0]
  assert.equal(goal.sentAt, 0)
  assert.equal(goal.completion.completedAt, at(0.03))
  assert.equal(goal.completion.durationMs, undefined)
})

// ---- 成员直派指令（0.1.140） ----
const member = (id, status = 'inactive', extra = {}) => ({ id, name: id, role: 'teammate', status, subagentMode: 'continuable', diagnostics: [], ...extra })
const childEvent = (type, seq, time, data) => ({ type, seq, time, data })
const observationOf = (sessionId, records, extra = {}) => ({ sessionId, type: 'snapshot', hasMore: false, ownFrom: 0, records: records.map(event => ({ type: 'event', event })), projections: { values: {} }, ...extra })
const directUser = (id, text, seq, time) => childEvent('user/message', seq, time, { id, role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text }] })
const childTurn = (kind, seq, time, turn) => childEvent(`turn/${kind}`, seq, time, kind === 'start' ? { turn } : { turn, reason: { kind: 'completed' } })
const childTurnEnd = (seq, time, turn, reason) => childEvent('turn/end', seq, time, { turn, reason })

test('直派指令按成员自身的真实轮次判定状态并计入指令总数', () => {
  reset()
  const records = [
    childTurn('start', 1, 1000, 1),
    directUser('m1', '看一下这个页面的交互', 2, 1100),
    childTurnEnd(3, 5000, 1, { kind: 'completed' }),
    childTurn('start', 4, 6000, 2),
    directUser('m2', '再跑一次', 5, 6100),
  ]
  const goals = presentGoals(root, [], [], [observationOf('dev', records)], [member('dev', 'running')])
  assert.equal(goals.instructions.length, 2)
  assert.equal(goals.instructions[0].kind, 'direct')
  assert.equal(goals.instructions[0].memberName, 'dev')
  assert.equal(goals.instructions[0].text, '再跑一次', '按 sentAt 倒序，稳定不重排')
  assert.equal(goals.instructions[0].completion.status, 'running')
  assert.equal(goals.instructions[0].completion.basis, 'turn')
  assert.equal(goals.instructions[1].completion.status, 'responded')
  assert.equal(goals.instructions[1].completion.completedAt, 5000)
  assert.deepEqual(goals.counts, { instructions: 2, completed: 0 })
  assert.equal(goals.instructions[1].tasks.length, 0, '直派不伪造任务卡')
})

test('直派排除任务板派发模板，失败保留真实 reason，未闭合按成员真实状态', () => {
  reset()
  const templates = [
    directUser('t1', ['请执行我从任务板直接交给你的任务。', JSON.stringify({ task_id: 'task-1', expected_revision: 1, owner: 'dev', subject: '检查', description: '检查', blocked_by: [], write_scopes: [] }), '任务已通过官方任务板登记给你。实质执行前用 team_task_get 核对'].join('\n'), 1, 1000),
  ]
  const excluded = presentGoals(root, [], [], [observationOf('dev', templates)], [member('dev', 'running')])
  assert.equal(excluded.instructions.length, 0)
  assert.deepEqual(excluded.counts, { instructions: 0, completed: 0 })
  assert.equal(excluded.readability, 'no-instructions')

  const failed = presentGoals(root, [], [], [observationOf('dev', [
    childTurn('start', 1, 1000, 1),
    directUser('m1', '改一下颜色', 2, 1100),
    childTurnEnd(3, 4000, 1, { kind: 'error' }),
  ])], [member('dev', 'idle')])
  assert.equal(failed.instructions[0].completion.status, 'failed')
  assert.equal(failed.instructions[0].completion.turnEndKind, 'error')

  const idleUnknown = presentGoals(root, [], [], [observationOf('dev', [directUser('m1', '只问一句', 1, 1000)])], [member('dev', 'idle')])
  assert.equal(idleUnknown.instructions[0].completion.status, 'unknown')
  assert.equal(idleUnknown.instructions[0].completion.basis, 'none', '窗口内未见 turn 记录时明确 unknown')
})

test('已读取直派全部可查，窗口截断与未读成员如实标注', () => {
  reset()
  const records = Array.from({ length: 12 }, (_, index) => directUser(`m${index}`, `第 ${index + 1} 条直派`, index * 2 + 1, 1000 + index * 100))
  const goals = presentGoals(root, [], [], [observationOf('dev', records, { hasMore: true })], [member('dev', 'idle'), member('missing', 'idle')])
  assert.equal(goals.instructions.length, 12, '已读到的直派不在数据层静默截断')
  assert.equal(goals.directOmitted, undefined)
  assert.equal(goals.windowNote, true, '成员会话窗口被截断时给出说明')
  assert.equal(goals.membersUnread, 1, '未读取到记录的续作成员单独计数')
  assert.equal(goals.counts.instructions, 12, '计数覆盖全部直派，不受展示上限影响')
})

test('根指令上限之外仍计入总数，直派与根指令合并按时间排序且不改写输入', () => {
  reset()
  const events = []
  for (let index = 0; index < 34; index += 1) {
    events.push(turnStart(index + 1, index), user(`m${index}`, `第 ${index + 1} 条指令`, index + 0.1), turnEnd(index + 1, index + 0.2))
  }
  const records = [directUser('d1', '顺带看一下日志', 1, at(40))]
  const beforeEvents = structuredClone(events)
  const beforeRecords = structuredClone(records)
  const goals = presentGoals(root, [], events, [observationOf('dev', records)], [member('dev', 'idle')])
  assert.equal(goals.instructions.length, 35, '34 条根指令 + 1 条直派')
  assert.equal(goals.instructions[0].kind, 'direct', '最新时间的直派排在最前')
  assert.equal(goals.omittedInstructions, 0)
  assert.equal(goals.counts.instructions, 35, '根指令 34 条 + 直派 1 条都计入总数')
  assert.deepEqual(events, beforeEvents, '不得改写根事件')
  assert.deepEqual(records, beforeRecords, '不得改写成员记录')
})

// ---- 0.1.154 指令回答归属 ----
test('回答取窗口内 seq 最大且文本非空的 assistant；非 user 消息不切开窗口', () => {
  reset()
  const events = [
    turnStart(1, 0), user('m1', '第一件', 0.01), reply('中间进度', 0.02),
    user('m2', '子成员完成通知', 0.03, 'agent-message'), reply('最终回答一', 0.04), ended(1, 'completed', 0.05),
    turnStart(2, 1), user('m3', '第二件', 1.01), reply('回答二', 1.02), ended(2, 'completed', 1.03),
  ]
  const goals = presentGoals(root, [], events)
  const byId = Object.fromEntries(goals.instructions.map(goal => [goal.id, goal]))
  assert.equal(byId.m1.answer.status, 'replied')
  assert.equal(byId.m1.answer.text, '最终回答一', 'agent-message 不切窗口，取窗口内最后一条')
  assert.equal(byId.m3.answer.text, '回答二')
  assert.equal(byId.m1.answer.turnEndKind, 'completed')
})

test('忽略 reasoning、tool-call 与空 text；多 text 块按换行拼接', () => {
  reset()
  const events = [
    turnStart(1, 0), user('m1', '看结果', 0.01),
    assistant([{ type: 'reasoning', text: '内部思考' }, { type: 'tool-call', name: 'x' }, { type: 'text', text: '   ' }], 0.02),
    assistant([{ type: 'text', text: ' 第一段 ' }, { type: 'text', text: '第二段 ' }], 0.03),
    ended(1, 'completed', 0.04),
  ]
  const goal = presentGoals(root, [], events).instructions[0]
  assert.equal(goal.answer.status, 'replied')
  assert.equal(goal.answer.text, '第一段 \n第二段')
  assert.equal(goal.answer.text.includes('内部思考') || goal.answer.text.includes('tool-call'), false)
})

test('跨 turn 与子 Agent 完成通知：回答仍归属当前指令窗口', () => {
  reset()
  const events = [
    turnStart(1, 0), user('m1', '并行做三件事', 0.01), reply('我先安排成员', 0.02), ended(1, 'completed', 0.03),
    user('m2', '子成员已汇合', 1.0, 'subagent-settled'),
    turnStart(2, 1.1), reply('全部完成，结果如下', 1.2), ended(2, 'completed', 1.3),
  ]
  const goals = presentGoals(root, [], events)
  assert.equal(goals.instructions.length, 1, '子成员通知不产生指令')
  assert.equal(goals.instructions[0].answer.text, '全部完成，结果如下')
  assert.equal(goals.instructions[0].answer.turn, 2)
})

test('无回答时按事实区分 waiting / none / unavailable', () => {
  reset()
  const open = [turnStart(1, 0), user('m1', '还在跑', 0.01)]
  assert.equal(presentGoals(root, [], open).instructions[0].answer.status, 'waiting')
  reset()
  const closed = [turnStart(1, 0), user('m1', '没有回答', 0.01), ended(1, 'completed', 0.02)]
  assert.equal(presentGoals(root, [], closed).instructions[0].answer.status, 'none')
  reset()
  const compacted = [turnStart(1, 0), user('m1', '旧历史', 0.01), compaction(0.02), ended(1, 'completed', 0.03)]
  assert.equal(presentGoals(root, [], compacted).instructions[0].answer.status, 'unavailable')
})

test('非 completed 的 turn 结束原因映射 incomplete 并保留原 kind', () => {
  for (const kind of ['error', 'aborted', 'interrupted', 'forked', 'max-tokens', 'blocked', 'unknown', undefined]) {
    reset()
    const events = [turnStart(1, 0), user('m1', '执行', 0.01), reply('部分输出', 0.02),
      kind === undefined ? event('turn/end', { turn: 1, reason: {} }, 0.03) : ended(1, kind, 0.03)]
    const answer = presentGoals(root, [], events).instructions[0].answer
    assert.equal(answer.status, 'incomplete', `${kind} 不冒充已回复`)
    assert.equal(answer.turnEndKind, kind ?? 'unknown', '保留官方原值；缺失原因记为 unknown，文案由 UI 中性映射')
  }
})

test('单条上限 8000 与总预算 120000：超限标 truncated 且不改正文', () => {
  reset()
  const long = '字'.repeat(9000)
  const single = presentGoals(root, [], [turnStart(1, 0), user('m1', '长回答', 0.01), reply(long, 0.02), ended(1, 'completed', 0.03)]).instructions[0].answer
  assert.equal(single.text.length, 8000)
  assert.equal(single.textLength, 9000)
  assert.equal(single.truncated, true)
  assert.equal(single.text, long.slice(0, 8000), '不改写正文，只截断')

  reset()
  const events = []
  for (let i = 1; i <= 20; i += 1) {
    events.push(turnStart(i, i), user(`m${i}`, `指令 ${i}`, i + 0.01), reply(String(i).padStart(2, '0').repeat(3500), i + 0.02), ended(i, 'completed', i + 0.03))
  }
  const goals = presentGoals(root, [], events)
  const oldest = goals.instructions.at(-1), newest = goals.instructions[0]
  assert.equal(oldest.answer.text, '', '超出总预算的最旧回答丢弃正文')
  assert.equal(oldest.answer.truncated, true)
  assert.ok(oldest.answer.textLength > 0)
  assert.ok(newest.answer.text.length > 0, '最新回答优先保留')
})

test('直派指令不产生根回答，派生不修改输入事件/任务', () => {
  reset()
  const events = [turnStart(1, 0), user('m1', '主控指令', 0.01), reply('根回答', 0.02), ended(1, 'completed', 0.03)]
  const tasks = [viewTask('t1', '任务')]
  const snapshot = JSON.stringify({ events, tasks })
  const observations = [{ sessionId: 'dev', records: [
    { event: event('user/message', { id: 'd1', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '直接做这个' }] }, 2.0) },
    { event: turnStart(2, 2.1) }, { event: turnEnd(2, 2.2) },
  ] }]
  const goals = presentGoals(root, tasks, events, observations, [{ id: 'dev', name: 'developer', role: 'teammate', subagentMode: 'continuable', status: 'inactive' }])
  const direct = goals.instructions.find(goal => goal.kind === 'direct')
  assert.ok(direct, '直派指令仍展示')
  assert.equal('answer' in direct, false, '成员回复不塞进根回答')
  assert.ok(goals.instructions.find(goal => goal.kind === 'root').answer.text === '根回答')
  assert.equal(JSON.stringify({ events, tasks }), snapshot, '派生只读')
})

test('候选 turn 仍 open 时状态为 running，不冒充已回复', () => {
  reset()
  const events = [turnStart(1, 0), user('m1', '持续输出', 0.01), reply('当前已有内容', 0.02)]
  const answer = presentGoals(root, [], events).instructions[0].answer
  assert.equal(answer.status, 'running')
  assert.equal(answer.text, '当前已有内容')
  assert.equal(answer.turn, 1)
  assert.equal(answer.turnEndKind, undefined)
})

test('总预算严格最新优先：较新回答截到剩余额度后，更旧回答一律省略', () => {
  reset()
  const sizes = [3000, 8000, 2000, ...Array.from({ length: 14 }, () => 8000)]
  const events = []
  sizes.forEach((size, index) => {
    const turn = index + 1, hour = index + 1
    events.push(turnStart(turn, hour), user(`m${turn}`, `指令 ${turn}`, hour + 0.01), reply('字'.repeat(size), hour + 0.02), ended(turn, 'completed', hour + 0.03))
  })
  const goals = presentGoals(root, [], events)
  const answers = goals.instructions.map(goal => goal.answer)
  assert.equal(answers.length, 17)
  for (let index = 0; index < 14; index += 1) assert.equal(answers[index].text.length, 8000, '最新 14 条完整收录')
  assert.equal(answers[14].text.length, 2000, '随后 2000 字完整收录')
  assert.equal(answers[15].text.length, 6000, '边界回答被截到剩余 6000，而不是整体丢弃')
  assert.equal(answers[15].textLength, 8000)
  assert.equal(answers[15].truncated, true)
  assert.equal(answers[16].text, '', '其后最旧回答一律省略，不再回头寻找小回答')
  assert.equal(answers[16].textLength, 3000)
  assert.equal(answers[16].truncated, true)
  // 不允许出现“较新省略、更旧却仍展示”的顺序反转。
  let exhausted = false
  for (const answer of answers) {
    if (answer.text === '' && answer.truncated) exhausted = true
    else assert.equal(exhausted, false, '一旦预算耗尽，更旧回答不得再展示')
  }
})

test('剩余预算不足时截到剩余额度本身（可为 0）', () => {
  reset()
  // 事件按时间从旧到新构造：最旧 100、1000、7500，再最近 14×8000。
  const sizes = [100, 1000, 7500, ...Array.from({ length: 14 }, () => 8000)]
  const events = []
  sizes.forEach((size, index) => {
    const turn = index + 1, hour = index + 1
    events.push(turnStart(turn, hour), user(`m${turn}`, `指令 ${turn}`, hour + 0.01), reply('字'.repeat(size), hour + 0.02), ended(turn, 'completed', hour + 0.03))
  })
  const answers = presentGoals(root, [], events).instructions.map(goal => goal.answer)
  assert.equal(answers[15].text.length, 500, '剩余 500 字，截到 500 而不是整体丢弃')
  assert.equal(answers[15].textLength, 1000)
  assert.equal(answers[15].truncated, true)
  assert.equal(answers[16].text, '', '之后的更旧回答不再尝试')
})


test('后一轮失败不污染直派；缺 start 的窗口保持未知，同轮 steer 只说明共同答复结束', () => {
  const records = [childTurn('start', 1, 1000, 1), directUser('a', '第一条', 2, 1100), childTurnEnd(3, 2000, 1, { kind: 'completed' }),
    childTurn('start', 4, 3000, 2), directUser('b', '第二条', 5, 3100), directUser('c', '同轮补充', 6, 3200), childTurnEnd(7, 4000, 2, { kind: 'error' })]
  const goals = presentGoals(root, [], [], [observationOf('dev', records)], [member('dev')])
  const byText = Object.fromEntries(goals.instructions.map(goal => [goal.text, goal]))
  assert.equal(byText['第一条'].completion.status, 'responded')
  assert.equal(byText['第一条'].completion.completedAt, 2000)
  assert.equal(byText['第二条'].completion.status, 'failed')
  assert.equal(byText['同轮补充'].completion.status, 'failed')
  const partial = presentGoals(root, [], [], [observationOf('dev', records.slice(1), { hasMore: true })], [member('dev')])
  assert.equal(partial.instructions.find(goal => goal.text === '第一条').completion.status, 'unknown')
  const quoted = presentGoals(root, [], [], [observationOf('dev', [directUser('quote', '分析“请执行我从任务板直接交给你的任务。”这句话', 1, 1000)])], [member('dev')])
  assert.equal(quoted.instructions.length, 1)
})

test('多条同轮输入不强行归属；明确来源 ID 可跨后台轮次追溯；来源不存在不能生效', () => {
  reset()
  const events = [turnStart(1, 0), user('m1', '第一件事', .01), user('m2', '第二件事', .02), create(1, '有歧义', .03), task('t1', 1, '有歧义', 'completed', .04), turnEnd(1,.05),
    turnStart(2,1), create(2, '明确引用', 1.01), task('t2',1,'明确引用','completed',1.02), turnEnd(2,1.03)]
  const goals = presentGoals(root, [viewTask('t1','有歧义','completed'), viewTask('t2','明确引用','completed',{description:'来源指令：m1'})], events)
  assert.deepEqual(goals.unattributed.map(task => task.id), ['t1'])
  assert.equal(goals.instructions.find(goal => goal.id === 'm1').tasks[0].confidence, 'source')
  assert.equal(presentGoals(root, [viewTask('t2','明确引用','completed',{description:'来源指令：missing'})], events).unattributed.length, 1)
})

test('延迟回报优先按明确任务引用关联；时间窗口仅为位置证据，不冒充最终答案', () => {
  reset()
  const events = [turnStart(1,0), user('m1','做第一件',.01), create(1,'第一件',.02), task('task-1',1,'第一件','pending',.03), reply('已经派发',.04), turnEnd(1,.05),
    turnStart(2,1), user('m2','做第二件',1.01), reply('task-1 已实现，仍待客户端验证',1.02), turnEnd(2,1.03)]
  const goals = presentGoals(root,[viewTask('task-1','第一件')],events)
  const first = goals.instructions.find(goal => goal.id === 'm1')
  assert.equal(first.answer.text,'task-1 已实现，仍待客户端验证')
  assert.equal(first.answer.basis,'task-reference')
  assert.equal(goals.instructions.find(goal => goal.id === 'm2').answer.basis,'window')
})

test('通信仅按完整任务 ID 关联，不把 task-10 当成 task-1，也不按标题或成员推断', () => {
  const tasks = [viewTask('task-1','计时'), viewTask('task-10','冒烟')]
  assert.deepEqual(referencedTaskIds([{type:'text',text:'task-10已检查完成；提及计时不代表 task-1suffix'}],tasks), ['task-10'])
  assert.deepEqual(referencedTaskIds([{type:'text',text:'{"task_id":"task-1"}'}],tasks), ['task-1'])
  assert.deepEqual(referencedTaskIds([{type:'text',text:'计时交给 developer'}],tasks), [])
})

test('时间窗之外未选中的主控回复仍保留可检索来源，直派成员保留自己的真实回答', () => {
  reset()
  const events = [turnStart(1, 0), user('u1', '处理面板', .01), reply('先派发成员', .02), turnEnd(1, .03),
    turnStart(2, 1), user('u2', '再处理灯光', 1.01), reply('面板已有结果，代码检查通过，页面待验收', 1.02), reply('灯光还在处理', 1.03), turnEnd(2, 1.04)]
  const child = { id: 'child', name: 'dev', role: 'teammate', subagentMode: 'continuable', status: 'inactive' }
  const childEvents = [turnStart(3, 2), user('direct-1', '修复成员对话', 2.01), reply('成员对话已修复，真实客户端尚未验证', 2.02), turnEnd(3, 2.03)]
  const observation = { sessionId: 'child', records: childEvents.map(event => ({ type: 'event', event })) }
  const goals = presentGoals(root, [], events, [observation], [child])
  assert.equal(goals.replies.length, 1)
  assert.match(goals.replies[0].text, /面板已有结果/)
  assert.equal(goals.replies[0].status, 'replied')
  assert.equal(goals.instructions.find(goal => goal.kind === 'direct').answer.text, '成员对话已修复，真实客户端尚未验证')
  assert.equal(goals.instructions.find(goal => goal.kind === 'direct').completion.status, 'responded')
  assert.ok(goals.instructions.reduce((sum, goal) => sum + (goal.answer?.text?.length ?? 0), 0) + goals.replies.reduce((sum, reply) => sum + reply.text.length, 0) <= 120000)
})
