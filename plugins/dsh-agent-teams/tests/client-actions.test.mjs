import assert from 'node:assert/strict'
import { test } from 'node:test'
import { automaticSubagentView, createActions, mergeSubagentMembers } from '../client-actions.mjs'

test('把 Session Controller 目录中的通用子 Agent 合并为只读成员，并跳过官方已登记成员', () => {
  const view = { members: [{ id: 'team-child', name: '官方成员', role: 'teammate', status: 'inactive', diagnostics: [] }], tasks: [], messages: [] }
  const merged = mergeSubagentMembers(view, [
    { id: 'team-child', createdAt: 1, mode: 'continuable', label: '官方成员' },
    { id: 'auto-child', createdAt: 2, mode: 'one-shot', label: '执行 pline 交付阶段' },
    { id: 'external', createdAt: 3, mode: 'external' },
    { id: 'unknown', createdAt: 4, mode: 'unknown' },
  ], { 'auto-child': { running: true } })
  assert.equal(merged.members.length, 2)
  assert.deepEqual(merged.members[1], {
    id: 'auto-child', name: 'auto-child', role: 'teammate', status: 'running',
    description: '自动子 Agent：执行 pline 交付阶段', diagnostics: [], source: 'subagent', subagentMode: 'one-shot',
  })
})

test('成员和通信保留 Host 同次采集结果，不再用客户端空通信回退覆盖', async () => {
  const message = { id: 'root:m1', senderName: '自动成员', targetName: 'Lead', status: 'recorded' }
  const view = automaticSubagentView('root', [{ id: 'auto', mode: 'continuable', label: '自动成员' }])
  view.messages.push(message)
  const actions = createActions({ sessions: { subagentAddress: () => undefined } }, async url => {
    assert.equal(url, '/gary-agent-teams/view?session=root')
    return { ok: true, json: async () => ({ ok: true, value: view }) }
  })
  const result = await actions.load('root')
  assert.equal(result.value.readOnly, 'automatic-subagents')
  assert.equal(result.value.members.length, 2)
  assert.deepEqual(result.value.messages, [message])
})

test('通信读取失败保留真实错误，不伪装成零条通信', async () => {
  const result = { ok: false, error: { code: 'GARY_TEAM_DISABLED', message: '官方团队未启用' } }
  const actions = createActions({ sessions: { subagentAddress: () => undefined } }, async () => ({ ok: true, json: async () => result }))
  assert.deepEqual(await actions.load('root'), result)
})

test('增量订阅只使用已保留根会话，历史不主动触发，释放后不再通知', () => {
  let callback
  let notifications = 0
  let snapshot = { entries: [], change: { kind: 'replace' } }
  const actions = createActions({ sessions: { subagentAddress: () => undefined, binding(id) {
    assert.equal(id, 'root')
    return { session: { getSnapshot: () => ({}) }, eventSource: { getSnapshot: () => snapshot,
      subscribe(listener) { callback = listener; return () => { callback = null } } } }
  } } })
  const dispose = actions.subscribeView('root', () => notifications++)
  assert.equal(notifications, 0)
  snapshot = { entries: [], change: { kind: 'append', entries: [{ type: 'event', event: { type: 'team/task' } }] } }
  callback()
  callback()
  assert.equal(notifications, 1)
  snapshot = { entries: [], change: { kind: 'append', entries: [{ type: 'event', event: { type: 'agent/inbox/spliced' } }] } }
  callback()
  assert.equal(notifications, 2)
  dispose()
  assert.equal(callback, null)
})

test('团队任务桥接指向 Lead；CAS 版本、原错误码不被改写', async () => {
  const calls = []
  const actions = createActions({ sessions: { subagentAddress: id => id === 'root' ? undefined : ({ parentSessionId: 'root' }) } }, async (url, options) => {
    calls.push({ url, options })
    return { ok: true, json: async () => ({ ok: false, error: { code: 'TEAM_TASK_STALE_REVISION', message: '真实错误' } }) }
  })
  const result = await actions.updateTask('child', { taskId: 'task-1', expectedRevision: 4, action: 'complete' })
  assert.equal(calls[0].url, '/gary-agent-teams/update?session=root')
  assert.equal(JSON.parse(calls[0].options.body).expectedRevision, 4)
  assert.equal(result.value.error.code, 'TEAM_TASK_STALE_REVISION')
})

test('隐藏时取消读取等待，不产生任何会话发送或停止', async () => {
  let signal
  const actions = createActions({ sessions: { subagentAddress: () => undefined, binding: () => undefined } }, (_url, options) => {
    signal = options.signal
    return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('已取消')), { once: true }))
  })
  const pending = actions.load('root')
  actions.cancelRequests()
  assert.equal(signal.aborted, true)
  assert.equal((await pending).ok, false)
  assert.equal(actions.guideMember, undefined)
})

test('任务登记后直达指定子 Agent 官方队列，选 Lead 才进入主队列；拒绝和失败不转发', async () => {
  const task = { id: 'task-1', revision: 5, status: 'in_progress', ownerName: 'worker', subject: '指定任务', description: '用户实际要求', blockedBy: [], writeScopes: [] }
  const member = { id: 'worker-id', name: 'worker', role: 'teammate', parentSessionId: 'root' }
  const prompts = [], targets = []
  let released = 0
  let reply = { ok: true, value: { accepted: true } }
  let assignment = { ok: true, value: { task, member } }
  const actions = createActions({ sessions: {
    subagentAddress: id => id === 'root' ? undefined : ({ parentSessionId: 'root' }),
    retain(target, options) {
      targets.push(target)
      assert.equal(options.source, 'garyAgentTeams')
      return { ready: Promise.resolve({ session: { prompt: async (content, mode) => { prompts.push({ target, content, mode }); return reply } } }), release: () => released++ }
    },
  } }, async (url, options) => {
    assert.equal(url, '/gary-agent-teams/assign?session=root')
    assert.equal(options.method, 'POST')
    return { ok: true, json: async () => assignment }
  })
  const input = { taskId: task.id, expectedRevision: 4, owner: 'worker' }
  const accepted = await actions.requestAssignment('child', input)
  assert.equal(accepted.ok, true)
  assert.equal(accepted.value.task.revision, 5)
  assert.equal(prompts.length, 1)
  assert.deepEqual(targets[0], { parentSessionId: 'root', childSessionId: 'worker-id', mode: 'continuable' })
  assert.equal(prompts[0].mode, 'queue')
  assert.match(prompts[0].content[0].text, /"task_id":"task-1","expected_revision":5,"owner":"worker"/)
  assert.match(prompts[0].content[0].text, /用户实际要求/)
  assert.doesNotMatch(prompts[0].content[0].text, /再向指定成员发送|请执行我从任务板提交的任务安排/)
  assert.equal(released, 1)
  assignment = { ok: false, error: { code: 'TEAM_TASK_STALE_REVISION', message: '真实版本冲突' } }
  assert.deepEqual(await actions.requestAssignment('child', input), assignment)
  assert.equal(prompts.length, 1, '登记失败不向任何 Agent 发送')
  assignment = { ok: true, value: { task: { ...task, ownerName: 'lead' }, member: { id: 'root', name: 'lead', role: 'lead' } } }
  assert.equal((await actions.requestAssignment('child', { ...input, owner: 'lead' })).ok, true)
  assert.equal(targets[1], 'root', '明确选择 Lead 才进入根会话')
  assignment = { ok: true, value: { task, member } }
  reply = { ok: false, error: { code: 'actual-error', message: '真实拒绝原因' } }
  assert.equal((await actions.requestAssignment('child', input)).error.code, 'GARY_TEAM_ASSIGN_DELIVERY_UNCONFIRMED')
  assert.equal(released, 3)
  assert.equal(prompts.length, 3, '发送失败不转给 Lead，也不自动重试')
  assert.deepEqual(targets[2], targets[0])
})

test('多层成员运行和目录变更会唤醒根面板订阅，释放后不再观察', () => {
  let notify, changed = 0
  const catalog = [{ id: 'child', mode: 'continuable' }]
  let snapshot = { byId: { child: { running: false }, grandchild: { running: false } }, projectionsBySession: {
    root: { values: { subagentCatalog: catalog } }, child: { values: { subagentCatalog: [{ id: 'grandchild', mode: 'continuable' }] } },
  } }
  const actions = createActions({ sessions: { subagentAddress: () => undefined, binding: () => undefined,
    list: { getSnapshot: () => snapshot, subscribe(callback) { notify = callback; return () => { notify = undefined } } } } })
  const stop = actions.subscribeView('root', () => changed++)
  notify(); assert.equal(changed, 0)
  snapshot = { ...snapshot, byId: { ...snapshot.byId, grandchild: { running: true } } }
  notify(); assert.equal(changed, 1)
  notify(); assert.equal(changed, 1)
  stop(); assert.equal(notify, undefined)
})
