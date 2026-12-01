import { communicationText } from './events.mjs'

const deliveryTools = new Set(['spawn_agent', 'send_message', 'send_input', 'followup_task', 'resume_agent'])
const titleOf = text => {
  const excerpt = text.includes('## My request:') ? text.split('## My request:').slice(1).join('## My request:') : text
  const first = excerpt.split(/\n/u).find(line => line.trim())?.replace(/^#+\s*/u, '').trim() ?? ''
  return first.length > 48 ? `${first.slice(0, 48)}…` : first || '附件任务'
}

/** 以真实根输入和唯一轮次建立阅读归属；成员复用或来源不明时不猜测。 */
export function projectUserTasks(events, rootId, calls, messages, rootMember, now = Date.now()) {
  const roots = events.filter(event => event.sessionId === rootId)
  const inputs = roots.filter(event => event.type === 'user.message')
  const turns = new Map(), ends = new Map(), callTurns = new Map(), replies = new Map()
  let openTurn = ''
  for (const event of roots) {
    if (event.type === 'turn.started') openTurn = event.turnId || ''
    const turn = event.turnId || openTurn
    if (event.type === 'user.message' && turn) {
      const rows = turns.get(turn) ?? []; rows.push(event.id); turns.set(turn, rows)
    }
    if (['tool.started', 'PreToolUse'].includes(event.type) && event.data?.callId && turn) {
      const key = `${rootId}:${event.data.callId}`
      if (!callTurns.has(key) || event.source === 'transcript') callTurns.set(key, turn)
    }
    if (['assistant.final', 'turn.completed'].includes(event.type) && turn && event.data?.text) {
      const rows = replies.get(turn) ?? []
      if (!rows.some(row => row.text === event.data.text)) rows.push({ id: event.id, at: event.at, ...communicationText(event.data.text), truncated: event.data.truncated === true })
      replies.set(turn, rows)
    }
    if (['turn.completed', 'turn.interrupted', 'turn.error'].includes(event.type) && turn) {
      ends.set(turn, event.type)
      if (openTurn === turn) openTurn = ''
    }
  }
  const freshRunning = rootMember && ['running', 'pendingInit', 'waitingApproval', 'waitingInput', 'inputRequested'].includes(rootMember.state) && now - rootMember.lastAt <= 120000
  const tasks = inputs.map(event => {
    const turn = event.turnId || [...turns].find(([, ids]) => ids.includes(event.id))?.[0] || ''
    const unique = turn && turns.get(turn)?.length === 1
    const body = communicationText(event.data.text)
    const end = ends.get(turn)
    return { id: event.id, sourceId: event.data.messageId || event.id, turnId: turn, at: event.at,
      title: titleOf(body.text), ...body, truncated: body.truncated || event.data.truncated === true, attachments: event.data.attachments || 0, titleKind: 'excerpt',
      state: !unique ? 'unknown' : end === 'turn.completed' ? (replies.get(turn)?.length ? 'responded' : 'unknown') : end ? 'interrupted' : openTurn === turn && freshRunning ? 'running' : 'unknown',
      assignments: [], plans: [], messageIds: [], replies: unique ? (replies.get(turn) ?? []).slice(-12) : [] }
  })
  const byId = new Map(tasks.map(task => [task.id, task])), owners = new Map(), callOwners = new Map()
  for (const [key, turn] of callTurns) {
    const ids = turns.get(turn)
    if (ids?.length === 1) callOwners.set(key, ids[0])
  }
  const addOwner = (agentId, taskId) => {
    const ids = owners.get(agentId) ?? new Set(); ids.add(taskId); owners.set(agentId, ids)
  }
  // 明确调用 ID 连接根输入与原生派发，不能从成员当前 running 推断这项任务的执行进度。
  for (const message of messages) {
    const taskId = callOwners.get(message.id)
    if (taskId && deliveryTools.has(message.tool) && message.target) addOwner(message.target, taskId)
  }
  // 先传播所有可能来源，再判断唯一性；后到的成员复用不能留下先前猜定的归属。
  for (let pass = 0; pass < messages.length; pass++) {
    let changed = false
    for (const message of messages) {
      if (!deliveryTools.has(message.tool) || !message.target || message.target === rootId) continue
      const direct = callOwners.get(message.id)
      const candidates = direct ? [direct] : message.sender === rootId ? [] : [...(owners.get(message.sender) ?? [])]
      for (const taskId of candidates) {
        if (owners.get(message.target)?.has(taskId)) continue
        addOwner(message.target, taskId); changed = true
      }
    }
    if (!changed) break
  }
  for (const message of messages) if (!callOwners.has(message.id) && message.sender !== rootId && owners.get(message.sender)?.size === 1) callOwners.set(message.id, [...owners.get(message.sender)][0])
  for (const message of messages) {
    let taskId = callOwners.get(message.id)
    if (!taskId && message.sender !== rootId && owners.get(message.sender)?.size === 1) taskId = [...owners.get(message.sender)][0]
    const task = byId.get(taskId)
    if (!task) continue
    task.messageIds.push(message.id)
    if (deliveryTools.has(message.tool) && message.target) task.assignments.push({ id: message.id, agentId: message.target, tool: message.tool, title: message.text ? titleOf(message.text) : '派发内容未读取', at: message.at, outcome: message.outcome, text: message.text, truncated: message.truncated, unavailableReason: message.unavailableReason })
  }
  const latestPlans = new Map()
  for (const [key, call] of calls) {
    if (call.tool !== 'update_plan' || !call.returned || !Array.isArray(call.input?.plan) || call.output?.error || call.output?.isError) continue
    const taskId = callOwners.get(key) ?? (call.sessionId !== rootId && owners.get(call.sessionId)?.size === 1 ? [...owners.get(call.sessionId)][0] : undefined)
    if (!byId.has(taskId)) continue
    const confirmed = call.output?.text === 'Plan updated' || call.output?.success === true
    latestPlans.set(`${taskId}:${call.sessionId}`, { taskId, agentId: call.sessionId, at: call.at, confirmed,
      explanation: String(call.input.explanation ?? '').slice(0, 4000),
      steps: call.input.plan.filter(step => typeof step.step === 'string' && ['pending', 'in_progress', 'completed'].includes(step.status)).slice(0, 80).map(step => ({ step: step.step.slice(0, 4000), status: step.status })) })
  }
  for (const plan of latestPlans.values()) byId.get(plan.taskId).plans.push(plan)
  return { userTasks: tasks.reverse(), userTaskSources: inputs.length ? 'readable' : 'unavailable' }
}
