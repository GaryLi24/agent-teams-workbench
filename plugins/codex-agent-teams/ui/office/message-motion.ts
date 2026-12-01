export type MessageMotionPlan = { seen: Set<string>; flights: Map<string, { messageId: string; until: number }> }
const flightDuration = 2400

/** 办公室按真实消息 ID 播放增量；历史、状态更新及恢复可见时不补播。 */
export function planMessageMotion(previous: MessageMotionPlan | undefined, messages: readonly { id: string }[], now: number, immediate: boolean): MessageMotionPlan {
  const seen = new Set(messages.map(message => message.id))
  const flights: MessageMotionPlan['flights'] = new Map()
  if (previous && !immediate) for (const message of messages) {
    const old = previous.flights.get(message.id)
    if (old && old.until > now) flights.set(message.id, old)
    else if (!previous.seen.has(message.id)) flights.set(message.id, { messageId: message.id, until: now + flightDuration })
  }
  return { seen, flights }
}
