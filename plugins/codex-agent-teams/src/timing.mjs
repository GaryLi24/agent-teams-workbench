/** 只用已观测原生轮次求团队忙碌区间并集；缺失开始／结束时不补造时间。 */
export function projectTiming(events, members, now) {
  const ids = new Set(members.map(member => member.id)), open = new Map(), intervals = []
  for (const event of events) {
    if (!ids.has(event.sessionId) || !event.turnId || !Number.isFinite(event.at)) continue
    const key = `${event.sessionId}:${event.turnId}`
    if (event.type === 'turn.started') {
      // 同一成员开始新轮次时，旧的未闭合区间已无法核对；不替它补造结束时间。
      for (const old of open.keys()) if (old.startsWith(`${event.sessionId}:`)) open.delete(old)
      open.set(key, event.at)
    }
    if (['turn.completed', 'turn.interrupted', 'turn.error'].includes(event.type) && open.has(key)) {
      const start = open.get(key); if (event.at >= start) intervals.push({ start, end: event.at }); open.delete(key)
    }
  }
  const fresh = new Set(members.filter(member => ['running', 'pendingInit', 'waitingApproval', 'waitingInput', 'inputRequested'].includes(member.state) && now - member.lastAt <= 120000).map(member => member.id))
  for (const [key, start] of open) if ([...fresh].some(id => key.startsWith(`${id}:`))) intervals.push({ start, end: Infinity })
  const periods = []
  for (const interval of intervals.sort((a, b) => a.start - b.start)) {
    const last = periods.at(-1)
    if (last && interval.start <= last.end) last.end = Math.max(last.end, interval.end)
    else periods.push({ ...interval })
  }
  const busy = fresh.size > 0
  const current = periods.find(period => period.end === Infinity), previous = periods.filter(period => period.end !== Infinity).at(-1)
  return { teamBusySince: busy ? current?.start : undefined, lastBusyDurationMs: !busy && previous ? previous.end - previous.start : undefined }
}
