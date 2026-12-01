import type { Message, Snapshot, WorkTask } from './types'

export type MessageBodyStatus = 'observed' | 'sender_recorded' | 'encrypted' | 'truncated' | 'tool_only'
export type MessageFilter = 'all' | 'needs_body' | 'readable' | 'tool_only' | 'unlinked'
export type AttentionType = 'unreadable_body' | 'work_gap' | 'result_pending_acceptance' | 'stale_state' | 'missing_message_ref'
export type Attention = { id: string; type: AttentionType; targetId: string; at: number; label: string; messageId?: string; workId?: string; ownerId?: string }

export const bodyStatus = (message: Message): MessageBodyStatus => {
  if (message.bodySource === 'sender-record' && message.text) return 'sender_recorded'
  if (message.unavailableReason === 'encrypted') return 'encrypted'
  if (message.truncated) return 'truncated'
  if (message.text) return 'observed'
  return 'tool_only'
}

export const bodyStatusLabel: Record<MessageBodyStatus, string> = {
  observed: '已观测正文', sender_recorded: '发送者登记原文', encrypted: '宿主密文，正文不可恢复',
  truncated: '正文已截断', tool_only: '仅有调用事实，无正文',
}

export const filterLabel: Record<MessageFilter, string> = {
  all: '全部', needs_body: '正文缺失或截断', readable: '可读正文', tool_only: '仅调用事实', unlinked: '未关联任务',
}

export function matchesMessageFilter(message: Message, filter: MessageFilter) {
  const status = bodyStatus(message)
  if (filter === 'needs_body') return status === 'encrypted' || status === 'truncated'
  if (filter === 'readable') return status === 'observed' || status === 'sender_recorded'
  if (filter === 'tool_only') return status === 'tool_only'
  if (filter === 'unlinked') return !message.workId
  return true
}

export function attentionItems(snapshot: Snapshot): Attention[] {
  const items: Attention[] = []
  for (const message of snapshot.messages || []) {
    const status = bodyStatus(message)
    if (status === 'encrypted' || status === 'truncated') items.push({ id: `unreadable_body:${message.id}`, type: 'unreadable_body', targetId: message.id, messageId: message.id, at: message.at, label: bodyStatusLabel[status] })
  }
  for (const member of snapshot.members || []) {
    if (member.workGap) items.push({ id: `work_gap:${member.id}`, type: 'work_gap', targetId: member.id, ownerId: member.id, at: member.lastAt, label: '运行但工作未登记' })
    if (member.stale) items.push({ id: `stale_state:${member.id}`, type: 'stale_state', targetId: member.id, ownerId: member.id, at: member.lastAt, label: '状态待确认' })
  }
  const messages = new Set((snapshot.messages || []).map(message => message.id))
  for (const task of snapshot.tasks || []) {
    if ((task.result || task.resultEvidence) && (task.acceptanceStatus || 'pending') === 'pending') items.push({ id: `result_pending_acceptance:${task.id}`, type: 'result_pending_acceptance', targetId: task.id, workId: task.id, ownerId: task.ownerId, at: task.updatedAt, label: `结果待独立验收：${task.title || task.id}` })
    const missing = (task.evidenceRefs || []).filter(ref => ref.kind === 'message' && !messages.has(ref.reference))
    if (missing.length) items.push({ id: `missing_message_ref:${task.id}`, type: 'missing_message_ref', targetId: task.id, workId: task.id, ownerId: task.ownerId, at: task.updatedAt, label: `缺失通讯证据：${missing.length} 条` })
  }
  return items.sort((a, b) => b.at - a.at || a.id.localeCompare(b.id))
}

export function missingMessageRefs(task: WorkTask, snapshot: Snapshot) {
  const messages = new Map((snapshot.messages || []).map(message => [message.id, message]))
  return (task.evidenceRefs || []).filter(ref => ref.kind === 'message' && !messages.has(ref.reference))
}
