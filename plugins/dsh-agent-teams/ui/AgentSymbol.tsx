import type { CSSProperties, ReactNode } from 'react'
import type { TeamMemberView as TeamMember } from './types.ts'
import css from './AgentSymbol.module.css'

export type AgentSymbolRole = 'team' | 'lead' | 'developer' | 'researcher' | 'reviewer' | 'planner' | 'designer' | 'tester' | 'operator'
export type AgentVisualState = 'running' | 'awaiting' | 'completed' | 'blocked' | 'failed' | 'provisioning' | 'idle' | 'inactive'
export interface AgentAppearance {
  roles: Map<string, AgentSymbolRole>
  tones: Map<string, number>
}

export function agentSymbolRole(member: TeamMember): AgentSymbolRole {
  if (member.role === 'lead') return 'lead'
  const source = `${member.name} ${member.description ?? ''}`.toLowerCase()
  if (/research|analyst|investigat|研究|调研/u.test(source)) return 'researcher'
  if (/review|audit|审查|审核/u.test(source)) return 'reviewer'
  if (/test|\bqa\b|coverage|verify|validation|测试|覆盖|验证/u.test(source)) return 'tester'
  if (/design|\bui\b|\bux\b|设计|交互/u.test(source)) return 'designer'
  if (/plan|writer|document|规划|计划|方案|文档|整理/u.test(source)) return 'planner'
  if (/operator|ops|deploy|runtime|launch|运维|部署|启动|运行|环境/u.test(source)) return 'operator'
  if (/analysis|分析/u.test(source)) return 'researcher'
  return 'developer'
}

/** 同一成员固定造型与色阶，同类成员只换色阶，不改成其他角色。 */
export function assignAgentSymbols(members: readonly TeamMember[], previous: AgentAppearance): AgentAppearance {
  const roles = new Map(previous.roles)
  const tones = new Map(previous.tones)
  for (const member of members) {
    if (roles.has(member.name)) continue
    const role = agentSymbolRole(member)
    const count = [...roles.values()].filter(value => value === role).length
    roles.set(member.name, role)
    tones.set(member.name, role === 'lead' ? 0 : count)
  }
  return { roles, tones }
}

const palettes: Record<Exclude<AgentSymbolRole, 'team'>, { light: readonly string[]; dark: readonly string[] }> = {
  // 主控保持用户确认的金黄；浅色身份以鲜明色调区分，不靠深褐或灰化压暗。
  lead: { light: ['#F6C453'], dark: ['#F6C453'] },
  developer: { light: ['#249C64','#7E9F28','#28A681','#169F8F'], dark: ['#46CF8D','#A0DE5B','#91E8C1','#30D4AD'] },
  researcher: { light: ['#159DBB','#228CCA','#3DA8BE','#0D9F9B'], dark: ['#4CC9E8','#65B8F5','#A2E9F5','#48D7C6'] },
  reviewer: { light: ['#E57C3A','#D98E27','#E79764','#DC6C50'], dark: ['#FF925B','#FFB24D','#FFC59A','#FF8C7B'] },
  planner: { light: ['#608AE0','#4A9ACB','#7C8ED8','#4C80C9'], dark: ['#80A7FF','#62BCEB','#B4BCFF','#6E95F0'] },
  designer: { light: ['#D76494','#E0788F','#C879B0','#D85582'], dark: ['#F58CB6','#FF9DAA','#E7AADE','#F177A6'] },
  tester: { light: ['#8FAE2F','#A1A22A','#79A83E','#A0AD42'], dark: ['#B8CF54','#D4D75D','#A5DC72','#D1E598'] },
  operator: { light: ['#A271D1','#AF78C7','#A58BDF','#B46CB1'], dark: ['#C4A0F4','#DBA4EE','#B3ADF7','#E291D0'] },
}

/** 图标与所属任务共用同一色阶，主题切换由各自作用域的 CSS 处理。 */
/** 身份色（浅色值）：3D 场景光环等需要真实颜色的地方复用同一套色板，不另造状态色。 */
export function agentColor(role: AgentSymbolRole, tone = 0): string | undefined {
  if (role === 'team') return undefined
  const palette = palettes[role]
  const index = role === 'lead' ? 0 : tone
  const hue = ((index - palette.dark.length) * 137.508 + Object.keys(palettes).indexOf(role) * 31) % 360
  return palette.light[index] ?? `hsl(${hue} 55% 39%)`
}

export function agentColorStyle(role: AgentSymbolRole, tone = 0): CSSProperties | undefined {
  if (role === 'team') return undefined
  const palette = palettes[role]
  const index = role === 'lead' ? 0 : tone
  const hue = ((index - palette.dark.length) * 137.508 + Object.keys(palettes).indexOf(role) * 31) % 360
  return { '--agent-light': agentColor(role, tone), '--agent-dark': palette.dark[index] ?? `hsl(${hue} 65% 75%)` } as CSSProperties
}

// 与办公室同一套原创小鸟比例，块面与角色配件在小尺寸下仍可辨认。
function Face({ role, state }: { role: AgentSymbolRole; state: AgentVisualState }) {
  const asleep = state === 'inactive' || state === 'idle'
  const happy = state === 'completed'
  return <g className={css.face} stroke="#364133" strokeWidth="1.45">
    <g className={css.eyes}>
      {happy ? <path d="M8.5 15.5q1.5-2 3 0m8-0q1.5-2 3 0" fill="none" />
        : asleep ? <path d="M9 16h2m9 0h2" /> : <><path d="M10 14.5v2.2m11-2.2v2.2" /><circle cx="10.3" cy="14.6" r=".35" fill="#fff5da" stroke="none" /></>}
    </g>
    <path d="m12 18 4-1 5 2-4 3-5-1Z" fill="#cba15f" stroke="#af874a" strokeWidth=".5" />
    <path d="m12.8 19.5 6.7.2" fill="none" stroke="#ac7c41" strokeWidth=".6" />
    {['researcher', 'reviewer', 'tester', 'planner'].includes(role) && <g stroke="#52634e" fill="none" strokeWidth="1"><rect x="7.2" y="12.8" width="6" height="5" rx="1.7" /><rect x="17.7" y="12.8" width="6" height="5" rx="1.7" /><path d="M13.2 14.7h4.5" /></g>}
    {state === 'failed' && <path d="m8 12 4 1m7 0 4-1" />}
  </g>
}

export function AgentSymbol({ role, tone = 0, state = 'idle', className }: {
  role: AgentSymbolRole; tone?: number | undefined; state?: AgentVisualState; className?: string | undefined
}) {
  const accessories: Partial<Record<AgentSymbolRole, ReactNode>> = {
    lead: <g stroke="#867647" strokeWidth=".6"><path d="m5 10 2-5 9-2 9 4 1 5-10-1Z" fill="#b8a369" /><path d="m15 9 12 1 2 3-13-1Z" fill="#96864e" /><path d="m14 5 4-.4 1.2 2.5-4.7.4Z" fill="#eee0ae" stroke="none" /></g>,
    designer: <g fill="#a17c78" stroke="#795b56" strokeWidth=".6"><path d="m5 11 1-4 8-3 9 2 4 5-8 2Z" /><path d="m16 4 1-2 2 1-1 3Z" /></g>,
    developer: <g fill="#475e50" stroke="#394d40" strokeWidth=".6"><path d="M5 16V10Q6 2 16 2t11 8v6h-2v-6Q24 4 16 4T7 10v6Z" /><rect x="3.8" y="12" width="4.3" height="8" rx="1.5" /><rect x="24" y="12" width="4" height="8" rx="1.5" /></g>,
    operator: <g fill="#677f80" stroke="#465f5d" strokeWidth=".7"><path d="M4 15v-5Q5 3 16 3t12 7v5h-2v-5Q25 5 16 5T6 10v5Z" /><rect x="3" y="12" width="4" height="8" rx="1" /><rect x="25" y="12" width="4" height="8" rx="1" /><path d="M27 19v3h-5" fill="none" /></g>,
    team: <path d="m5 10 2-5 10-2 9 5v4l-10-1Z" fill="#a0ad82" stroke="#6d7f58" strokeWidth=".6" />,
  }
  const index = role === 'lead' ? 0 : tone % 4
  return <svg viewBox="0 0 32 32" className={`${css.character} ${className ?? ''}`} style={agentColorStyle(role, tone)} aria-hidden="true" data-agent-symbol={role} data-state={state} data-tone={index}>
    <g key={state} className={css.body}>
      <path d="m6 31 1-6 8-3 10 3 2 6Z" fill="currentColor" fillOpacity=".72" />
      <path d="m15 24 3 1 2 6h-6Z" fill="#d7d2b9" />
      <path d="m4 11 4-6 10-2 9 6 1 11-5 5-13 1-6-6Z" fill="#e5dfc5" stroke="#b7bba0" strokeWidth=".6" />
      <path d="m4 11 4-6 1 13 4 7-3 1-6-6Z" fill="#cbd0af" />
      <Face role={role} state={state} />
      {accessories[role]}
    </g>
    {state === 'awaiting' && <g><circle cx="27" cy="5" r="4.5" fill="#d9ba7b" /><path d="M27 2.5v2.8m0 1.5v.3" stroke="#4d5135" strokeWidth="1.2" strokeLinecap="round" /></g>}
    {state === 'failed' && <path d="m24 2 6 6m0-6-6 6" stroke="#cd957a" strokeWidth="1.8" strokeLinecap="round" />}
  </svg>
}
