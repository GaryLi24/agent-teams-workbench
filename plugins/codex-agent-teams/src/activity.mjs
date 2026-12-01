import { activityData, communicationText, toolName } from './events.mjs'

/** 将公开正文和有界工具观测投影为成员时间线，不改变任务或通信事实。 */
export function projectActivities(events, memberIds) {
  const ordered = [...new Map(events.map(event => [event.id, event])).values()].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
  const allowed = new Set(memberIds), activities = new Map(), seenMessages = new Set()
  for (const event of ordered) {
    const data = event.data ?? {}
    // 子停止 Hook 的 sessionId 属于父线程，输出和结束事实属于明确的子线程。
    const agentId = event.type === 'SubagentStop' ? data.agentId : event.sessionId
    if (!allowed.has(agentId)) continue
    const turnId = event.type === 'SubagentStop' ? '' : event.turnId ?? ''
    const ending = ['Stop', 'SubagentStop', 'turn.completed', 'turn.interrupted', 'turn.error', 'SessionEnd'].includes(event.type)
    if (['assistant.commentary', 'assistant.final'].includes(event.type) || ending && data.text) {
      const phase = event.type === 'assistant.commentary' ? 'commentary' : 'final_answer'
      const body = communicationText(data.text)
      if (body.text || body.unavailableReason || data.unavailableReason) {
        const messageKey = `${agentId}:${turnId}:${phase}:${body.text}`
        // 父 Hook 无子 turnId 时，以同成员相同正文的最近最终输出去重。
        const duplicate = event.type === 'SubagentStop' && [...activities.values()].some(item => item.agentId === agentId && item.phase === phase && item.text === body.text && Math.abs(item.at - event.at) < 60000)
        if (!seenMessages.has(messageKey) && !duplicate) {
          seenMessages.add(messageKey)
          const id = `activity:${agentId}:message:${event.id}`
          activities.set(id, { id, agentId, turnId, kind: 'message', at: event.at, updatedAt: event.at, source: event.source, ...body, phase, status: 'returned', ...(data.truncated ? {truncated:true} : {}), ...(data.unavailableReason ? {unavailableReason:data.unavailableReason} : {}) })
        }
      }
    }
    if (data.callId && ['tool.started', 'tool.activity', 'PreToolUse', 'tool.output', 'PostToolUse'].includes(event.type)) {
      const id = `activity:${agentId}:tool:${data.callId}`, old = activities.get(id)
      const outputEvent = ['tool.output', 'PostToolUse'].includes(event.type)
      if (outputEvent && !old && !data.tool) continue
      const tool = old?.tool ?? toolName(data.tool), safe = activityData(tool, data.input, data.output)
      const summary = safe.input ? Object.values(safe.input)[0] : undefined
      const output = safe.output?.text
      let status = old?.status ?? 'running'
      if (outputEvent) status = safe.output?.isError || typeof safe.output?.exit_code === 'number' && safe.output.exit_code !== 0 ? 'failed' : 'returned'
      activities.set(id, { ...old, id, agentId, turnId: old?.turnId || turnId, kind:'tool', tool, at:old?.at ?? event.at, updatedAt:event.at, source:old?.source ?? event.source, status,
        ...(summary ? {summary} : {}), ...(output ? {output} : {}), ...(safe.truncated || data.truncated ? {truncated:true} : {}), ...(safe.unavailableReason || data.unavailableReason ? {unavailableReason:safe.unavailableReason || data.unavailableReason} : {}) })
    }
    if (ending) for (const [id, item] of activities) {
      if (item.agentId === agentId && item.kind === 'tool' && item.status === 'running' && (!turnId || !item.turnId || item.turnId === turnId)) activities.set(id, {...item,status:'unknown',updatedAt:event.at})
    }
  }
  const result = [...activities.values()].sort((a,b) => a.at - b.at || a.id.localeCompare(b.id)), bounded = [], activitiesTruncated = []
  for (const agentId of memberIds) {
    const items = result.filter(item => item.agentId === agentId)
    if (items.length > 100) activitiesTruncated.push(agentId)
    bounded.push(...items.slice(-100))
  }
  return { activities: bounded.sort((a,b) => a.at - b.at || a.id.localeCompare(b.id)), activitiesTruncated }
}
