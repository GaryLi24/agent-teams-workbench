import { Check, ChevronDown } from 'lucide-react'
import { Button, Select, Tip } from '../controls'
import type { Member } from '../types'
import { status } from '../member'
import type { AgentAppearance } from './AgentSymbol'
import { MemberIdentity, MemberStatus } from './MemberIdentity'

/** 只切换和查看本地执行记录；不创建成员，不增加对子线程的投递能力。 */
export function MemberSwitcher({ members, currentId, appearance, onSelect }: { members: Member[]; currentId: string; appearance: AgentAppearance; onSelect: (member: Member) => void }) {
  const member = members.find(item => item.id === currentId) ?? members[0]
  if (!member) return null
  return <div className="member-switcher">
    <Tip label={`${member.name} · ${status(member)} · 查看执行记录`}><Button variant="ghost" className="member-switch-primary" aria-label={`查看 ${member.name} 的执行记录`} onClick={() => onSelect(member)}><MemberStatus member={member}/><MemberIdentity member={member} appearance={appearance}/></Button></Tip>
    <Select.Root value={member.id} onValueChange={id => { const target = members.find(item => item.id === id); if (target) onSelect(target) }}>
      <Select.Trigger className="member-switch-trigger" aria-label="切换成员"><ChevronDown size={18}/></Select.Trigger>
      <Select.Portal><Select.Content className="member-switch-menu" position="popper" side="top" align="end" sideOffset={6} collisionPadding={8}><Select.Viewport>{members.map(item => <Select.Item key={item.id} value={item.id} className="member-switch-option"><MemberStatus member={item}/><Select.ItemText className="member-choice-name"><MemberIdentity member={item} appearance={appearance} avatar={false}/></Select.ItemText><Select.ItemIndicator className="member-choice-check"><Check size={14}/></Select.ItemIndicator></Select.Item>)}</Select.Viewport></Select.Content></Select.Portal>
    </Select.Root>
  </div>
}
