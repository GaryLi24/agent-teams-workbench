import type { Member } from '../types'
import type { AgentVisualState } from './AgentSymbol'

/** 仅映射 Codex 明确状态；过期和缺失状态不触发工作或休息动画。 */
export function officeState(member: Member): AgentVisualState {
  if (member.stale) return 'unknown'
  switch (member.state) {
    case 'running': return 'running'
    case 'pendingInit': return 'provisioning'
    case 'completed': return 'completed'
    case 'errored': return 'failed'
    case 'waitingApproval': case 'waitingInput': case 'inputRequested': return 'awaiting'
    case 'interrupted': return 'blocked'
    case 'shutdown': case 'sessionEnded': return 'inactive'
    default: return 'unknown'
  }
}
