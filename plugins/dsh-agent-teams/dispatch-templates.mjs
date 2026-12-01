/**
 * 任务板派发给成员的固定提示文案。
 * 这些消息由插件自己写入成员会话，不是用户直派指令；指令时间线与计数必须排除，避免重复计数。
 */
export const TASK_DISPATCH_MARKERS = [
  '请执行我从任务板直接交给你的任务。',
  '任务已通过官方任务板登记给你。',
]

/** 仅识别完整派发结构，用户引用其中一句话时仍保留为真实指令。 */
export function isTaskDispatchTemplate(text) {
  const lines = text.trim().split(/\r?\n/)
  if (lines.length < 3 || lines[0] !== TASK_DISPATCH_MARKERS[0] || !lines[2].startsWith(TASK_DISPATCH_MARKERS[1])) return false
  try {
    const data = JSON.parse(lines[1])
    return Boolean(data && typeof data === 'object' && typeof data.task_id === 'string'
      && Number.isSafeInteger(data.expected_revision) && data.expected_revision > 0
      && typeof data.owner === 'string' && typeof data.subject === 'string' && typeof data.description === 'string'
      && Array.isArray(data.blocked_by) && Array.isArray(data.write_scopes))
  } catch { return false }
}
