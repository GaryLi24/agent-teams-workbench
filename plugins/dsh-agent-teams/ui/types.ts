import type { ContentBlock } from '@deepseek-ai/dsh-llm/types'
export type { TeamTaskAction, TeamTaskId, TeamTaskView } from '@deepseek-ai/dsh-agent-team/types'
export interface TeamMemberView {
  id: import('@deepseek-ai/dsh-session/types').SessionId
  name: string
  role: 'lead' | 'teammate'
  status: 'running' | 'inactive' | 'provisioning' | 'failed'
  description?: string
  provider?: string
  context?: string
  model?: string
  diagnostics: string[]
  /** 最近真实 turn/end 为 error；下一轮开始即清除，不影响成员可续作身份。 */
  lastTurnFailed?: boolean
  source?: 'subagent'
  subagentMode?: 'one-shot' | 'continuable' | 'external'
  parentSessionId?: import('@deepseek-ai/dsh-session/types').SessionId
  depth?: number
}
export interface TeamMessageView {
  id: string
  sentAt: number | undefined
  senderName: string
  targetName: string
  content: ContentBlock[]
  status: 'queued' | 'delivered' | 'received' | 'recorded'
  /** 正文明确引用的任务 ID；空列表表示无法核对关联。 */
  taskIds?: string[]
}
/** 目标时间线：只由根会话事件派生，标注每条任务的归属证据等级。 */
export type GoalConfidence = 'source' | 'tool' | 'late' | 'window' | 'none'
export interface TeamGoalTaskView {
  id: string
  subject: string
  status: 'pending' | 'in_progress' | 'completed'
  ownerId?: string
  ownerName?: string
  /** 首次出现该任务的 team/task 事件时间；0 表示日志里没有可核对登记时间。 */
  firstSeenAt: number
  /** 最近一次 revision 的事件时间。 */
  updatedAt: number
  /** 当前 completed 连续段进入 completed 的真实事件时间；重开或缺失时不设置。 */
  completedAt?: number
  /** 来自真实 team/task 事件的状态流转（最多保留最近 12 次），没有事件时间不编造。 */
  transitions?: Array<{ status: TeamGoalTaskView['status'] | 'deleted'; time: number; ownerId?: string }>
  blockedBy: string[]
  blocked: boolean
  confidence: GoalConfidence
}
/** 目标完成口径：tasks=严格按任务卡；turn=无任务卡时按真实 turn 结束；none=无法核对。 */
export interface TeamGoalCompletion {
  status: 'completed' | 'responded' | 'running' | 'pending' | 'failed' | 'unknown'
  basis: 'tasks' | 'turn' | 'none'
  /** 仅 completed 且有可信事件时间时设置；缺失时界面显示「未记录」。 */
  completedAt?: number
  /** completedAt - sentAt；缺失可信时间时不设置，绝不用 0 冒充。 */
  durationMs?: number
  /** 按 turn 判定时记录官方结束原因 kind，供中性文案映射。 */
  turnEndKind?: string
}
/** 根会话 assistant 回答：文本来自官方 assistant/message 的 text 块，不做正则清洗。 */
export interface TeamGoalAnswerView {
  /** task-reference 为正文明确引用任务；window 仅表示指令后的回复位置。 */
  basis?: 'task-reference' | 'window'
  status: 'replied' | 'running' | 'incomplete' | 'waiting' | 'unavailable' | 'none'
  text?: string
  textLength?: number
  truncated?: boolean
  seq?: number
  at?: number
  turn?: number | null
  /** 官方 TurnEndReason.kind 原值；未知时缺省。 */
  turnEndKind?: string
}
export interface TeamGoalView {
  id: string
  /** root=用户对主控的指令；direct=用户直接发给成员的指令。旧载荷缺省按 root 处理。 */
  kind?: 'root' | 'direct'
  /** 仅直派指令：真实成员身份与显示名。 */
  memberId?: string
  memberName?: string
  seq: number
  sentAt: number
  turn: number | null
  /** 用户原文截断，不得由任务标题或摘要合成。 */
  text: string
  textLength: number
  truncated: boolean
  attachments: number
  tasks: TeamGoalTaskView[]
  /** 完成状态与时间来自任务卡或真实 turn 结束；旧载荷缺省时 UI 回退按任务卡状态计算。 */
  completion?: TeamGoalCompletion
  /** 用户指令对应的根会话最终回答；直派指令没有该字段。 */
  answer?: TeamGoalAnswerView
}
export interface TeamReplyView extends TeamGoalAnswerView { id: string; taskIds: string[] }
export interface TeamGoalsView {
  /** 未被任何指令时间窗选中的真实主控回复，供任务归组和全文查找。 */
  replies?: TeamReplyView[]; omittedReplies?: number
  instructions: TeamGoalView[]
  unattributed: TeamGoalTaskView[]
  readability: 'full' | 'no-instructions'
  omittedInstructions: number
  /** 顶部「指令完成 X / Y」的唯一事实源：宿主派生，UI 不重算。 */
  counts: { instructions: number; completed: number }
  /** 最近 10 条之外未展示的直派指令数。 */
  directOmitted?: number
  /** 无法读取记录窗口的续作成员数（例如未被观测到的成员）。 */
  membersUnread?: number
  /** 成员会话记录窗口被截断（每成员最多读取最近 100 条），更早的直派未计入。 */
  windowNote?: boolean
}

export interface TeamView {
  members: TeamMemberView[]
  tasks: import('@deepseek-ai/dsh-agent-team/types').TeamTaskView[]
  messages: TeamMessageView[]
  messagesTruncated?: boolean
  messageWarnings?: string[]
  /** 兼容旧字段：等于当前团队忙碌区间的起点。 */
  executionStartedAt?: number
  /** 团队忙碌区间起点（根 + 成员 turn 并集）；仅忙碌时可信。 */
  teamBusySince?: number
  /** 上一段已完成忙碌区间的总时长（毫秒）；仅全员空闲时可信。 */
  lastBusyDurationMs?: number
  /** 是否有任意 agent（含主控）正在执行。 */
  busyNow?: boolean
  /** 用户指令 → 任务拆解时间线；老客户端忽略该字段也不影响其他视图。 */
  goals?: TeamGoalsView
  /** 普通会话自动子 Agent 的只读观测观测视图。 */
  readOnly?: 'automatic-subagents'
}
export type Result<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: { readonly code: string; readonly message: string } }
export type TeamTaskMutationResult = Result<import('@deepseek-ai/dsh-agent-team/types').TeamTaskView>

/** 模型整理仅供阅读，不能写回官方任务状态。 */
export interface TeamBriefView {
  workstreams?: TeamWorkstreamReading[]
  sourceInstructions?: string[]; omittedInstructions?: number; sourceReplies?: string[]; omittedReplies?: number
  headline: string; now: string; done: string | null; blocker: string | null; next: string | null; evidence: string[]
  tasks: { id: string; title: string; now: string | null; done: string | null; blocker: string | null; next: string | null; evidence: string[] }[]
  messages: { id: string; dialogue: string | null; kind: 'request' | 'progress' | 'handoff' | 'blocker' | 'other'; evidence: string[] }[]
  generatedAt: number; sourceKey: string; model: string; stale: boolean
  sourceTasks: { id: string; revision: number }[]; sourceMessages: string[]; omittedTasks: number; omittedMessages: number
}

/** 办公室物件与浮窗共用选择；不携带已移除图谱的节点坐标。 */
export type TeamSelection =
  | { readonly type: 'member'; readonly member: TeamMemberView }
  | { readonly type: 'task'; readonly task: import('@deepseek-ai/dsh-agent-team/types').TeamTaskView }
  | { readonly type: 'message'; readonly message: TeamMessageView }

/** 语义归组是只读阅读层；不代表官方任务关系或验收结论。 */
export interface TeamWorkstreamReading {
  id: string; title: string; instructionIds: string[]; taskIds: string[]; messageIds: string[]; replyIds?: string[]
  now: string | null; done: string | null; blocker: string | null; next: string | null; evidence: string[]
}
