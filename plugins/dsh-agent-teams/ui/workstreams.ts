import type { TeamBriefView, TeamGoalTaskView, TeamGoalView, TeamMessageView, TeamReplyView, TeamView, TeamWorkstreamReading } from './types'

export interface Workstream {
  id: string; title: string; instructions: TeamGoalView[]; tasks: TeamGoalTaskView[]; messages: TeamMessageView[]; replies: TeamReplyView[]
  inferredTasks: Set<string>; inferredMessages: Set<string>; inferredReplies: Set<string>; reading?: TeamWorkstreamReading; unlinked?: boolean
}

/** 没有模型概括时取首个非空短句；完整原文仍保留在详情，不能将其当语义归组。 */
export function instructionTitle(text: string): string {
  const first = text.trim().split(/\n/u).find(line => line.trim())?.replace(/^#+\s*/u, '').trim() ?? ''
  return first.length > 42 ? `${first.slice(0, 42)}…` : first || '附件任务'
}

/** 只读阅读组；明确工具来源始终优先，摘要过期不得覆盖新指令与真实任务状态。 */
export function workstreams(view: TeamView, brief: TeamBriefView | null): Workstream[] {
  const instructions = [...(view.goals?.instructions ?? [])].sort((a, b) => a.sentAt - b.sentAt || a.seq - b.seq)
  const used = new Set<string>(), usedTasks = new Set<string>(), usedMessages = new Set<string>(), usedReplies = new Set<string>()
  const rows: Workstream[] = []
  const snapshots = new Map((brief?.sourceTasks ?? []).map(task => [task.id, task.revision]))
  const taskFacts = new Map([...(view.goals?.unattributed ?? []), ...instructions.flatMap(goal => goal.tasks)].map(task => [task.id, task]))
  // 未读到根来源时仍展示真实登记步骤，不能拿内部任务标题冒充用户需求。
  for (const task of view.tasks) if (task.status !== 'deleted' && !taskFacts.has(task.id)) taskFacts.set(task.id, {
    ...task, firstSeenAt: 0, updatedAt: 0, blocked: task.blockedBy.some(id => view.tasks.find(row => row.id === id)?.status !== 'completed'), confidence: 'none',
  } as TeamGoalTaskView)
  const add = (goals: TeamGoalView[], reading?: TeamWorkstreamReading) => {
    const ids = new Set(goals.map(goal => goal.id))
    const directTasks = goals.flatMap(goal => goal.tasks)
    const requested = new Set([...directTasks.map(task => task.id), ...(reading?.taskIds ?? [])])
    const tasks = [...taskFacts.values()].filter(task => requested.has(task.id) && !usedTasks.has(task.id) && !instructions.some(goal => !ids.has(goal.id) && goal.tasks.some(row => row.id === task.id && ['source', 'tool'].includes(row.confidence))))
    const taskIds = new Set(tasks.map(task => task.id))
    const inferredTasks = new Set(tasks.filter(task => !directTasks.some(row => row.id === task.id && ['source', 'tool'].includes(row.confidence))).map(task => task.id))
    const messages = view.messages.filter(message => !usedMessages.has(message.id) && (message.taskIds?.length
      ? message.taskIds.every(id => taskIds.has(id))
      : reading?.messageIds.includes(message.id)))
    const replies = (view.goals?.replies ?? []).filter(reply => !usedReplies.has(reply.id) && (reply.taskIds.length
      ? reply.taskIds.every(id => taskIds.has(id)) : reading?.replyIds?.includes(reply.id)))
    replies.forEach(reply => usedReplies.add(reply.id))
    goals.forEach(goal => used.add(goal.id)); tasks.forEach(task => usedTasks.add(task.id)); messages.forEach(message => usedMessages.add(message.id))
    const fresh = reading && tasks.every(task => view.tasks.find(row => row.id === task.id)?.revision === snapshots.get(task.id))
      && reading.taskIds.every(id => taskIds.has(id)) && reading.messageIds.every(id => messages.some(message => message.id === id)) && (reading.replyIds ?? []).every(id => replies.some(reply => reply.id === id)) && !brief?.stale
    rows.push({ id: goals[0]!.id, title: reading?.title ?? instructionTitle(goals[0]!.text), instructions: goals, tasks, messages, replies, inferredTasks,
      inferredMessages: new Set(messages.filter(message => !message.taskIds?.length).map(message => message.id)), inferredReplies: new Set(replies.filter(reply => !reply.taskIds.length).map(reply => reply.id)), reading: fresh ? reading : undefined })
  }
  for (const reading of brief?.workstreams ?? []) {
    const goals = instructions.filter(goal => reading.instructionIds.includes(goal.id))
    if (!goals.length || goals.some(goal => used.has(goal.id)) || goals[0]!.id !== reading.id) continue
    add(goals, reading)
  }
  for (const goal of instructions) if (!used.has(goal.id)) add([goal])
  rows.sort((a, b) => Math.max(...b.instructions.map(goal => goal.sentAt)) - Math.max(...a.instructions.map(goal => goal.sentAt)))
  const tasks = [...taskFacts.values()].filter(task => !usedTasks.has(task.id))
  const messages = view.messages.filter(message => !usedMessages.has(message.id))
  const replies = (view.goals?.replies ?? []).filter(reply => !usedReplies.has(reply.id))
  if (tasks.length || messages.length || replies.length) rows.push({ id: '__unlinked__', title: '待关联记录', instructions: [], tasks, messages, replies, inferredReplies: new Set(), inferredTasks: new Set(tasks.map(task => task.id)), inferredMessages: new Set(), unlinked: true })
  return rows
}

/** 进度只计任务卡；阅读归组、轮次答复和用户验收分别表达。 */
export function workstreamState(row: Workstream) {
  const total = row.tasks.length, done = row.tasks.filter(task => task.status === 'completed').length
  const active = row.tasks.filter(task => task.status === 'in_progress').length
  const blocked = row.tasks.filter(task => task.status !== 'completed' && task.blocked).length
  const latest = row.instructions.at(-1)
  const status = active ? 'running' : blocked ? 'blocked'
    : latest?.completion?.status === 'failed' ? 'failed'
    : latest?.completion?.status === 'running' ? 'running'
    : total && done < total ? 'pending'
    : total && done === total && !row.inferredTasks.size && latest?.completion?.status === 'completed' ? 'completed'
    : latest?.completion?.status === 'responded' ? 'responded' : 'unknown'
  const labels = { running: '进行中', blocked: '等待前置', failed: '执行异常', pending: '待处理', completed: '步骤完成', responded: '已回复', unknown: '待核对' }
  return { status, label: labels[status], total, done, active, blocked }
}
