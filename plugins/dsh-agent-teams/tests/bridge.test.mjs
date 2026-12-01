import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import SessionQuery from '@deepseek-ai/dsh-session-query'
import SessionStore, { Session } from '@deepseek-ai/dsh-session'
import { SessionProjectionRegistry } from '@deepseek-ai/dsh-session-projection'
import TeamService from '@deepseek-ai/dsh-agent-team'
import { subagentCatalogProjectionDefinition, subagentIdentityProjectionDefinition, listDescendants } from '../../../shared/subagent-fixture.mjs'
import { TeamBridge, failure, registerBridge } from '../bridge.mjs'
import { createUserMessage, createAssistantMessage } from '@deepseek-ai/dsh-llm'
import SystemPrompt, { renderContextSections } from '@deepseek-ai/dsh-system-prompt'
import { automaticPrompt, TEAM_CONTEXT, CONTEXT_LIMIT, RECOVERY_PROJECTION } from '../context.mjs'
import Tools from '@deepseek-ai/dsh-tools'
import * as NativeExecutor from '@deepseek-ai/dsh-tool-executor-native'
import { executeModelToolFixture } from '../../../shared/tool-fixture.mjs'
import * as plugin from '../index.mjs'
import { WAIT_TOOL } from '../wait.mjs'

/** 用真实 0.2.3-alpha.2 Session、投影及 TeamService 验证写入与 CAS；仅 Agent/持久层用有界测试适配器。 */
async function fixture(t, enabled = true) {
  const ctx = new Context()
  const agents = new Map()
  ctx.provide('agents', { get: id => agents.get(id), list: () => [] })
  ctx.provide('sessionPersistence', {})
  ctx.on('session/flush', () => {})

  const fibers = [ctx.plugin(SessionStore), ctx.plugin(SessionProjectionRegistry), ctx.plugin(SessionQuery)]
  for (const fiber of fibers) await fiber
  await ctx.sessionProjections.register(subagentCatalogProjectionDefinition)
  await ctx.sessionProjections.register(subagentIdentityProjectionDefinition)
  // 只替代 live Agent 的驻留所有权；目录、查询、模式、任务和 CAS 走 rc.5 真实实现。
  const ancestry = agent => {
    for (const root of agents.values()) {
      const rows = ctx.sessionProjections.snapshot(root.session).values.subagentCatalog ?? []
      if (rows.some(row => row.id === agent.id)) return ancestry(root)
    }
    return agent
  }
  const nameOf = agent => {
    const root = ancestry(agent)
    if (root === agent) return 'lead'
    const parent = [...agents.values()].find(parent => (ctx.sessionProjections.snapshot(parent.session).values.subagentCatalog ?? []).some(row => row.id === agent.id))
    const row = ctx.sessionProjections.snapshot(parent.session).values.subagentCatalog.find(row => row.id === agent.id)
    const prefix = parent === root ? '' : nameOf(parent) + '/'
    return row.name ? prefix + row.name : agent.id
  }
  ctx.provide('subagents', { rootOf: ancestry, namesOf: agent => ({ self: nameOf(agent) }), listDescendants: (id, signal) => listDescendants(ctx, id, signal) })
  const team = ctx.plugin(TeamService)
  await team
  fibers.push(team)
  t.after(async () => { for (const fiber of fibers.reverse()) await fiber.dispose() })
  const session = ctx.sessions.create('lead')
  const lead = { id: 'lead', session, status: 'inactive', options: {} }
  agents.set('lead', lead)
  if (enabled) await ctx.agentTeams.setEnabled(lead, true)
  let resolutions = 0
  ctx.provide('sessionController', {
    async projections({ sessionId }) { return ctx.sessionProjections.snapshot(ctx.sessions.get(sessionId)) },
    async resolveAgent(id) { resolutions++; return { agent: agents.get(id) } },
  })
  return { ctx, session, lead, agents, bridge: new TeamBridge(ctx), resolutions: () => resolutions, team }
}

async function seedMember(f, member, parent = f.session) {
  await f.ctx.agentTeams.setEnabled(f.lead, true)
  const entries = f.ctx.sessionProjections.snapshot(parent).values.subagentCatalog ?? []
  if (!entries.some(entry => entry.id === member.id)) parent.append('subagent/catalog', {
    version: 3, childId: member.id, childCreatedAt: Date.now(), mode: 'continuable', name: member.name, ...(member.description ? { label: member.description } : {}),
  })
  if (!f.ctx.sessions.get(member.id)) {
    const child = f.ctx.sessions.create(member.id, { meta: { origin: 'subagent', parentSession: parent.id } })
    child.append('subagent/descriptor', { version: 3, mode: 'continuable', provider: 'spawn', ...(member.description ? { label: member.description } : {}) })
  }
}

test('任务分配直接登记指定成员，保留官方版本与依赖校验，运行中的原负责人须先交接', async t => {
  const f = await fixture(t)
  for (const name of ['worker', 'reviewer']) {
    const id = `${name}-id`
    await seedMember(f, { id, name, description: name })
    const session = f.ctx.sessions.get(id) ?? f.ctx.sessions.create(id, { meta: { parentSession: 'lead', origin: 'subagent' } })
    f.agents.set(id, { id, session, status: 'inactive', options: {} })
  }
  const signal = new AbortController().signal
  const task = await f.ctx.agentTeams.createTask(f.lead, { subject: '直接派发', description: '用户指定 worker 执行' })
  const input = { taskId: task.id, expectedRevision: task.revision, owner: 'worker' }
  const assigned = await f.bridge.mutate('lead', 'assign', input, signal)
  assert.deepEqual(assigned.member, { id: 'worker-id', name: 'worker', role: 'teammate', parentSessionId: 'lead' })
  assert.equal(assigned.task.ownerName, 'worker')
  assert.equal(assigned.task.status, 'in_progress')
  assert.equal(assigned.task.revision, task.revision + 1)
  assert.equal(f.session.snapshotEvents().some(event => event.type === 'user/message'), false, '登记不向主 Agent 对话写请求')
  await assert.rejects(f.bridge.mutate('lead', 'assign', input, signal), { code: 'TEAM_TASK_STALE_REVISION' })
  const latest = { ...input, expectedRevision: assigned.task.revision }
  await assert.rejects(f.bridge.mutate('lead', 'assign', { ...latest, owner: 'missing' }, signal), { code: 'TEAM_MEMBER_UNAVAILABLE' })
  const retried = await f.bridge.mutate('lead', 'assign', latest, signal)
  assert.equal(retried.task.revision, assigned.task.revision, '同一负责人重试不重复登记')
  f.agents.get('worker-id').status = 'running'
  await assert.rejects(f.bridge.mutate('lead', 'assign', { ...latest, owner: 'reviewer' }, signal), { code: 'TEAM_TASK_HANDOFF_REQUIRED' })
  assert.equal(f.ctx.agentTeams.getTask(f.lead, task.id).ownerName, 'worker')
  f.agents.get('worker-id').status = 'inactive'
  const transferred = await f.bridge.mutate('lead', 'assign', { ...latest, owner: 'reviewer' }, signal)
  assert.equal(transferred.task.ownerName, 'reviewer')
  const blocked = await f.ctx.agentTeams.createTask(f.lead, { subject: '依赖未完成', description: '不可派发', blockedBy: [task.id] })
  await assert.rejects(f.bridge.mutate('lead', 'assign', { taskId: blocked.id, expectedRevision: blocked.revision, owner: 'worker' }, signal), { code: 'TEAM_TASK_BLOCKED' })
  assert.equal(f.ctx.agentTeams.getTask(f.lead, blocked.id).revision, blocked.revision)
  assert.equal(f.ctx.agentTeams.getTask(f.lead, blocked.id).ownerName, undefined)
})

test('真实提示与团队服务按每轮身份注入持续协作，隔离普通会话并在停用后撤除', async t => {
  const f = await fixture(t, false)
  const prompt = f.ctx.plugin(SystemPrompt, {})
  await prompt
  t.after(() => prompt.dispose())
  const tools = f.ctx.plugin(Tools)
  await tools
  await f.ctx.plugin(NativeExecutor)
  t.after(() => tools.dispose())
  f.ctx.provide('webServer', { register: () => () => {} })
  f.ctx.provide('connection', {})
  f.ctx.systemPrompt.section({ name: 'existing-policy', order: 90, text: '保留其他插件规则' })
  const fiber = f.ctx.plugin(plugin)
  await fiber
  t.after(() => fiber.dispose())
  const section = async agent => (await f.ctx.systemPrompt.assemble({ agent })).sections.find(row => row.name === 'gary-agent-teams-activation')?.text
  const baseline = await section(f.lead)
  assert.match(baseline, /Do not require renewed authorization every turn/)
  assert.doesNotMatch(baseline, /当前身份：|团队持续协作规则/)
  assert.equal(await section(), baseline, '诊断组装不猜测团队身份')

  const member = { id: 'verifier', name: 'ui-verifier', description: '最初弹窗验证', phase: 'provisioning', context: 'fresh', provider: 'spawn' }
  await seedMember(f, member)
  await seedMember(f, member)
  const childSession = f.ctx.sessions.get('verifier') ?? f.ctx.sessions.create('verifier', { meta: { parentSession: 'lead', origin: 'subagent' } })
  const child = { id: 'verifier', session: childSession, status: 'idle', options: {} }
  f.agents.set(child.id, child)
  const before = f.session.snapshotEvents().length
  const leadText = await section(f.lead)
  assert.match(leadText, /当前身份：主 Agent/)
  assert.match(leadText, /每轮可执行的新请求都主动评估分工/)
  assert.match(leadText, /必要验证/)
  assert.match(leadText, /具体执行由子 Agent 承担/)
  assert.match(leadText, /gary_team_wait/)
  assert.match(leadText, /让轮不等于业务完成/)
  assert.match(leadText, /执行者选择属于 Lead 的内部调度责任/)
  assert.match(leadText, /Lead 主动使用官方 create_subagent/)
  assert.match(leadText, /不把独立任务默认堆到忙碌成员的队列/)
  assert.match(leadText, /逐项检查 ready 的 pending 任务/)
  assert.match(leadText, /不要调用 ask_user_question.*谁修／Lead 修还是某成员修/)
  assert.match(leadText, /不能把知会当成等待用户批准/)
  assert.match(leadText, /成员的“超出职责”是内部调度信号，不是用户尚未授权的证据/)
  assert.match(leadText, /不能凭内部转述新增或扩大用户授权/)
  assert.match(leadText, /write_scopes 仅为预警，不是文件锁或隔离工作区/)
  assert.match(leadText, /收到受影响成员明确确认已停止该范围的写入后，才允许下一位接手/)
  assert.match(leadText, /不虚构 paused 状态、不为解锁而提前 complete/)
  assert.match(leadText, /代码整合和提交／发布分开处理/)
  assert.match(leadText, /整合后安排成员统一验证各任务验收条件和受影响共享行为/)
  assert.doesNotMatch(leadText, /当前身份：子 Agent/)
  assert.equal(await section(f.lead), leadText, '后续轮仍组装持续职责')
  const childText = await section(child)
  assert.match(childText, /当前身份：子 Agent/)
  assert.match(childText, /send_message 向 lead 报告并请求统筹/)
  assert.match(childText, /旧任务“只做验收”的临时分工不永久限制后续任务/)
  assert.match(childText, /用户明确只读／禁止修改.*继续遵守/)
  assert.match(childText, /来源子会话／用户消息 ID/)
  assert.match(childText, /仅知会 Lead 不构成等待审批/)
  assert.match(childText, /先停止该冲突步骤并向 Lead 报告任务 ID/)
  assert.match(childText, /不能只回复“收到”而继续修改共享文件/)
  assert.match(childText, /收到 Lead 恢复安排后重读最新文件和相关 diff/)
  assert.doesNotMatch(childText, /当前身份：主 Agent/)
  const ordinary = { id: 'ordinary', session: f.ctx.sessions.create('ordinary'), status: 'idle', options: {} }
  f.agents.set(ordinary.id, ordinary)
  assert.equal(await section(ordinary), baseline, '其他普通根会话不会继承团队职责')
  const nonTeam = { id: 'non-team', session: f.ctx.sessions.create('non-team', { meta: { parentSession: 'lead', origin: 'subagent' } }), status: 'idle', options: {} }
  nonTeam.session.append('subagent/descriptor', { version: 3, mode: 'continuable', provider: 'spawn', label: '普通子任务' })
  f.agents.set(nonTeam.id, nonTeam)
  assert.equal(await section(nonTeam), baseline, '普通子任务不冒充团队成员')
  assert.equal(f.session.snapshotEvents().length, before, '提示组装不创建任务、发送消息或修改日志')
  assert.equal(f.resolutions(), 0, '提示组装不恢复或启动会话')
  const task = await f.ctx.agentTeams.createTask(f.lead, { subject: '后续接口验证', description: '同一成员承接新工作' })
  const context = async agent => renderContextSections(await f.ctx.systemPrompt.assemble({ agent })).find(row => row.name === TEAM_CONTEXT)?.text
  const snapshot = async agent => JSON.parse(await context(agent)).tasks
  assert.equal((await snapshot(child)).find(row => row.task_id === task.id).ownerName, null, '发送新工作前待处理记录不伪造归属')
  const assigned = await f.ctx.agentTeams.updateTask(f.lead, { taskId: task.id, expectedRevision: task.revision, action: 'reassign', owner: member.id })
  const row = (await snapshot(child)).find(row => row.task_id === task.id)
  assert.equal(row.ownerName, member.name)
  assert.equal(row.status, 'in_progress')
  assert.equal(row.revision, assigned.revision)
  assert.equal(row.description, '同一成员承接新工作')
  assert.doesNotMatch(await section(f.lead), /同一成员承接新工作/, '任务内容不提升到系统规则')
  assert.equal(await context(ordinary), undefined)
  assert.equal(await context(nonTeam), undefined)
  assert.match(await section(f.lead), /委派前.*team_task_get/)
  assert.match(await section(child), /实质执行前先 team_task_get/)
  const logCount = f.session.snapshotEvents().length
  await snapshot(f.lead)
  await snapshot(child)
  assert.equal(f.session.snapshotEvents().length, logCount, '动态任务事实保持只读')
  assert.equal(f.resolutions(), 0, '动态任务事实不启动会话')
  const { SubagentError } = await import('@deepseek-ai/dsh-subagent')
  const rootOf = f.ctx.subagents.rootOf
  f.ctx.subagents.rootOf = agent => {
    if (agent === nonTeam) throw new SubagentError('agent has no active runtime owner', 'UNAUTHORIZED')
    return rootOf(agent)
  }
  assert.equal(await section(nonTeam), baseline, '无运行时树归属的独立子会话不阻断提示组装')
  const { agentEvents } = await import('@deepseek-ai/dsh-agent')
  agentEvents(f.ctx, nonTeam).emit('agent/inbox/claimed', { turn: 1,
    message: createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: '/agent-teams 继续' }] }),
  })
  assert.equal(nonTeam.session.snapshotEvents().some(event => event.type === 'team/mode'), false, '独立子会话不擅自变成根团队')
  await f.team.dispose()
  assert.doesNotMatch(await section(f.lead), /当前身份：|团队持续协作规则/, '团队停用后撤回职责，目录仍供只读观测')
  assert.equal(await context(f.lead), undefined)
  await fiber.dispose()
  assert.equal(await section(f.lead), undefined)
  assert.ok((await f.ctx.systemPrompt.assemble()).sections.some(row => row.name === 'existing-policy'))
})

test('通用子 Agent 目录只注入自动协作桥接规则，不冒充官方 Team', () => {
  const prompt = automaticPrompt([{ id: 'bug-fix', mode: 'continuable', status: 'inactive', label: '修复 Bug' }])
  assert.match(prompt, /通用子 Agent 自动协作桥接/)
  assert.match(prompt, /bug-fix · continuable · inactive · 修复 Bug/)
  assert.match(prompt, /不是官方 Agent Teams roster/)
  assert.match(prompt, /不要因为工作台可见而重复创建/)
})

test('压缩恢复：有界任务事实、模板原文、失败与重复压缩、呈现回执及重载回放', async t => {
  const f = await fixture(t)
  const prompt = f.ctx.plugin(SystemPrompt)
  const tools = f.ctx.plugin(Tools)
  await prompt
  await tools
  await f.ctx.plugin(NativeExecutor)
  f.ctx.provide('webServer', { register: () => () => {} })
  f.ctx.provide('connection', {})
  let fiber = f.ctx.plugin(plugin)
  await fiber
  t.after(async () => { await fiber.dispose(); await tools.dispose(); await prompt.dispose() })
  const member = { id: 'worker', name: 'worker', description: '持续实现', phase: 'provisioning', context: 'fork', provider: 'fork' }
  await seedMember(f, member)
  await seedMember(f, member)
  const description = '目标：保留 {{unknown_variable}} 原文。验收：真实请求通过；阻断：等待后端；下一步：继续联调。'
  const task = await f.ctx.agentTeams.createTask(f.lead, { subject: '验收和阻断', description })
  await f.ctx.agentTeams.updateTask(f.lead, { taskId: task.id, expectedRevision: task.revision, action: 'reassign', owner: 'worker' })
  for (let index = 0; index < 18; index++) await f.ctx.agentTeams.createTask(f.lead, { subject: `额外任务 ${index}`, description: '长描述'.repeat(1000) })
  const assemble = async () => {
    const assembly = await f.ctx.systemPrompt.assemble({ agent: f.lead })
    const sections = renderContextSections(assembly)
    const text = sections.find(row => row.name === TEAM_CONTEXT).text
    return { text, sections, value: JSON.parse(text) }
  }
  const initial = await assemble()
  assert.ok(initial.text.length <= CONTEXT_LIMIT)
  assert.equal(initial.value.tasks[0].description, description)
  assert.equal(initial.value.tasks[0].ownerName, 'worker')
  assert.ok(initial.value.omitted_tasks > 0)
  assert.ok(initial.value.tasks.some(row => row.description_truncated))
  assert.equal(initial.value.recovery, null)
  const compact = error => f.session.append('compaction/end', { compactionId: `compact-${f.session.seq}`, turn: null, ...error === undefined ? {} : { error } })
  compact('')
  assert.equal((await assemble()).value.recovery, null, '即使错误文本为空，失败压缩也不触发恢复')
  const first = compact()
  const before = f.session.seq
  assert.equal((await assemble()).value.recovery.compaction_seq, first.seq)
  assert.equal((await assemble()).value.recovery.compaction_seq, first.seq, '诊断组装不消耗恢复提示')
  assert.equal(f.session.seq, before, '组装不写日志或改变任务')
  const reply = interrupted => f.session.append('assistant/message', { turn: 0, step: 0,
    message: createAssistantMessage({ content: [{ type: 'text', text: '测试回复' }], source: { provider: 'fixture', model: 'fixture' } }),
    stream: [], ...interrupted ? { interrupted: true } : {} }, { surfaceOp: 'append' })
  reply(false)
  assert.equal((await assemble()).value.recovery.compaction_seq, first.seq, '未落入官方上下文的提示不能被其他回复确认')
  const presented = await assemble()
  const snapshot = data => f.session.append('user/message', createUserMessage({
    content: [{ type: 'text', text: data.text }], source: { kind: 'runtime-context', form: 'snapshot', sections: data.sections },
  }), { surfaceOp: 'append' })
  snapshot(presented)
  reply(true)
  assert.equal((await assemble()).value.recovery.compaction_seq, first.seq, '中断回复不消耗恢复提示')
  reply(false)
  assert.equal((await assemble()).value.recovery, null)
  await fiber.dispose()
  fiber = f.ctx.plugin(plugin)
  await fiber
  assert.equal((await assemble()).value.recovery, null, '重载从已呈现回执恢复，不重复核对')
  const second = compact()
  snapshot(presented)
  reply(false)
  assert.equal((await assemble()).value.recovery.compaction_seq, second.seq, '旧快照不能确认新一轮压缩')
  compact('失败')
  assert.equal((await assemble()).value.recovery.compaction_seq, second.seq, '失败不抹掉之前尚未呈现的成功压缩')
  await fiber.dispose()
  fiber = f.ctx.plugin(plugin)
  await fiber
  assert.equal((await assemble()).value.recovery.compaction_seq, second.seq, '未呈现状态也能从官方日志回放')
  const current = await assemble()
  snapshot(current)
  snapshot({ text: '动态上下文已清除', sections: [] })
  reply(false)
  assert.equal((await assemble()).value.recovery.compaction_seq, second.seq, '撤回的动态上下文不能留下已呈现回执')
  const inherited = f.session.snapshotEvents()
  const forked = f.ctx.sessions.create('fork-recovery', { seed: inherited, inheritedEventCount: inherited.length,
    meta: { parentSession: 'lead', origin: 'subagent', isSeeded: true } })
  assert.equal(f.ctx.sessionProjections.stateOf(forked, RECOVERY_PROJECTION).compacted, null, 'fork 的父压缩不冒充自身成功压缩')
  const restored = Session.create('lead-replayed', inherited)
  assert.equal(f.ctx.sessionProjections.stateOf(restored, RECOVERY_PROJECTION).compacted, second.seq, '冷回放恢复本会话自己的压缩状态')
  assert.equal(f.resolutions(), 0)
  assert.equal(f.ctx.sessionProjections.stateOf(f.session, RECOVERY_PROJECTION).presented, first.seq)
})

test('Lead 立即让轮，不等待、不消费输入、不完成任务；成员继续执行且普通会话隔离', async t => {
  const f = await fixture(t)
  const prompt = f.ctx.plugin(SystemPrompt)
  await prompt
  const tools = f.ctx.plugin(Tools)
  await tools
  await f.ctx.plugin(NativeExecutor)
  f.ctx.provide('webServer', { register: () => () => {} })
  f.ctx.provide('connection', {})
  const fiber = f.ctx.plugin(plugin)
  await fiber
  t.after(async () => { await fiber.dispose(); await tools.dispose(); await prompt.dispose() })
  const member = { id: 'child', name: 'checker', description: '执行', phase: 'active', context: 'fresh', provider: 'spawn' }
  await seedMember(f, member)
  const child = { id: 'child', session: f.ctx.sessions.get('child') ?? f.ctx.sessions.create('child', { meta: { parentSession: 'lead', origin: 'subagent' } }), status: 'running', options: {} }
  f.agents.set('child', child)
  f.lead.inbox = { nextStep: [], nextTurn: [] }
  const definition = f.ctx.tools.get(WAIT_TOOL)
  assert.equal(definition.parameters.type, 'object')
  assert.equal(definition.parameters.properties.timeout_ms.type, 'integer')
  const call = async (agent = f.lead, args = {}, signal = new AbortController().signal, name = WAIT_TOOL) => {
    const toolSet = await f.ctx.tools.resolve({ agent, modelSelection: { provider: 'test', model: 'test' }, signal })
    try { return await executeModelToolFixture(f.ctx, { callId: 'yield-test', name, arguments: args, agent, signal, toolSet }) }
    finally { toolSet.dispose() }
  }
  const task = await f.ctx.agentTeams.createTask(f.lead, { subject: '后台执行', description: '完成前保持进行中' })
  await f.ctx.agentTeams.updateTask(f.lead, { taskId: task.id, expectedRevision: task.revision, action: 'reassign', owner: 'child' })
  const before = f.session.snapshotEvents()
  f.ctx.agentTeams.waitForChange = () => { throw new Error('让轮不得注册 waiter') }
  const result = await call(f.lead, { timeout_ms: 30000 })
  assert.deepEqual(result.value, { reason: 'yielded' })
  assert.equal(result.concludesTurn, true)
  assert.equal(child.status, 'running')
  assert.equal(f.ctx.agentTeams.getTask(f.lead, task.id).status, 'in_progress')
  assert.deepEqual(f.session.snapshotEvents(), before)

  const user = createUserMessage({ content: [{ type: 'text', text: '调整范围' }], source: { kind: 'user', rpcId: 'yield-input' } })
  f.lead.inbox.nextStep.push(user)
  const steered = await call()
  assert.deepEqual(steered.value, { reason: 'steering' })
  assert.equal(steered.concludesTurn, true, '官方会先处理新 next-step，不将其删除来强制空闲')
  f.lead.inbox.nextTurn.push(user)
  const queued = await call()
  assert.deepEqual(queued.value, { reason: 'queued' })
  assert.equal(queued.concludesTurn, true)
  assert.deepEqual(f.lead.inbox, { nextStep: [user], nextTurn: [user] })
  f.lead.inbox.nextStep.length = 0
  f.lead.inbox.nextTurn.length = 0
  child.status = 'idle'
  const idle = await call()
  assert.deepEqual(idle.value, { reason: 'no-active-peer' })
  assert.equal(idle.concludesTurn, true)
  assert.equal((await call(child)).error.info.code, 'TEAM_LEAD_REQUIRED')
  assert.equal((await call(f.lead, { timeout_ms: 3600000 })).error.info.code, 'TEAM_INVALID_TIMEOUT')
  const abort = new AbortController()
  abort.abort(new Error('用户停止'))
  await assert.rejects(call(f.lead, {}, abort.signal), /用户停止/u, '真实工具准入阶段保留取消语义')

  // 真实工具注册与 guard：阻断的是 Lead 具体执行，不影响成员或普通会话。
  const ordinary = { id: 'ordinary', session: f.ctx.sessions.create('ordinary'), status: 'idle', options: {} }
  const definitions = ['bash', 'edit', 'write', 'apsat_browser_use', 'wait_agent', 'send_message', 'read', 'present', 'list_subagent_models']
  const executed = []
  const releases = definitions.map(name => f.ctx.tools.register({ name, description: '执行边界适配器', parameters: {}, output: { schema: { type: 'boolean' }, render: (_args, value) => [{ type: 'text', text: String(value) }] }, execute: async () => { executed.push(name); return true } }))
  for (const name of definitions.slice(0, 5)) {
    assert.equal((await call(f.lead, {}, undefined, name)).isError, true, name)
    assert.equal(executed.includes(name), false, 'Lead 被拒绝后不得进入工具体')
    assert.equal((await call(child, {}, undefined, name)).value, true, '成员可执行')
    assert.equal((await call(ordinary, {}, undefined, name)).value, true, '普通会话不受团队约束')
    executed.length = 0
  }
  assert.equal((await call(f.lead, {}, undefined, 'send_message')).value, true)
  assert.equal((await call(f.lead, {}, undefined, 'read')).value, true)
  assert.equal((await call(f.lead, {}, undefined, 'present')).value, true, '主控可向用户展示成员交付的文件')
  assert.equal((await call(f.lead, {}, undefined, 'list_subagent_models')).value, true, '主控可查询官方允许的子 Agent 模型')
  await f.ctx.agentTeams.setEnabled(f.lead, false)
  const selection = await f.ctx.tools.resolve({ agent: f.lead, modelSelection: { provider: 'test', model: 'test' }, signal: new AbortController().signal })
  assert.equal(selection.view(f.lead).has(WAIT_TOOL), false, '关闭会话模式后不再向模型提供团队让轮工具')
  selection.dispose()
  assert.equal((await call(f.lead, {}, undefined, 'bash')).value, true, '关闭会话模式立即解除主控职责限制')
  await f.ctx.agentTeams.setEnabled(f.lead, true)
  await fiber.dispose()
  assert.equal(f.ctx.tools.get(WAIT_TOOL), undefined)
  assert.equal((await call(f.lead, {}, undefined, 'bash')).value, true, '停用后撤除职责 guard')
  for (const release of releases) release()
  assert.equal(f.resolutions(), 0)
})

test('读取不启动 Agent；官方任务 CRUD、依赖和版本冲突完整保留', async t => {
  const f = await fixture(t)
  const signal = new AbortController().signal
  assert.deepEqual((await f.bridge.view('lead', signal)).tasks, [])
  assert.equal(f.resolutions(), 0)
  const task = await f.bridge.mutate('lead', 'create', { subject: '验证团队', description: '真实服务写入', writeScopes: ['src'] }, signal)
  assert.equal(task.revision, 1)
  const outcomes = await Promise.allSettled(['A', 'B'].map(subject => f.bridge.mutate('lead', 'update', { taskId: task.id, expectedRevision: 1, action: 'edit', subject }, signal)))
  assert.equal(outcomes.filter(value => value.status === 'fulfilled').length, 1)
  const rejected = outcomes.find(value => value.status === 'rejected')
  assert.equal(rejected.reason.code, 'TEAM_TASK_STALE_REVISION')
  assert.equal(failure(rejected.reason).error.code, 'TEAM_TASK_STALE_REVISION')
  const assigned = await f.bridge.mutate('lead', 'update', { taskId: task.id, expectedRevision: 2, action: 'reassign', owner: 'lead' }, signal)
  assert.equal(assigned.status, 'in_progress')
  // 领取任务和 Agent 当前执行是独立事实；重建展示桥接也不应清除未关闭任务。
  f.lead.status = 'idle'
  const resolutions = f.resolutions()
  const restored = await new TeamBridge(f.ctx).view('lead', signal)
  assert.equal(restored.members[0].status, 'inactive')
  assert.equal(restored.tasks[0].status, 'in_progress')
  assert.equal(restored.tasks[0].ownerName, 'lead')
  assert.equal(f.resolutions(), resolutions, '恢复任务展示不启动 Agent')
  const completed = await f.bridge.mutate('lead', 'update', { taskId: task.id, expectedRevision: 3, action: 'complete' }, signal)
  assert.equal(completed.status, 'completed')
  await f.bridge.mutate('lead', 'update', { taskId: task.id, expectedRevision: 4, action: 'reopen' }, signal)
  await f.bridge.mutate('lead', 'update', { taskId: task.id, expectedRevision: 5, action: 'delete' }, signal)
  assert.deepEqual((await f.bridge.view('lead', signal)).tasks, [])
  assert.equal(f.ctx.agentTeams.getTask(f.lead, task.id).status, 'deleted')
})

test('通讯 queued/delivered 来自真实日志；错误版本不伪造展示', async t => {
  const f = await fixture(t)
  const signal = new AbortController().signal
  const member = { id: 'reviewer', name: 'reviewer', description: '审核任务', phase: 'provisioning', context: 'fresh', provider: 'spawn' }
  await seedMember(f, member)
  await seedMember(f, member)
  const queuedEvent = f.session.append('team/message/queued', { version: 2, teamId: 'lead', message: { id: 'm1', senderId: 'lead', senderName: 'lead', targetId: 'reviewer', content: [{ type: 'text', text: '核对任务' }] } })
  let view = await f.bridge.view('lead', signal)
  assert.equal(view.members[1].description, '审核任务')
  assert.equal(view.messages[0].status, 'queued')
  assert.equal(view.messages[0].sentAt, queuedEvent.time, '发送时间来自真实入队事件，不使用刷新时间')
  f.session.append('team/message/delivered', { version: 2, teamId: 'lead', messageId: 'm1', targetId: 'reviewer' })
  view = await f.bridge.view('lead', signal)
  assert.equal(view.messages[0].status, 'delivered')
  assert.equal(view.messages[0].sentAt, queuedEvent.time, '送达不改写原发送时间')
  assert.equal(view.messages[0].targetName, 'reviewer')
  assert.equal(f.resolutions(), 0)
  f.session.append('team/message/queued', { version: 1, teamId: 'lead', message: { id: 'unsupported' } })
  await assert.rejects(f.bridge.view('lead', signal), { code: 'TEAM_EVENT_VERSION' })
})

test('非 root、缺契约字段、取消和官方停用时不产生写入', async t => {
  const f = await fixture(t)
  const signal = new AbortController().signal
  const child = f.ctx.sessions.create('child')
  child.append('subagent/descriptor', { version: 3, mode: 'continuable', provider: 'spawn', label: '子会话' })
  await assert.rejects(f.bridge.view('child', signal), { code: 'TEAM_LEAD_REQUIRED' })
  await assert.rejects(f.bridge.mutate('lead', 'create', { subject: 'x', description: 'x', guessedField: true }, signal), { code: 'GARY_TEAM_ARGUMENT' })
  const abort = new AbortController(); abort.abort()
  await assert.rejects(f.bridge.mutate('lead', 'create', { subject: 'x', description: 'x' }, abort.signal))
  assert.equal(f.resolutions(), 0)
  await f.team.dispose()
  assert.equal((await f.bridge.view('lead', signal)).readOnly, 'automatic-subagents')
})

test('画布递归只读目录，失败分支保留诊断，官方消息与队列历史保持原样', async t => {
  const f = await fixture(t)
  const child = f.ctx.sessions.create('child')
  const member = { id: 'child', name: 'checker', description: '检查', phase: 'active', context: 'fresh', provider: 'spawn' }
  await seedMember(f, member)
  const message = createUserMessage({ content: [{ type: 'text', text: '历史提示' }], source: { kind: 'user', rpcId: 'gary-team-guidance:one' } })
  child.append('user/message', message, { surfaceOp: 'append' })
  child.append('agent/inbox/spliced', { target: 'next-turn', start: 0, inserted: [message] })
  const before = child.snapshotEvents()
  const inspected = []
  const observe = f.ctx.sessionQuery.observeSession.bind(f.ctx.sessionQuery)
  f.ctx.sessionQuery.observeSession = async (id, options) => {
    inspected.push(id)
    if (id === 'child') throw Object.assign(new Error('日志不可读'), { code: 'session/unavailable' })
    return observe(id, options)
  }
  const view = await f.bridge.view('lead', new AbortController().signal)
  assert.equal(view.members.length, 2)
  assert.deepEqual(inspected, ['lead', 'lead', 'child'], '目录发现只读观察，不激活冷 Agent')
  assert.equal(view.members[1].status, 'failed')
  assert.deepEqual(view.members[1].diagnostics, ['unavailable'])
  assert.equal('guidance' in view, false)
  assert.equal('guidanceErrors' in view, false)
  assert.deepEqual(child.snapshotEvents(), before, '官方消息与待执行输入保持原样')
  assert.equal(f.resolutions(), 0, '读取不恢复或启动 Agent')
})

test('HTTP桥接绑定 effect；停用移除路由，不请求团队停止', () => {
  let route
  let removed = 0
  const effects = []
  const ctx = { effect: factory => effects.push(factory()), webServer: { register(value) { route = value; return () => removed++ } } }
  registerBridge(ctx)
  assert.equal(route.path, '/gary-agent-teams')
  assert.equal(route.kind, 'prefix')
  for (const effect of effects.reverse()) effect()
  assert.equal(removed, 1)
})

test('rc.5 明确用户组队指令在工具选择前开启官方模式，等待持久化；引用与成员转述不授权', async t => {
  const f = await fixture(t, false)
  const { registerTeamActivation } = await import('../activation.mjs')
  const { agentEvents } = await import('@deepseek-ai/dsh-agent')
  const prompt = f.ctx.plugin(SystemPrompt)
  await prompt
  t.after(() => prompt.dispose())
  const tools = f.ctx.plugin(Tools)
  await tools
  t.after(() => tools.dispose())
  const hook = f.ctx.plugin({ apply: registerTeamActivation })
  await hook
  t.after(() => hook.dispose())
  const signal = new AbortController().signal
  const dispatch = agentEvents(f.ctx, f.lead)
  const claimed = (text, source = { kind: 'user' }) => dispatch.emit('agent/inbox/claimed', {
    turn: 1, message: createUserMessage({ source, content: [{ type: 'text', text }] }),
  })
  assert.equal(f.ctx.agentTeams.isEnabled(f.lead), false, '加载不改变会话选择')
  claimed('> /agent-teams 完成任务')
  claimed('/agent-teams 完成任务', { kind: 'agent-message', form: 'relay', senderSessionId: 'child' })
  assert.equal(f.ctx.agentTeams.isEnabled(f.lead), false)
  // 与官方 Team 工具相同的 when 合同，验证本 step 可以选择到工具。
  f.ctx.tools.register({ name: 'mode_fixture', description: '模式合同', parameters: {}, output: { schema: { type: 'object', properties: {} }, render: () => [] }, execute: () => ({}) }, {
    when: ({ agent }) => f.ctx.agentTeams.isEnabled(agent),
  })
  claimed('/agent-teams 完成任务')
  assert.equal(f.ctx.agentTeams.isEnabled(f.lead), true, '通知同步写模式，不依赖异步调度竞态')
  const selection = await f.ctx.tools.resolve({ agent: f.lead, modelSelection: { provider: 'test', model: 'test' }, signal })
  t.after(() => selection.dispose())
  assert.ok(selection.view(f.lead).has('mode_fixture'))
  await dispatch.waterfall('agent/pre-step', { messages: [], turn: 1, step: 1, signal }, async () => ({ kind: 'enter', messages: [] }))
  assert.equal(f.session.snapshotEvents().filter(event => event.type === 'team/mode').length, 1)
  claimed('/agent-teams 继续')
  assert.equal(f.session.snapshotEvents().filter(event => event.type === 'team/mode').length, 1, '已开启不重复写模式')
})

test('rc.5 多层目录使用完整名字及直接父地址，任务 owner 传会话 ID；关闭模式保留任务', async t => {
  const f = await fixture(t)
  await seedMember(f, { id: 'reviewer-id', name: 'reviewer', description: '复核' })
  const parent = f.ctx.sessions.get('reviewer-id')
  f.agents.set(parent.id, { id: parent.id, session: parent, options: {}, status: 'inactive' })
  await seedMember(f, { id: 'checker-id', name: 'checker', description: '检查' }, parent)
  const child = f.ctx.sessions.get('checker-id')
  f.agents.set(child.id, { id: child.id, session: child, options: {}, status: 'inactive' })
  const task = await f.ctx.agentTeams.createTask(f.lead, { subject: '多层派发', description: '保留真实路径' })
  const signal = new AbortController().signal
  const result = await f.bridge.mutate('lead', 'assign', { taskId: task.id, expectedRevision: task.revision, owner: 'reviewer/checker' }, signal)
  assert.equal(result.task.ownerId, 'checker-id')
  assert.equal(result.member.parentSessionId, 'reviewer-id')
  const rows = await f.ctx.subagents.listDescendants('lead', signal)
  assert.deepEqual(rows.map(row => [row.path, row.parentId, row.depth]), [['reviewer', 'lead', 1], ['reviewer/checker', 'reviewer-id', 2]])
  await f.ctx.agentTeams.setEnabled(f.lead, false)
  assert.equal(f.ctx.sessionProjections.snapshot(f.session).values.agentTeam.tasks.find(row => row.id === task.id).ownerId, 'checker-id')
  assert.equal(f.ctx.sessions.get(child.id), child, '关闭模式不停止或删除成员')
  for (const [operation, input] of [
    ['create', { subject: '关闭时新建', description: '不应写入' }],
    ['update', { taskId: task.id, expectedRevision: result.task.revision, action: 'complete' }],
    ['assign', { taskId: task.id, expectedRevision: result.task.revision, owner: 'reviewer/checker' }],
  ]) await assert.rejects(f.bridge.mutate('lead', operation, input, signal), { code: 'TEAM_DISABLED' })
  assert.equal(f.ctx.sessionProjections.snapshot(f.session).values.agentTeam.tasks.find(row => row.id === task.id).revision,
    result.task.revision, '同负责人重试也不能越过关闭模式')
  await f.ctx.agentTeams.setEnabled(f.lead, true)
  assert.equal((await f.bridge.mutate('lead', 'assign', { taskId: task.id, expectedRevision: result.task.revision, owner: 'reviewer/checker' }, signal)).task.revision,
    result.task.revision, '重新开启后恢复原任务，同负责人不重复登记')
})
