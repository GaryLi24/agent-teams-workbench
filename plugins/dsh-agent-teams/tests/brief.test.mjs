import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Context } from '@deepseek-ai/cordis'
import LlmRuntime, { LlmAdapter } from '@deepseek-ai/dsh-llm'
import { build } from 'esbuild'
import { TeamBrief, briefInput, validateBrief, classifyBriefError } from '../brief.mjs'

const view = () => ({ members: [{ id: 'root', name: 'lead' }], tasks: [{ id: 't1', revision: 1, status: 'in_progress', subject: '6页完成 · tsc0/build exit0', description: '成员报告实现完成，等待页面复核。', blockedBy: [] }], messages: [{ id: 'm1', senderName: 'dev', targetName: 'lead', status: 'delivered', sentAt: 1, content: [{ type: 'text', text: '请复核页面，尚未验收。' }] }] })
const output = () => ({ headline: '页面实现与复核', now: '成员报告页面实现完成，等待复核。', done: null, blocker: null, next: '核对完整页面操作。', evidence: ['task:t1', 'message:m1'], tasks: [{ id: 't1', title: '实现业务页面', now: '等待页面复核。', done: null, blocker: null, next: null, evidence: ['task:t1'] }], messages: [{ id: 'm1', dialogue: '页面实现已核对，请安排实际操作复核；目前还没有验收。', kind: 'request', evidence: ['message:m1'] }] })

test('白话摘要限制输入窗口，校验真实来源且不修改官方状态', () => {
  const original = view()
  const before = structuredClone(original)
  const input = briefInput(original)
  assert.deepEqual(validateBrief(output(), input), output())
  assert.deepEqual(original, before)
  const bad = output(); bad.evidence = ['task:invented']
  assert.throws(() => validateBrief(bad, input), { code: 'GARY_TEAM_BRIEF_FORMAT', message: '摘要引用了不存在的来源' })
  const wrong = output(); wrong.tasks[0].evidence = ['message:m1']
  assert.throws(() => validateBrief(wrong, input), /本条原始来源/)
  assert.throws(() => validateBrief({ ...output(), messages: [] }, input), /未覆盖全部/)
  assert.throws(() => validateBrief({ ...output(), messages: [{ ...output().messages[0], dialogue: 'Agent dev sent a message: task-1 completed revision 4' }] }, input))
  const unavailable = output(); unavailable.messages[0].dialogue = null
  assert.equal(validateBrief(unavailable, input).messages[0].dialogue, null, '依据不足可不编台词')
  const verbose = output(); verbose.messages[0].dialogue = '过长的报告'.repeat(40)
  assert.throws(() => validateBrief(verbose, input), /160/)
  const duplicate = output(); duplicate.tasks.push(duplicate.tasks[0])
  assert.throws(() => validateBrief(duplicate, input), /重复条目/)
  assert.throws(() => validateBrief({ ...output(), completed: true }, input), /unrecognized_keys/)
  original.tasks = Array.from({ length: 25 }, (_, i) => ({ ...before.tasks[0], id: `t${i}`, subject: 'x'.repeat(800), description: 'y'.repeat(3000) }))
  original.tasks[24].status = 'in_progress'; original.tasks[0].status = 'completed'
  original.messages = Array.from({ length: 24 }, (_, i) => ({ ...before.messages[0], id: `m${i}`, content: [{ type: 'text', text: 'z'.repeat(1200) }] }))
  const bounded = briefInput(original)
  assert.equal(bounded.tasks.length, 25); assert.equal(bounded.omittedTasks, 0)
  assert.equal(bounded.tasks.at(-1).status, 'completed')
  assert.equal(bounded.tasks[0].subject.length, 300); assert.equal(bounded.tasks[0].description.length, 700)
  assert.equal(bounded.messages[0].id, 'm4'); assert.equal(bounded.messages.length, 20)
  assert.equal(bounded.omittedMessages, 4); assert.equal(bounded.messages[0].text.length, 900)
  original.tasks = Array.from({ length: 70 }, (_, i) => ({ ...before.tasks[0], id: `limit-${i}` }))
  assert.equal(briefInput(original).tasks.length, 64); assert.equal(briefInput(original).omittedTasks, 6)
})

test('真实 rc.5 模型运行时：当前模型、缓存限频、冷投影、取消和失败不落缓存', async () => {
  const ctx = new Context(), requests = []
  const fiber = ctx.plugin(LlmRuntime); await fiber
  let content = output(), reason = { kind: 'stop' }, waiting = false, extra = []
  class Adapter extends LlmAdapter {
    async resolveModel(provider, model) { return { provider, id: model, name: model, reasoning: { efforts: [{ id: 'high', name: 'High' }] } } }
    async * stream(options) {
      requests.push(options)
      if (waiting) await new Promise((resolve, reject) => {
        options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true })
        if (options.signal.aborted) reject(options.signal.reason)
      })
      yield { type: 'text-delta', index: 0, text: typeof content === 'string' ? content : JSON.stringify(content) }
      for (const chunk of extra) yield chunk
      yield { type: 'finish', reason }
    }
  }
  ctx.llm.registerAdapter(['route'], new Adapter())
  const selection = { provider: 'route', model: 'current-model', reasoningEffort: 'high' }
  let live = true
  ctx.provide('agents', { get: () => live ? { model: { current: () => selection } } : undefined,
    resolve() { throw new Error('不应激活 Agent') } })
  const briefs = new TeamBrief(ctx), signal = new AbortController().signal
  try {
    const original = view(), before = structuredClone(original)
    const first = await briefs.read('root', original, null, signal)
    assert.equal(requests.length, 1); assert.equal(first.stale, false)
    assert.equal(requests[0].provider, 'route'); assert.equal(requests[0].model, 'current-model')
    assert.equal(requests[0].reasoningEffort, 'high'); assert.equal(requests[0].purpose, 'gary-team-brief')
    assert.equal(requests[0].sessionId, 'root'); assert.equal(requests[0].tools, undefined)
    assert.deepEqual(first.sourceTasks, [{ id: 't1', revision: 1 }])
    assert.deepEqual(original, before, '只读整理不能把报告完成写回任务')
    await briefs.read('root', original, null, signal); assert.equal(requests.length, 1)
    original.tasks[0].revision++
    const stale = await briefs.read('root', original, null, signal)
    assert.equal(stale.stale, true); assert.equal(requests.length, 1)
    briefs.cache.get('root').generatedAt -= 90001
    briefs.attempts.set('root', Date.now() - 90001)
    const refreshed = await briefs.read('root', original, null, signal)
    assert.equal(requests.length, 2); assert.equal(refreshed.sourceTasks[0].revision, 2)
    // 限频窗口内不重复请求模型，返回可分类的 THROTTLE 而不是无码错误。
    briefs.attempts.set('throttled', Date.now())
    await assert.rejects(briefs.read('throttled', view(), null, signal), { code: 'GARY_TEAM_BRIEF_THROTTLE' })
    assert.equal(briefs.cache.has('throttled'), false)
    live = false
    await briefs.read('cold', view(), { values: { modelSelection: { next: { ...selection, model: 'cold-model' } } } }, signal)
    assert.equal(requests.at(-1).model, 'cold-model')
    await assert.rejects(briefs.read('missing', view(), null, signal), { code: 'GARY_TEAM_BRIEF_MODEL', message: /模型选择/ })
    const quick = view()
    content = output()
    await briefs.read('quick-dialogue', quick, { values: { modelSelection: { next: selection } } }, signal)
    quick.messages.push({ ...quick.messages[0], id: 'm2', content: [{ type: 'text', text: '字段已核对，未修改代码。' }] })
    const count = requests.length
    const waitingForWindow = await briefs.read('quick-dialogue', quick, { values: { modelSelection: { next: selection } } }, signal)
    assert.equal(waitingForWindow.stale, true)
    assert.equal(requests.length, count, '新通信仍须遵守 10 秒最小间隔')
    briefs.cache.get('quick-dialogue').generatedAt -= 10001
    briefs.attempts.set('quick-dialogue', Date.now() - 10001)
    content.messages.push({ id: 'm2', dialogue: '字段已经核对完了，这次没有改代码。', kind: 'progress', evidence: ['message:m2'] })
    const quickResult = await briefs.read('quick-dialogue', quick, { values: { modelSelection: { next: selection } } }, signal)
    assert.equal(requests.length, count + 1, '新通信不再等待任务概览的 90 秒窗口')
    assert.deepEqual(quickResult.sourceMessages, ['m1', 'm2'])
    // 官方 relay ID 含目标会话和消息两段；同一原消息投给不同目标也必须分别还原。
    const relay = view()
    relay.tasks[0].id = 't2'
    relay.tasks.push({ ...relay.tasks[0], id: 't1', blockedBy: ['t2'] })
    relay.messages[0].id = 'target-session-a:original-message-id'
    relay.messages.push({ ...relay.messages[0], id: 'target-session-b:original-message-id' })
    const relaySnapshot = structuredClone(relay)
    content = output()
    content.tasks.push({ ...content.tasks[0], id: 't2', evidence: ['task:t2'] })
    content.messages.push({ ...content.messages[0], id: 'm2', evidence: ['message:m2', 'task:t2'] })
    const restored = await briefs.read('relay', relay, { values: { modelSelection: { next: selection } } }, signal)
    const sent = JSON.parse(requests.at(-1).messages[0].content[0].text)
    assert.deepEqual(sent.tasks.map(row => [row.id, row.source, row.blockedBy]), [['t1', 'task:t1', []], ['t2', 'task:t2', ['t1']]])
    assert.deepEqual(sent.messages.map(row => [row.id, row.source]), [['m1', 'message:m1'], ['m2', 'message:m2']])
    assert.deepEqual(restored.tasks.map(row => [row.id, row.evidence]), [['t2', ['task:t2']], ['t1', ['task:t1']]])
    assert.deepEqual(restored.messages.map(row => [row.id, row.evidence]), [
      [relay.messages[0].id, [`message:${relay.messages[0].id}`]],
      [relay.messages[1].id, [`message:${relay.messages[1].id}`, 'task:t1']],
    ])
    assert.deepEqual(restored.sourceMessages, relay.messages.map(row => row.id))
    assert.deepEqual(restored.evidence, ['task:t2', `message:${relay.messages[0].id}`])
    assert.deepEqual(relay, relaySnapshot, '映射不改写真实记录和依赖')
    const mixed = view()
    const completed = { ...mixed.tasks[0], id: 'finished', status: 'completed', description: '已完成页面核对。' }
    mixed.tasks.push(completed)
    content = output()
    content.tasks.push({ ...content.tasks[0], id: 't2', now: null, done: completed.description, evidence: ['task:t2'] })
    const mixedBefore = structuredClone(mixed)
    const summary = await briefs.read('mixed', mixed, { values: { modelSelection: { next: selection } } }, signal)
    assert.deepEqual(summary.tasks, [content.tasks[0], { ...content.tasks[1], id: completed.id, evidence: ['task:finished'] }])
    assert.deepEqual(summary.messages, content.messages)
    assert.deepEqual(mixed, mixedBefore)
    const userSources = view()
    userSources.goals = { instructions: [{ id: 'root-session:long-user-message-id', sentAt: 1, seq: 1, text: '重做任务面板', tasks: [{ id: 't1', confidence: 'source' }] }] }
    userSources.goals.replies = [{ id: 'reply:500', taskIds: [], status: 'replied', text: '这是延迟到达的任务结果' }]
    content = output()
    content.workstreams = [{ replyIds: ['r1'], id: 'u1', title: '重做任务面板', instructionIds: ['u1'], taskIds: ['t1'], messageIds: ['m1'], now: null, done: null, blocker: null, next: null, evidence: ['instruction:u1', 'task:t1', 'reply:r1'] }]
    const withUsers = await briefs.read('user-sources', userSources, { values: { modelSelection: { next: selection } } }, signal)
    const userSent = JSON.parse(requests.at(-1).messages[0].content[0].text)
    assert.equal(userSent.instructions[0].id, 'u1')
    assert.deepEqual(withUsers.workstreams[0].instructionIds, ['root-session:long-user-message-id'])
    assert.equal(withUsers.workstreams[0].id, 'root-session:long-user-message-id')
    assert.deepEqual(withUsers.workstreams[0].evidence, ['instruction:root-session:long-user-message-id', 'task:t1', 'reply:reply:500'])
    assert.deepEqual(withUsers.workstreams[0].replyIds, ['reply:500'])
    for (const [session, invalid] of [['invalid-json', '{'], ['invalid-overview', { ...output(), now: null }]]) {
      content = invalid
      await assert.rejects(briefs.read(session, view(), { values: { modelSelection: { next: selection } } }, signal), {
        code: 'GARY_TEAM_BRIEF_FORMAT', message: '模型返回的进展解读格式不符',
      })
      assert.equal(briefs.cache.has(session), false)
    }
    content = { ...output(), evidence: ['task:unknown'] }
    await assert.rejects(briefs.read('invalid', view(), { values: { modelSelection: { lastUsed: selection } } }, signal), {
      code: 'GARY_TEAM_BRIEF_FORMAT', message: '摘要引用了不存在的来源',
    })
    assert.equal(briefs.cache.has('invalid'), false)
    content = output(); reason = { kind: 'length' }
    await assert.rejects(briefs.read('incomplete', view(), { values: { modelSelection: { next: selection } } }, signal), { code: 'GARY_TEAM_BRIEF_INCOMPLETE', message: /未完整结束/ })
    assert.equal(briefs.cache.has('incomplete'), false)
    reason = { kind: 'stop' }; waiting = true
    const controller = new AbortController()
    const pending = briefs.read('cancel', view(), { values: { modelSelection: { next: selection } } }, controller.signal)
    await new Promise(resolve => setImmediate(resolve))
    await assert.rejects(briefs.read('cancel', view(), { values: { modelSelection: { next: selection } } }, signal), { code: 'GARY_TEAM_BRIEF_BUSY' })
    controller.abort(new Error('页面已隐藏'))
    await assert.rejects(pending, /页面已隐藏/)
    assert.equal(briefs.pending.size, 0); assert.equal(briefs.cache.has('cancel'), false)
    // 解读尝试执行工具时拒绝，并归类为 TOOLCALL，不落到桥接兜底。
    waiting = false; content = output(); reason = { kind: 'stop' }
    extra = [{ type: 'block-start', index: 1, blockType: 'tool-call' }, { type: 'tool-call-delta', index: 1, id: 'call-1', name: 'bash', argumentsDelta: '{}' }]
    await assert.rejects(briefs.read('tools', view(), { values: { modelSelection: { next: selection } } }, signal), { code: 'GARY_TEAM_BRIEF_TOOLCALL' })
    assert.equal(briefs.cache.has('tools'), false, '失败不落缓存')
    extra = []
  } finally { await fiber.dispose() }
  // 官方模型服务缺失时归类为 SERVICE。
  const noService = new TeamBrief({ agents: { get: () => ({ model: { current: () => ({ provider: 'route', model: 'm' }) } }) }, get: () => undefined })
  await assert.rejects(noService.read('root', view(), null, new AbortController().signal), { code: 'GARY_TEAM_BRIEF_SERVICE' })
})

test('无任务且无通信时不请求模型，也不产生错误态', async () => {
  const ctx = { agents: { get() { throw new Error('不应读取成员') } }, get() { throw new Error('不应读取模型服务') } }
  const briefs = new TeamBrief(ctx)
  assert.equal(await briefs.read('root', { members: [], tasks: [], messages: [] }, null, new AbortController().signal), null)
  assert.equal(await briefs.read('root', { members: [], tasks: [{ ...view().tasks[0], status: 'deleted' }], messages: [] }, null, new AbortController().signal), null, '已删除任务不算可整理记录')
  assert.equal(briefs.pending.size, 0)
  assert.equal(briefs.cache.size, 0)
})

test('解读失败按类别返回错误码，不落到桥接兜底，也不放宽来源校验', () => {
  const failed = new Error('模型连接失败')
  assert.equal(classifyBriefError(failed).code, 'GARY_TEAM_BRIEF_FAILED')
  assert.equal(classifyBriefError(failed).message, '进展整理暂时失败，稍后自动重试')
  assert.equal(classifyBriefError(Object.assign(new Error('timeout'), { name: 'TimeoutError' })).code, 'GARY_TEAM_BRIEF_TIMEOUT')
  const cancelled = Object.assign(new Error('页面已隐藏'), { name: 'AbortError' })
  assert.equal(classifyBriefError(cancelled, { aborted: true }), cancelled, '用户取消保持原样，交给调用方忽略')
  const coded = Object.assign(new Error('格式不符'), { code: 'GARY_TEAM_BRIEF_FORMAT' })
  assert.equal(classifyBriefError(coded), coded, '已分类错误不被改写')
  // 来源校验保持严格：错误不能因为“没有来源”被放行成正常结果。
  const input = briefInput(view())
  assert.throws(() => validateBrief({ ...output(), tasks: [{ ...output().tasks[0], evidence: [] }] }, input), /Too small|>=1/u, '空证据仍被拒绝')
  const foreign = output(); foreign.tasks[0].evidence = ['message:m1']
  assert.throws(() => validateBrief(foreign, input), { code: 'GARY_TEAM_BRIEF_FORMAT', message: '摘要缺少本条原始来源' })
})

test('自动解读排程：失败按服务端限频退避，有上限且不紧密重试', async () => {
  const built = await build({ entryPoints: [fileURLToPath(new URL('../ui/brief-schedule.ts', import.meta.url))], bundle: true, write: false, format: 'cjs' })
  const module = { exports: {} }
  new Function('module', 'exports', built.outputFiles[0].text)(module, module.exports)
  const { briefRetryDelay, BRIEF_MAX_ATTEMPTS, BRIEF_REARM } = module.exports
  assert.equal(BRIEF_MAX_ATTEMPTS, 3)
  // 有新通信的 10 秒窗口：重试必须晚于限频窗口，且留出余量避免再次被服务端拒绝。
  assert.ok(briefRetryDelay(1, 10000) >= 11000)
  assert.ok(briefRetryDelay(2, 10000) >= 11000)
  // 只改任务的 90 秒窗口同理。
  assert.ok(briefRetryDelay(1, 90000) >= 91000)
  // 达到上限后降到低频复查，仍有边界，不会持续按 10 秒重试。
  assert.equal(briefRetryDelay(BRIEF_MAX_ATTEMPTS, 10000), Math.max(BRIEF_REARM, 11000))
  assert.equal(briefRetryDelay(BRIEF_MAX_ATTEMPTS + 4, 90000), Math.max(BRIEF_REARM, 91000))
  assert.ok(BRIEF_REARM > 90000, '低频复查仍远大于服务端 90 秒限频')
  // 非法 interval 退回 90 秒，不能出现 0 延迟的紧密循环。
  assert.ok(briefRetryDelay(1, 0) >= 91000)
  assert.ok(briefRetryDelay(1, Number.NaN) >= 91000)
})

test('用户任务阅读归组覆盖输入且不能跨越明确来源、伪造关联或重复吞并', () => {
  const original = view()
  original.goals = { instructions: [
    { id: 'u2', seq: 20, sentAt: 20, text: '再把原文收起来', tasks: [], answer: { text: '会保留查看原文的入口', basis: 'window' } },
    { id: 'u1', seq: 10, sentAt: 10, text: '重做任务面板', tasks: [{ id: 't1', confidence: 'source' }] },
  ] }
  original.messages[0].taskIds = ['t1']
  const before = structuredClone(original), input = briefInput(original)
  assert.deepEqual(input.instructions.map(row => row.id), ['u1', 'u2'], '宿主新到旧列表须转换成用户任务版本顺序')
  assert.equal(input.instructions[1].replyBasis, 'window')
  const group = { id: 'u1', title: '重做任务阅读面板', instructionIds: ['u1', 'u2'], taskIds: ['t1'], messageIds: ['m1'], now: '实现面板', done: null, blocker: null, next: null, evidence: ['instruction:u1', 'task:t1'] }
  const valid = { ...output(), workstreams: [group] }
  assert.deepEqual(validateBrief(valid, input).workstreams, [group])
  assert.throws(() => validateBrief(output(), input), /未覆盖全部用户输入/)
  assert.throws(() => validateBrief({ ...valid, workstreams: [{ ...group, instructionIds: ['u2', 'u1'] }] }, input), /有序用户来源/)
  assert.throws(() => validateBrief({ ...valid, workstreams: [group, group] }, input), /重复/)
  assert.throws(() => validateBrief({ ...valid, workstreams: [{ ...group, taskIds: ['invented'] }] }, input), /组外来源|未知来源/)
  const split = [{ ...group, instructionIds: ['u1'], taskIds: [], messageIds: [], evidence: ['instruction:u1'] }, { ...group, id: 'u2', instructionIds: ['u2'], evidence: ['instruction:u2'] }]
  assert.throws(() => validateBrief({ ...valid, workstreams: split }, input), /明确来源冲突/)
  assert.deepEqual(original, before, '不改写用户原文、官方任务或通信')
})

test('总整理预算限制叠加文本，仍保留全部来源身份及明确关联', () => {
  const original = view()
  original.tasks = Array.from({ length: 64 }, (_, i) => ({ ...original.tasks[0], id: `task-${i}`, subject: '标题'.repeat(200), description: '描述'.repeat(1000) }))
  original.goals = { instructions: Array.from({ length: 48 }, (_, i) => ({ id: `user-${i}`, seq: i, sentAt: i, text: '用户原文'.repeat(500), tasks: [{ id: `task-${i}`, confidence: 'source' }], answer: { text: '回复'.repeat(1000) } })),
    replies: Array.from({ length: 80 }, (_, i) => ({ id: `reply-${i}`, text: '额外回复'.repeat(500), taskIds: [], status: 'replied' })) }
  const before = structuredClone(original), input = briefInput(original)
  assert.ok(JSON.stringify(input).length <= 80000)
  assert.equal(input.instructions.length, 48); assert.equal(input.tasks.length, 64); assert.equal(input.replies.length, 80)
  assert.equal(input.instructions[0].fixedTaskIds[0], 'task-0')
  assert.ok(input.instructions.some(row => row.truncated))
  assert.deepEqual(original, before)
})
