import { LoaderCircle } from 'lucide-react'
import { status } from '../member'
import type { Member } from '../types'
import { AgentSymbol, agentColorStyle, agentSymbolRole, type AgentAppearance } from './AgentSymbol'
import { officeState } from './state'

/** 状态色与身份色各自只有一个来源；未知／过期不显示执行动画。 */
export function MemberStatus({ member }: { member: Member }) {
  const state = officeState(member)
  return <span className="member-state-dot" data-state={state} role="img" aria-label={status(member)}>{['running', 'provisioning'].includes(state) && <LoaderCircle size={14} aria-hidden="true"/>}</span>
}
export function MemberIdentity({ member, appearance, avatar = true }: { member: Member; appearance: AgentAppearance; avatar?: boolean }) {
  const role = appearance.roles.get(member.id) ?? agentSymbolRole(member), tone = appearance.tones.get(member.id)
  return <span className="member-identity" style={agentColorStyle(role, tone)}>{avatar && <AgentSymbol role={role} tone={tone} state={officeState(member)}/>}<span>{member.name}</span></span>
}
