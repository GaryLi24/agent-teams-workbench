import test from 'node:test'
import assert from 'node:assert/strict'
import { presentTeam } from '../view.mjs'
import { createActions } from '../client-actions.mjs'
import { TeamBridge } from '../bridge.mjs'

const projection = { members: [{ id: 'lead', name: 'Lead', role: 'lead', phase: 'active' }, { id: 'dev', name: 'Developer', role: 'teammate', phase: 'active' }], tasks: [] }
const message = { id: 'm1', source: { kind: 'agent-message', form: 'relay', senderSessionId: 'lead' }, content: [{ type: 'text', text: '检查任务' }] }
const snapshot = (records, inbox = {}, values = {}, sessionId = 'dev') => ({ sessionId, type: 'snapshot', hasMore: false, records: records.map(event => ({ type: 'event', event })), projections: { values: { inbox, subagent: { mode: 'continuable', seq: 0 }, ...values } } })

test('「本轮用时」按团队忙碌区间推导：根+成员 turn 并集，成员结束不重置，全员空闲给上一轮总用时', async () => {
  const event = (type, seq, time, turn) => ({ type: `turn/${type}`, seq, time, data: { turn } })
  const lead = status => ({ status, options: {} })
  const timing = (since, id = 'dev') => snapshot([], {}, since === undefined ? {} : { subagentTiming: { active: { since }, settledMs: 999_999, lastTurnCompleted: false } }, id)
  const viewOf = (observations, byId, events = [], members = projection.members) => presentTeam('lead', { ...projection, members }, events, new Map(Object.entries(byId)), observations)

  // 仅主控执行：用根会话未闭合 turn/start。
  let view = viewOf([], { lead: lead('running'), dev: lead('inactive') }, [event('start', 0, 100, 1), event('end', 1, 200, 1), event('start', 2, 700, 2)])
  assert.equal(view.busyNow, true)
  assert.equal(view.teamBusySince, 700, '只取当前未闭合轮次，已闭合轮次不累计')
  assert.equal(view.lastBusyDurationMs, undefined)

  // 仅子成员执行：用 subagentTiming.active.since（长轮次起点在消息窗口外）。
  view = viewOf([timing(120)], { lead: lead('inactive'), dev: lead('running') })
  assert.equal(view.teamBusySince, 120)
  assert.equal(view.busyNow, true)

  // 两个成员先后/重叠：A 先开始并先结束，区间并集起点不变，计时不重置。
  const projection2 = { members: [
    { id: 'lead', name: 'Lead', role: 'lead', phase: 'active' },
    { id: 'dev', name: 'Developer', role: 'teammate', phase: 'active' },
    { id: 'qa', name: 'Qa', role: 'teammate', phase: 'active' },
  ], tasks: [] }
  const devRuns = timing(undefined)
  devRuns.records = [{ type: 'event', event: event('start', 10, 100, 1) }, { type: 'event', event: event('end', 11, 300, 1) }]
  const qaRuns = timing(200, 'qa')
  view = viewOf([devRuns, qaRuns], { lead: lead('inactive'), dev: lead('inactive'), qa: lead('running') }, [], projection2.members)
  assert.equal(view.teamBusySince, 100, 'A 结束后仍沿用并集区间起点')
  assert.equal(view.busyNow, true)

  // 并行：主控与成员同时跑取最早起点，不累加。
  view = viewOf([timing(300)], { lead: lead('running'), dev: lead('running') }, [event('start', 5, 400, 1)])
  assert.equal(view.teamBusySince, 300)

  // 全员空闲：给出上一段忙碌区间的总用时，并明确 busyNow=false。
  const done = timing(undefined)
  done.records = [
    { type: 'event', event: event('start', 20, 1_000, 1) },
    { type: 'event', event: event('end', 21, 1_400, 1) },
    { type: 'event', event: event('start', 22, 2_000, 2) },
    { type: 'event', event: event('end', 23, 2_150, 2) },
  ]
  view = viewOf([done], { lead: lead('inactive'), dev: lead('inactive') })
  assert.equal(view.busyNow, false)
  assert.equal(view.teamBusySince, undefined)
  assert.equal(view.lastBusyDurationMs, 150, '取最近一段已完成区间，不累加更早轮次')

  // 无任何可信事件：人在跑也不猜测起点，但 busyNow 如实为 true（界面显示占位而不是团队待命）。
  view = viewOf([snapshot([])], { lead: lead('inactive'), dev: lead('running') })
  assert.equal(view.busyNow, true)
  assert.equal(view.teamBusySince, undefined)
  assert.equal(view.lastBusyDurationMs, undefined)

  const source = await (await import('node:fs/promises')).readFile(new URL('../view.mjs', import.meta.url), 'utf8')
  assert.equal(source.includes('turnBoundary'), false, '代码不再读 Host-only 的轮次边界投影')
})

test('新 relay 消息按真实目标去重，inbox 接收和写入会话分开，不推断模型完成', () => {
  const received = snapshot([{ type: 'agent/inbox/spliced', time: 100, data: { inserted: [message] } }], { 'next-step': [message] })
  const view = presentTeam('lead', projection, [], new Map(), [received])
  assert.deepEqual(view.messages[0], { id: 'dev:m1', sentAt: 100, senderName: 'Lead', targetName: 'Developer', content: message.content, status: 'received', taskIds: [] })
  received.records.push({ type: 'event', event: { type: 'user/message', time: 200, data: message } })
  const recorded = presentTeam('lead', projection, [], new Map(), [received])
  assert.equal(recorded.messages.length, 1)
  assert.equal(recorded.messages[0].status, 'recorded')
  assert.equal(recorded.messages[0].sentAt, 200)
  const unknownTime = presentTeam('lead', projection, [], new Map(), [snapshot([], { 'next-turn': [message] })])
  assert.equal(unknownTime.messages[0].sentAt, undefined)
})

test('消息桥使用冷安全快照并关闭流，明确窗口截断，不调用 Agent 激活入口', async () => {
  let closed = 0
  const reads = []
  const ctx = { subagents: { listDescendants: async () => [{ kind: 'child', id: 'dev', parentId: 'lead', depth: 1, mode: 'continuable', path: 'Developer' }] }, get: () => ({}), agents: new Map(), sessionQuery: { observeSession: async () => ({ header: {}, events: [], inheritedEventCount: 0, [Symbol.dispose]() {} }) }, sessionController: {
    projections: async () => ({ values: { agentTeam: projection } }),
    async *follow(request) {
      reads.push(request)
      try { yield { ...snapshot([], { 'next-step': request.address.kind === 'subagent' ? [message] : [] }), hasMore: true } }
      finally { closed++ }
    },
    resolveAgent: () => assert.fail('只读展示不能激活 Agent'),
  } }
  const view = await new TeamBridge(ctx).view('lead', new AbortController().signal)
  assert.equal(view.messages.length, 1)
  assert.equal(view.messagesTruncated, true)
  assert.equal(closed, 2)
  assert.equal(reads[1].address.childSessionId, 'dev')
  assert.ok(reads.every(request => request.maxMessages === 100))
})


test('继承的 Lead 消息不显示为发给成员的消息', () => {
  const old = { type: 'user/message', seq: 3, time: 10, data: message }
  const recent = { type: 'user/message', seq: 12, time: 20, data: { ...message, id: 'own' } }
  const view = presentTeam('lead', projection, [], new Map(), [{ ...snapshot([old, recent]), ownFrom: 10 }])
  assert.deepEqual(view.messages.map(row => row.id), ['dev:own'])
})


test('自动子 Agent 双向通信贯穿工作台加载、Host 采集和解析，官方 Team 关闭及空 roster 都可见', async () => {
  for (const official of [undefined, { enabled: false, tasks: [] }, { enabled: true, tasks: [] }]) {
    const inbound = { ...message, id: 'to-lead', source: { ...message.source, senderSessionId: 'auto' } }
    const outbound = { ...message, id: 'to-auto' }
    const catalog = [
      { id: 'auto', mode: 'continuable', label: '自动调查' },
      { id: 'once', mode: 'one-shot', label: '一次性检查' },
      { id: 'external', mode: 'external', label: '外部' },
    ]
    const reads = [], writes = []
    let closed = 0
    let recorded = false
    const ctx = { subagents: { listDescendants: async () => catalog.map(row => ({ ...row, kind: 'child', parentId: 'lead', depth: 1 })) }, get: () => official ? {} : undefined, agents: new Map(),
      sessions: { subagentAddress: () => undefined }, sessionQuery: { observeSession: async () => ({ header: {}, events: [], inheritedEventCount: 0, [Symbol.dispose]() {} }) }, sessionController: {
        projections: async () => ({ values: { ...(official ? { agentTeam: official } : {}), subagentCatalog: catalog } }),
        async *follow({ address, maxMessages }) {
          reads.push({ address, maxMessages })
          const id = address.kind === 'session' ? address.sessionId : address.childSessionId
          try {
            if (id === 'lead') yield { ...snapshot(recorded ? [{ type: 'user/message', seq: 2, time: 200, data: inbound }] : [], { 'next-step': [inbound] }), sessionId: id, hasMore: true }
            else if (id === 'auto') yield { ...snapshot([
              { type: 'user/message', seq: 0, time: 1, data: inbound },
              { type: 'user/message', seq: 3, time: 300, data: outbound },
            ]), sessionId: id, projections: { values: { subagent: { seq: 1 }, inbox: {} } } }
            else yield { ...snapshot([]), sessionId: id }
          } finally { closed++ }
        },
        resolveAgent: () => { writes.push('activate'); assert.fail('采集不能启动 Agent') },
      } }
    const bridge = new TeamBridge(ctx)
    const actions = createActions(ctx, async () => ({ ok: true, json: async () => ({ ok: true, value: await bridge.view('lead', new AbortController().signal) }) }))
    for (const isRecorded of [false, true]) {
      recorded = isRecorded
      const result = await actions.load('lead')
      assert.equal(result.ok, true)
      const view = result.value
      assert.equal(view.members.find(member => member.id === 'auto').source, 'subagent')
      assert.equal(view.members.some(member => member.id === 'external'), true)
      assert.equal(view.readOnly, official?.enabled ? undefined : 'automatic-subagents')
      assert.equal(view.messages.length, 2, '收件箱与对话同 ID 去重，继承的消息不计入子会话')
      assert.equal(view.messages.find(row => row.id === 'lead:to-lead').status, recorded ? 'recorded' : 'received')
      assert.equal(view.messages.find(row => row.id === 'auto:to-auto').targetName, 'auto')
      assert.equal(view.messagesTruncated, true)
      assert.ok(reads.some(read => read.address.childSessionId === 'once' && read.address.mode === 'one-shot'))
      assert.ok(reads.every(read => read.maxMessages === 100))
      assert.equal(closed, reads.length)
      assert.deepEqual(writes, [])
    }
    if (!official) await assert.rejects(bridge.mutate('lead', 'create', { subject: 'x', description: 'x' }, new AbortController().signal), { code: 'GARY_TEAM_DISABLED' })
  }
})


test('运行错误由真实 turn/end 进入失败视觉，新轮开始清除；普通中止不伪装失败', () => {
  const error = {type:'turn/end',seq:2,time:300,data:{turn:1,reason:{kind:'error'}}}
  const records=[{type:'turn/start',seq:0,time:100,data:{turn:1}},error]
  const view = presentTeam('lead',projection,[],new Map(),[snapshot(records)])
  assert.equal(view.members.find(member=>member.id==='dev').lastTurnFailed,true)
  assert.equal(view.members.find(member=>member.id==='dev').status,'inactive','不把可续作成员改成宿主永久失败')
  records.push({type:'turn/start',seq:3,time:400,data:{turn:2}})
  assert.equal(presentTeam('lead',projection,[],new Map(),[snapshot(records)]).members.find(member=>member.id==='dev').lastTurnFailed,undefined)
  records.pop();records[1]={...error,data:{turn:1,reason:{kind:'aborted'}}}
  assert.equal(presentTeam('lead',projection,[],new Map(),[snapshot(records)]).members.find(member=>member.id==='dev').lastTurnFailed,undefined)
})
