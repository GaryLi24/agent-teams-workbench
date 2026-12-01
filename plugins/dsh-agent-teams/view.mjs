import { presentGoals, referencedTaskIds } from './goals.mjs'

/** 只沿已读目录遍历本团队；不加载子会话，排除外部执行与重复／循环目录。 */
export function teamSessionIds(snapshot, rootId) {
  const ids = [], seen = new Set()
  const visit = id => {
    if (seen.has(id)) return
    seen.add(id); ids.push(id)
    for (const entry of snapshot?.projectionsBySession?.[id]?.values?.subagentCatalog ?? []) {
      if (entry.mode !== 'external') visit(entry.id)
    }
  }
  visit(rootId)
  return ids
}

/**
 * 将官方 Session Controller 已发现的通用子 Agent 合并到工作台只读成员视图。
 * 普通会话模式关闭时仅观测，不因发现目录而开启任务写入。
 */
export function mergeSubagentMembers(view, catalog, byId = {}) {
  if (!Array.isArray(catalog)) return view
  const known = new Set(view.members.map(member => member.id))
  const automatic = catalog
    .filter(entry => ['continuable', 'one-shot'].includes(entry.mode) && !known.has(entry.id))
    .map(entry => ({
      id: entry.id,
      name: entry.path ?? entry.name ?? entry.id,
      role: 'teammate',
      status: byId[entry.id]?.running === true ? 'running' : 'inactive',
      description: entry.label?.trim() ? `自动子 Agent：${entry.label.trim()}` : '自动子 Agent',
      diagnostics: [],
      source: 'subagent',
      subagentMode: entry.mode,
    }))
  return automatic.length === 0 ? view : { ...view, members: [...view.members, ...automatic] }
}

/**
 * 普通会话没有官方 agentTeam 投影时，仍提供通用子 Agent 的只读工作台视图。
 * 任务板保持只读；通信仍须读取真实收件箱和会话记录。
 */
export function automaticSubagentView(rootId, catalog, byId = {}) {
  const root = { id: rootId, name: 'lead', role: 'lead', status: byId[rootId]?.running === true ? 'running' : 'inactive', description: '当前会话主 Agent', diagnostics: [] }
  return mergeSubagentMembers({ members: [root], tasks: [], messages: [], readOnly: 'automatic-subagents' }, catalog, byId)
}

/** 从原始事件里提取 turn 区间：turn/end 按 turn 号配对，未闭合区间以 Infinity 表示仍在进行。 */
function turnIntervals(events) {
  const open = new Map()
  const intervals = []
  for (const event of events) {
    if (!event || !Number.isFinite(event.time)) continue
    const turn = event.data?.turn ?? event.data?.turnId
    if (event.type === 'turn/start' && turn !== undefined) open.set(turn, event.time)
    else if (event.type === 'turn/end' && turn !== undefined) {
      const start = open.get(turn)
      if (start === undefined) continue
      intervals.push({ start, end: event.time })
      open.delete(turn)
    }
  }
  for (const start of open.values()) intervals.push({ start, end: Infinity })
  return intervals
}

/** 成员 follow 快照里属于它自己的事件；继承前缀不算。 */
function ownEvents(observation) {
  const events = []
  for (const record of observation.records ?? []) {
    const event = record?.type === 'event' ? record.event : record
    if (!event || !Number.isFinite(event.time)) continue
    if (observation.ownFrom !== undefined && Number.isFinite(event.seq) && event.seq < observation.ownFrom) continue
    events.push(event)
  }
  return events
}

/** 把各会话的 turn 区间取并集：重叠或相接的区间合并成一段团队忙碌区间。 */
function mergeBusyPeriods(intervals) {
  const sorted = intervals.filter(interval => Number.isFinite(interval.start)).sort((a, b) => a.start - b.start)
  const periods = []
  for (const interval of sorted) {
    const current = periods[periods.length - 1]
    if (current !== undefined && (current.end === Infinity || interval.start <= current.end)) {
      if (current.end !== Infinity) current.end = Math.max(current.end, interval.end)
    } else periods.push({ start: interval.start, end: interval.end })
  }
  return periods
}

/**
 * 「本轮用时」按团队忙碌区间计算，而不是单个成员起点：
 * - 根会话与成员会话的 turn/start、turn/end 取并集；并行不累加；
 * - 忙碌中只记录当前区间的起点，单个成员结束不会重置；
 * - 全员空闲时给出上一段已完成区间的总时长（结束−开始），没有可信记录则留空；
 * - 各成员缺起点时仍以可核对的最早未闭合 turn 起点为准，不整体隐藏；
 *   确实一点起点都没有时才留空（不猜测），但 busyNow 仍如实反映有人在跑。
 */
function executionStart(rootId, members, observations, events) {
  const intervals = turnIntervals(events)
  const observed = new Map()
  for (const observation of observations) if (observation && typeof observation.sessionId === 'string') observed.set(observation.sessionId, observation)
  for (const member of members) {
    if (member.role === 'lead' || member.id === rootId) continue
    const observation = observed.get(member.id)
    if (observation === undefined) continue
    intervals.push(...turnIntervals(ownEvents(observation)))
    // 长轮次起点可能落在最近 100 条消息之外；官方 subagentTiming 是按完整历史折叠的可核对起点。
    const since = observation.projections?.values?.subagentTiming?.active?.since
    if (member.status === 'running' && Number.isFinite(since)) intervals.push({ start: since, end: Infinity })
  }
  const periods = mergeBusyPeriods(intervals)
  const busyNow = members.some(member => member.status === 'running')
  const open = periods.find(period => period.end === Infinity)
  const teamBusySince = busyNow && open !== undefined ? open.start : undefined
  const lastClosed = [...periods].reverse().find(period => period.end !== Infinity)
  const lastBusyDurationMs = !busyNow && lastClosed !== undefined ? lastClosed.end - lastClosed.start : undefined
  return { teamBusySince, lastBusyDurationMs, busyNow, executionStartedAt: teamBusySince }
}

/** 只记录最近一次真实轮次错误；新 turn/start 会清除，停止或中止不冒充失败。 */
function lastTurnFailed(events) {
  const boundary = [...events].reverse().find(event => event.type === 'turn/start' || event.type === 'turn/end')
  return boundary?.type === 'turn/end' && boundary.data?.reason?.kind === 'error'
}

/** 补齐官方投影未发布的职责与通讯；数据来自根日志和目标会话只读快照。 */
export function presentTeam(rootId, projection, events, agents, observations = []) {
  if (projection.failure) throw Object.assign(new Error(projection.failure), { code: 'TEAM_PROJECTION_FAILED' })
  const descriptions = new Map()
  const messages = new Map()
  const delivered = new Map()
  for (const event of events) {
    if (!['team/member', 'team/message/queued', 'team/message/delivered'].includes(event.type)) continue
    const data = event.data
    if (data.teamId !== rootId) continue
    if (data.version !== 2) throw Object.assign(new Error('团队日志版本不受支持'), { code: 'TEAM_EVENT_VERSION' })
    if (event.type === 'team/member') descriptions.set(data.member.id, data.member)
    else if (event.type === 'team/message/queued') messages.set(data.message.id, { ...data.message, sentAt: event.time })
    else if (event.type === 'team/message/delivered') delivered.set(data.messageId, data.targetId)
  }
  const names = new Map(projection.members.map(member => [member.id, member.name]))
  const relays = new Map()
  const observe = (targetId, message, time, status) => {
    if (message?.source?.kind !== 'agent-message' || message.source.form !== 'relay'
      || !names.has(message.source.senderSessionId) || !names.has(targetId)) return
    const key = `${targetId}:${message.id}`
    const previous = relays.get(key)
    if (previous?.status === 'recorded' && status !== 'recorded') return
    relays.set(key, { id: key, sentAt: time, senderName: names.get(message.source.senderSessionId),
      targetName: names.get(targetId), content: message.content, status })
  }
  for (const observation of observations) {
    const times = new Map()
    for (const { event } of observation.records) {
      // 子会话可能继承 Lead 的日志；不能把继承消息误认作发给子会话的新消息。
      if (!event || (observation.ownFrom !== undefined && event.seq < observation.ownFrom)) continue
      if (event.type === 'agent/inbox/spliced') for (const message of event.data.inserted ?? []) times.set(message.id, event.time)
      if (event.type === 'user/message') observe(observation.sessionId, event.data, event.time, 'recorded')
    }
    for (const messages of Object.values(observation.projections.values.inbox ?? {})) {
      for (const message of messages) observe(observation.sessionId, message, times.get(message.id), 'received')
    }
  }
  const members = projection.members.map(member => {
    const detail = descriptions.get(member.id)
    const live = agents.get(member.id)
    const observation = observations.find(value => value.sessionId === member.id)
    const failed = lastTurnFailed(member.id === rootId ? events : observation ? ownEvents(observation) : [])
    return {
      id: member.id, name: member.name, role: member.role,
      ...(member.parentSessionId ? { parentSessionId: member.parentSessionId, depth: member.depth } : {}),
      ...(member.description ? { description: member.description } : {}),
      ...(member.source === 'subagent' ? { source: member.source, subagentMode: member.subagentMode } : {}),
      ...(failed ? { lastTurnFailed: true } : {}),
      status: member.phase === 'active' ? (live?.status === 'running' ? 'running' : 'inactive') : member.phase,
      ...(detail ? { description: detail.description, provider: detail.provider, context: detail.context } : {}),
      ...(live?.options.model ? { model: live.options.model } : {}),
      diagnostics: member.diagnostics ?? (member.error === undefined ? [] : [member.error]),
    }
  })
  return {
    members, tasks: projection.tasks, ...executionStart(rootId, members, observations, events),
    // 指令时间线与任务同源：都用本次根事件，不额外读会话、不改写投影。
    goals: presentGoals(rootId, projection.tasks, events, observations, members),
    messages: [...[...messages.values()].map(message => ({
      id: message.id, sentAt: message.sentAt, senderName: message.senderName,
      targetName: names.get(message.targetId) ?? message.targetId,
      content: message.content, status: delivered.get(message.id) === message.targetId ? 'delivered' : 'queued',
    })), ...relays.values()].map(message => ({ ...message, taskIds: referencedTaskIds(message.content, projection.tasks) })).sort((a, b) => (a.sentAt ?? Infinity) - (b.sentAt ?? Infinity)),
  }
}

