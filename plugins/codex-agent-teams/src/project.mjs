import { clip, toolOutput, communicationText } from './events.mjs'
import { projectActivities } from './activity.mjs'
import { projectUserTasks } from './user-tasks.mjs'
import { projectTiming } from './timing.mjs'

const active = new Set(['running', 'pendingInit', 'waitingApproval', 'waitingInput', 'inputRequested'])
const known = new Set(['pendingInit', 'running', 'interrupted', 'completed', 'errored', 'shutdown', 'notFound'])
const targetOf = input => input?.target ?? input?.id ?? input?.agent_id

/** 子线程工具 Hook 可能携带父 session_id；只按转录中的精确调用及已确认父子关系修正归属。 */
function reconcileHookCallers(events) {
  const parents = new Map(), calls = new Map()
  for (const e of events) {
    if (e.type === 'metadata' && e.data?.parentId) parents.set(e.sessionId, e.data.parentId)
    if (e.type === 'SubagentStart' && e.data?.agentId) parents.set(e.data.agentId, e.sessionId)
    if (e.source === 'transcript' && e.type === 'tool.started' && e.data?.callId) {
      const entries = calls.get(e.data.callId) || []
      entries.push(e); calls.set(e.data.callId, entries)
    }
  }
  return events.map(e => {
    if (e.source !== 'hook' || !['PreToolUse', 'PostToolUse'].includes(e.type)) return e
    const entries = calls.get(e.data?.callId) || []
    const owners = new Set(entries.map(entry => entry.sessionId))
    if (owners.size !== 1) return e
    const call = entries[0]
    if (call.sessionId === e.sessionId || call.data.tool !== e.data.tool || targetOf(call.data.input) !== targetOf(e.data.input)) return e
    const seen = new Set()
    let ancestor = call.sessionId
    while (parents.has(ancestor) && !seen.has(ancestor)) {
      seen.add(ancestor); ancestor = parents.get(ancestor)
      if (ancestor === e.sessionId) return { ...e, sessionId: call.sessionId, turnId: call.turnId }
    }
    return e
  })
}

/** 状态按事件时间重放；线程身份只来自明确 ID，不按创建顺序猜配。 */
export function project(events, rootId, now = Date.now()) {
  const ordered = reconcileHookCallers([...new Map(events.map(e => [e.id, e])).values()]).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
  const members = new Map(), paths = new Map(), calls = new Map(), messages = new Map(), plans = new Map(), history = []
  const callInputs = new Map()
  // 同一调用的 Hook／转录可能先后到达；可读参数优先，不能被密文覆盖。
  for (const e of ordered) {
    const d = e.data ?? {}
    if (!['tool.started', 'PreToolUse'].includes(e.type) || !d.callId || !d.input) continue
    const k = `${e.sessionId}:${d.callId}`
    const text = d.input.message ?? d.input.prompt
    if (typeof text === 'string' && !callInputs.has(k)) callInputs.set(k, { input: d.input, tool: d.tool, source: e.source, readable: text.length > 0 && !communicationText(text).unavailableReason })
  }
  for (const e of ordered) {
    const d = e.data ?? {}
    if (!['tool.started', 'PreToolUse', 'PostToolUse'].includes(e.type) || !d.callId || !d.input) continue
    const k = `${e.sessionId}:${d.callId}`, old = callInputs.get(k)
    const text = d.input.message ?? d.input.prompt
    if (typeof text !== 'string') continue
    const readable = typeof text === 'string' && text.length > 0 && !communicationText(text).unavailableReason
    if (old && readable && !old.readable && old.tool === d.tool && targetOf(old.input) === targetOf(d.input)) callInputs.set(k, { input: d.input, tool: d.tool, source: e.source, readable })
  }
  const lastResults = new Map()
  const ensure = id => {
    if (!id) return undefined
    if (!members.has(id)) members.set(id, { id, parentId: null, name: id === rootId ? '主控' : id.slice(0, 8), path: '', role: id === rootId ? 'lead' : '', state: 'unknown', lastAt: 0, tool: '', result: '', waiting: {}, source: '' })
    return members.get(id)
  }
  ensure(rootId)
  // 先建立身份索引，工具返回的路径可以安全关联到真实线程。
  for (const e of ordered) {
    if (e.type === 'metadata') {
      const m = ensure(e.sessionId)
      if (e.data.name) m.name = e.data.name
      if (e.data.role) m.role = e.data.role
      if (e.data.parentId) m.parentId = e.data.parentId
      if (e.data.path) { m.path = e.data.path; paths.set(m.path, m.id); if (m.name === m.id.slice(0, 8)) m.name = m.path.split('/').pop() }
    }
    if (e.type === 'agent.activity') {
      const m = ensure(e.data.agentId)
      if (!m) continue
      // interacted 是通信目标，不是新建子成员；回报主控或联系同级不能改写父子关系。
      if (e.data.kind === 'started' && m.id !== rootId) m.parentId ||= e.sessionId
      if (e.data.path) { m.path = e.data.path; paths.set(m.path, m.id); if (m.name === m.id.slice(0, 8)) m.name = m.path.split('/').pop() }
    }
    if (['SubagentStart', 'SubagentStop'].includes(e.type)) {
      const m = ensure(e.data.agentId)
      if (m) { m.parentId = e.sessionId; m.role ||= e.data.agentType }
    }
  }
  const included = new Set([rootId])
  for (let i = 0; i < members.size; i++) for (const m of members.values()) if (included.has(m.parentId)) included.add(m.id)
  const resolve = (target, callerId = rootId) => {
    if (target === '/root') return rootId
    if (members.has(target)) return target
    if (paths.has(target)) return paths.get(target)
    // 原生工具允许相对任务名；只按发送线程的已观测路径解析，不按昵称或全局后缀猜配。
    const callerPath = callerId === rootId ? '/root' : members.get(callerId)?.path
    if (callerPath && typeof target === 'string' && /^[a-z0-9_]+(?:\/[a-z0-9_]+)*$/u.test(target)) return paths.get(`${callerPath}/${target}`)
  }
  const state = (m, value, e) => {
    if (!m || e.at < m.lastAt) return
    // running 快照不能盖过尚未结束的真实审批／提问调用。
    if (value === 'running' && Object.keys(m.waiting).length) value = Object.values(m.waiting).includes('waitingApproval') ? 'waitingApproval' : Object.values(m.waiting)[0]
    m.state = value; m.lastAt = e.at; m.source = e.source
    if (!active.has(value)) { m.waiting = {}; m.tool = '' }
  }
  const applyOutput = (call, output, e) => {
    if (!call || call.returned) return
    call.returned = true
    output = toolOutput(output)
    call.output = output
    const { tool, input, sessionId, at, callId } = call
    const owner = ensure(sessionId)
    const target = resolve(targetOf(input), sessionId)
    if (tool === 'spawn_agent') {
      const id = resolve(output.task_name ?? output.agent_id, sessionId)
      const m = members.get(id)
      if (m) { m.description = communicationText(input.message ?? input.prompt).text; m.role ||= input.agent_type ?? ''; m.parentId ||= sessionId }
      const text = input.message ?? input.prompt
      if (m && typeof text === 'string' && text) messages.set(`${sessionId}:${callId}`, { id: `${sessionId}:${callId}`, sender: sessionId, target: m.id, targetLabel: m.path || m.id, ...communicationText(text), source: call.source, tool, at, outcome: output.isError || output.error ? '调用报错' : '调用已返回' })
    }
    if (['send_message', 'send_input', 'followup_task', 'resume_agent', 'interrupt_agent', 'close_agent'].includes(tool)) {
      const k = `${sessionId}:${callId}`
      const item = messages.get(k)
      const empty=Object.keys(output).length===0||(Object.keys(output).length===1&&typeof output.text==='string'&&!output.text.trim())
      if (item) item.outcome = output.isError || output.error ? '调用报错' : empty&&['send_message','send_input','followup_task','resume_agent'].includes(tool)?'调用已返回 · 送达未确认':'调用已返回'
      // 发送返回不能证明执行，状态等待生命周期事件或原生状态快照。
      if (output.status && known.has(output.status)) state(members.get(target), output.status, e)
    }
    if (tool === 'update_plan' && !output.error && !output.isError && Array.isArray(input.plan)) {
      const confirmed = output.text === 'Plan updated' || output.success === true
      plans.set(sessionId, { agentId: sessionId, at, confirmed, explanation: clip(input.explanation, 4000), steps: input.plan.filter(s => typeof s.step === 'string' && ['pending', 'in_progress', 'completed'].includes(s.status)).map(s => ({ step: clip(s.step, 4000), status: s.status })) })
    }
    if (tool === 'list_agents' && Array.isArray(output.agents)) for (const entry of output.agents) {
      const id = resolve(entry.agent_name ?? entry.agent_id, sessionId)
      let s = entry.agent_status ?? entry.status
      if (s && typeof s === 'object') s = Object.keys(s)[0]
      if (known.has(s)) state(members.get(id), s, e)
    }
    if (tool === 'request_user_input' && owner?.waiting[callId]) {
      delete owner.waiting[callId]
      state(owner, Object.values(owner.waiting)[0] ?? 'running', e)
    }
  }
  for (const e of ordered) {
    if (!included.has(e.sessionId)) continue
    const d = e.data ?? {}, m = ensure(e.sessionId)
    const affected = ['SubagentStart', 'SubagentStop', 'agent.activity'].includes(e.type) ? ensure(d.agentId) : m
    if (!affected) continue
    if (['turn.completed', 'turn.interrupted', 'turn.error', 'Stop', 'Interrupt'].includes(e.type) && e.turnId && m.turnId && e.turnId !== m.turnId) continue
    if (['SessionStart'].includes(e.type)) {
      if (d.source !== 'compact') for (const member of members.values()) if (included.has(member.id) && active.has(member.state)) state(member, 'unknown', e)
    }
    if (['UserPromptSubmit', 'turn.started'].includes(e.type)) { lastResults.delete(m.id); m.waiting = {}; m.turnId = e.turnId || ''; state(m, 'running', e) }
    if (e.type === 'SubagentStart') { lastResults.delete(affected.id); state(affected, 'running', e) }
    if (['Stop', 'SubagentStop', 'turn.completed'].includes(e.type)) { state(affected, 'completed', e); if (d.text) affected.result = clip(d.text) }
    // 展示真实子线程本轮输出；不把“已观测输出”标成主控已收到或已验收。
    if (['Stop', 'SubagentStop', 'turn.completed'].includes(e.type) && affected.parentId && d.text && lastResults.get(affected.id) !== d.text) {
      lastResults.set(affected.id, d.text)
      const id = `result:${e.id}`
      messages.set(id, { id, sender: affected.id, target: affected.parentId, targetLabel: affected.parentId, text: clip(d.text), truncated: d.text.length > 12000, source: e.source, tool: 'agent_result', at: e.at, outcome: '已观测本轮输出' })
    }
    if (['Interrupt', 'turn.interrupted'].includes(e.type)) state(m, 'interrupted', e)
    if (e.type === 'turn.error') { state(m, 'errored', e); if (d.text) m.result = clip(d.text) }
    if (e.type === 'SessionEnd') state(m, 'sessionEnded', e)
    if (e.type === 'agent.activity') {
      const map = { started: 'running', completed: 'completed', interrupted: 'interrupted' }
      if (map[d.kind]) state(affected, map[d.kind], e)
      // interacted 仅表示一次交互，不表示目标已经开始工作。
    }
    if (e.type === 'PermissionRequest') { m.waiting[d.callId || 'approval'] = 'waitingApproval'; state(m, 'waitingApproval', e) }
    const isStart = ['tool.started', 'PreToolUse'].includes(e.type)
    if (isStart) {
      m.tool = d.tool || ''
      if (!Object.keys(m.waiting).length) state(m, 'running', e)
      if (d.callId && d.input) {
        const k = `${e.sessionId}:${d.callId}`
        if (!calls.has(k)) {
          const captured = callInputs.get(k)
          const call = { ...d, input: captured?.input ?? d.input, source: captured?.source ?? e.source, sessionId: e.sessionId, at: e.at, returned: false }; calls.set(k, call)
          if (['send_message', 'send_input', 'followup_task', 'resume_agent', 'interrupt_agent', 'close_agent'].includes(d.tool)) {
            const text = call.input.message ?? call.input.prompt
            messages.set(k, { id: k, sender: e.sessionId, target: resolve(targetOf(call.input), e.sessionId) ?? '', targetLabel: clip(targetOf(call.input), 160), ...communicationText(text), source: call.source, tool: d.tool, at: e.at, outcome: '等待调用结果' })
          }
        }
        if (['request_user_input', 'request_user_input_async'].includes(d.tool)) {
          const value = d.tool === 'request_user_input_async' ? 'inputRequested' : 'waitingInput'
          m.waiting[d.callId] = value; state(m, value, e)
        }
      }
    }
    if (e.type === 'tool.activity') {
      m.tool = d.tool || ''
      state(m, Object.values(m.waiting)[0] ?? 'running', e)
    }
    if (['PostToolUse', 'tool.output'].includes(e.type)) {
      // 未捕获参数／输出的旧 Hook 不能抢先结清随后由转录补齐的真实调用。
      if (d.output !== undefined) applyOutput(calls.get(`${e.sessionId}:${d.callId}`), d.output, e)
      if (e.type === 'PostToolUse') {
        if (m.waiting[d.callId] !== 'inputRequested') delete m.waiting[d.callId]
        if (active.has(m.state)) state(m, Object.values(m.waiting)[0] ?? 'running', e)
        if (m.tool === d.tool) m.tool = ''
      }
    }
    if (!isStart && e.type !== 'tool.output' && e.type !== 'metadata') history.push({ id: e.id, agentId: affected?.id ?? e.sessionId, type: e.type, detail: d.kind ?? d.tool ?? '', at: e.at, source: e.source })
  }
  const activityProjection = projectActivities(ordered, [...members.values()].filter(m => included.has(m.id)).map(m => m.id))
  return {
    sessionId: rootId, observedAt: now,
    members: [...members.values()].filter(m => included.has(m.id)).map(({ waiting, ...m }) => ({ ...m, stale: active.has(m.state) && now - m.lastAt > 120000 })),
    messages: [...messages.values()].sort((a,b)=>a.at-b.at).slice(-200), plans: [...plans.values()], history: history.slice(-300),
    ...projectUserTasks(ordered, rootId, calls, [...messages.values()], members.get(rootId), now),
    ...activityProjection,
    ...projectTiming(ordered, [...members.values()].filter(member => included.has(member.id)), now),
    lastAt: Math.max(0, ...ordered.filter(e => included.has(e.sessionId)).map(e => e.at)),
  }
}
