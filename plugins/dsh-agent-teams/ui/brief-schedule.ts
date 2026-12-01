/** 解读自动排程：只做有界退避，避免重复请求与紧密循环。 */
// 连续失败上限：首轮重试按服务端 interval，达到上限后降为低频复查，24/7 最多约 12 次/小时。
export const BRIEF_MAX_ATTEMPTS = 3
// 客户端比服务端 attempts 时间戳略晚触发，留 1 秒余量避免每次重试都撞上 GARY_TEAM_BRIEF_THROTTLE。
export const BRIEF_RETRY_SLACK = 1000
// 连续失败达到上限后的低频复查间隔；仍远大于 90 秒限频，且不依赖用户点击。
export const BRIEF_REARM = 300000

/**
 * 失败后的下一次等待时间。`failures` 是已连续失败的次数（从 1 开始），`interval` 是服务端本次的
 * 限频窗口（有新通信 10 秒，纯任务变化 90 秒）。返回值永远不小于 interval + 余量，不存在紧密重试。
 */
export function briefRetryDelay(failures: number, interval: number): number {
  const bounded = Number.isFinite(interval) && interval > 0 ? interval : 90000
  return failures >= BRIEF_MAX_ATTEMPTS ? Math.max(BRIEF_REARM, bounded + BRIEF_RETRY_SLACK) : bounded + BRIEF_RETRY_SLACK
}
