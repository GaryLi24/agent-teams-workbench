import type { StateDotState } from '@deepseek-ai/dsh-client-ui-primitives'
import type { SessionStatus } from '@deepseek-ai/dsh-client-ui-session-status/client'
import type { TeamMemberView } from './types.ts'
import type { AgentVisualState } from './AgentSymbol.tsx'
import type { TeamActionProps } from './TeamAction.tsx'

/** 办公室使用官方状态；结束一轮不推导为任务完成。 */
export function memberVisualState(member: TeamMemberView, live?: SessionStatus): AgentVisualState {
  if (member.status === 'failed') return 'failed'
  if (member.status === 'provisioning') return 'provisioning'
  if (live?.pendingInteraction) return 'awaiting'
  if (live?.running ?? member.status === 'running') return 'running'
  if (member.lastTurnFailed) return 'failed'
  if (live?.completionUnread) return 'completed'
  return 'inactive'
}

/** 状态点复用官方 StateDot 语义：运行／启动中转圈，等待、失败与其余状态用既有静态色。 */
export function memberDotState(state: AgentVisualState): StateDotState {
  switch (state) {
    case 'running': case 'provisioning': return 'ongoing'
    case 'awaiting': case 'blocked': return 'warning'
    case 'failed': return 'error'
    case 'completed': return 'done'
    default: return 'idle'
  }
}

export function visualStateLabel(state: AgentVisualState, t: TeamActionProps['t'], interactionKind?: string): string {
  switch (state) {
    case 'completed': return t('memberStatus.turnEnded')
    case 'blocked': return t('blocked')
    case 'awaiting': return t(interactionKind === 'approval' ? 'memberStatus.approval'
      : interactionKind === 'plan-review' ? 'memberStatus.planReview'
      : interactionKind === 'question' ? 'memberStatus.question' : 'memberStatus.awaiting')
    case 'running': return t('memberStatus.running')
    case 'failed': return t('memberStatus.failed')
    case 'provisioning': return t('memberStatus.provisioning')
    case 'idle': return t('memberStatus.idle')
    case 'inactive': return t('memberStatus.inactive')
  }
}
