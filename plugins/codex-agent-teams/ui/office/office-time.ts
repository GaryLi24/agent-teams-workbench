// 固定本地时段表达日常作息，不请求定位，也不假装计算真实日出日落。
const stops = [[0, 0, 0], [5, 0, 0], [7, .5, .65], [11, 1, 0], [16, .9, .1], [18, .25, 1], [20, 0, 0], [24, 0, 0]] as const
export function officeDaylight(hour: number) {
  const h = ((hour % 24) + 24) % 24
  const index = stops.findIndex(stop => stop[0] > h)
  const a = stops[index - 1]!, b = stops[index]!
  const t = (h - a[0]) / (b[0] - a[0]), blend = t * t * (3 - 2 * t)
  const day = a[1] + (b[1] - a[1]) * blend, dusk = a[2] + (b[2] - a[2]) * blend
  return { day, dusk, lamp: 1 - day * .72 }
}
export function officeClock(date: Date) {
  const minute = date.getMinutes(), hour = date.getHours()
  return { hourAngle: -(hour % 12 + minute / 60) * Math.PI / 6, minuteAngle: -minute * Math.PI / 30 }
}
export const officeLocalHour = (date: Date) => date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600
// 对齐半分钟边界，避免长期累计漂移；每次唤醒重新读取系统时间。
export const officeTimeDelay = (now: number) => 30_000 - ((now % 30_000) + 30_000) % 30_000
