// 场景只消费 Codex 观测字段，不依赖 DSH 会话或任务运行时。
export type { Member as TeamMemberView } from '../types'
export type TeamTaskView = { status: string; ownerId?: string; ownerName?: string }
