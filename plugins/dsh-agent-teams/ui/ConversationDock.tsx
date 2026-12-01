import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Button, IconChevronDownOutlineMedium, Menu, StateDot, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { SessionStatusSnapshot } from '@deepseek-ai/dsh-client-ui-session-status/client'
import { AgentSymbol, agentColorStyle, agentSymbolRole, type AgentSymbolRole } from './AgentSymbol'
import { memberDotState, memberVisualState, visualStateLabel } from './member-state'
import { tasksForMember } from './office-layout'
import type { TeamBriefView, TeamMemberView, TeamTaskView, TeamView } from './types'
import { taskReading } from './FieldJournal'
import type { TeamActionProps } from './TeamAction'
import shell from './WorkbenchShell.module.css'

const dockEdge = 12
const dockTop = 64
const dockMinWidth = 320
const dockMinHeight = 300
// 四边与四角共用一套命中区；收起态不渲染，避免遮挡 28px 工具条。
const dockEdges = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as const
type DockEdge = typeof dockEdges[number]
const anchor = (position: number, range: number) => range > 0 ? Math.max(0, Math.min(1, position / range)) : 0
const bounded = (size: number, min: number, max: number) => Math.max(0, Math.min(max, Math.max(min, size)))
type DockBox = { left: number; top: number; width: number; height: number; frameWidth: number; frameHeight: number }
type DockGesture = DockBox & { id: number; startX: number; startY: number; edge?: DockEdge; moved: boolean }

/** 单一官方编辑器席位；切换目标只切展示，不停止成员或自动发送引导。 */
export function ConversationDock({ view, brief, member, sessionStatus, roles, tones, onMember, onTask, minimized, onMinimize, conversation, t }: {
  view: TeamView; brief: TeamBriefView | null; member?: TeamMemberView; sessionStatus?: SessionStatusSnapshot
  roles: ReadonlyMap<string, AgentSymbolRole>; tones: ReadonlyMap<string, number>
  onMember: (member: TeamMemberView) => void; onTask: (task: TeamTaskView) => void
  minimized: boolean; onMinimize: () => void; conversation: ReactNode; t: TeamActionProps['t']
}) {
  const dock = useRef<HTMLElement>(null)
  const drag = useRef<DockGesture>()
  const [memberMenuOpen, setMemberMenuOpen] = useState(false)
  useEffect(() => { setMemberMenuOpen(false) }, [member?.id, minimized])
  const geometry = (): DockBox | undefined => {
    const panel = dock.current
    const frame = panel?.parentElement?.getBoundingClientRect()
    if (!panel || !frame) return
    const rect = panel.getBoundingClientRect()
    return { left: rect.left - frame.left, top: rect.top - frame.top, width: rect.width, height: rect.height, frameWidth: frame.width, frameHeight: frame.height }
  }
  const position = (panel: HTMLElement, box: DockBox) => {
    panel.style.setProperty('--dock-x', String(anchor(box.left - dockEdge, box.frameWidth - box.width - 2 * dockEdge)))
    panel.style.setProperty('--dock-y', String(anchor(box.top - dockTop, box.frameHeight - box.height - dockTop - dockEdge)))
  }
  // 只改宽高与相对锚点，和原有手柄一致：不引入新的尺寸存储格式。
  const resizeTo = (panel: HTMLElement, box: DockBox, edge: DockEdge, deltaX: number, deltaY: number) => {
    const right = box.left + box.width
    const bottom = box.top + box.height
    let { left, top, width, height } = box
    if (edge.includes('e')) width = bounded(box.width + deltaX, dockMinWidth, box.frameWidth - box.left - dockEdge)
    if (edge.includes('s')) height = bounded(box.height + deltaY, dockMinHeight, box.frameHeight - box.top - dockEdge)
    if (edge.includes('w')) {
      width = bounded(box.width - deltaX, dockMinWidth, right - dockEdge)
      left = right - width
    }
    if (edge.includes('n')) {
      height = bounded(box.height - deltaY, dockMinHeight, bottom - dockTop)
      top = bottom - height
    }
    panel.style.setProperty('--dock-width', `${width}px`)
    panel.style.setProperty('--dock-height', `${height}px`)
    position(panel, { ...box, left, top, width, height })
  }
  const startDrag = (event: PointerEvent<HTMLElement>) => {
    const panel = dock.current
    const box = geometry()
    if (!panel || !box || minimized || drag.current || !event.isPrimary || event.button !== 0) return
    const edge = (event.currentTarget as HTMLElement).dataset.dockResize as DockEdge | undefined
    // 标题内的选择器和按钮保留自己的事件，不能被外壳拖动捕获；边缘命中区不经过标题。
    if (!edge && (event.target as Element).closest('button, a, input, [role=menu]')) return
    drag.current = { ...box, id: event.pointerId, startX: event.clientX, startY: event.clientY, edge, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const moveDrag = (event: PointerEvent<HTMLElement>) => {
    const panel = dock.current, gesture = drag.current
    if (!panel || !gesture || gesture.id !== event.pointerId) return
    const deltaX = event.clientX - gesture.startX, deltaY = event.clientY - gesture.startY
    if (!gesture.moved && Math.hypot(deltaX, deltaY) < 4) return
    gesture.moved = true
    panel.dataset.dockDragging = gesture.edge ? 'resize' : 'move'
    if (gesture.edge) resizeTo(panel, gesture, gesture.edge, deltaX, deltaY)
    else position(panel, { ...gesture, left: gesture.left + deltaX, top: gesture.top + deltaY })
  }
  const endDrag = (event: PointerEvent<HTMLElement>) => {
    const gesture = drag.current
    if (gesture?.id !== event.pointerId) return
    drag.current = undefined
    if (dock.current) delete dock.current.dataset.dockDragging
  }
  // 状态只取当前选中成员的真实运行投影；切换成员、空闲或卸载后随渲染自然还原。
  const live = (item: TeamMemberView) => sessionStatus?.get(item.id)
  const state = member && memberVisualState(member, live(member))
  const stateLabel = state ? visualStateLabel(state, t, sessionStatus?.get(member.id)?.pendingInteraction?.kind) : undefined
  const memberStatus = (item: TeamMemberView) => {
    const itemState = memberVisualState(item, live(item))
    return <span className={shell.memberStatus} data-choice-state={itemState} data-choice-loading={memberDotState(itemState) === 'ongoing' || undefined}>
      <StateDot state={memberDotState(itemState)} size={14} />
    </span>
  }
  const memberIcon = (item: TeamMemberView) => <span className={shell.memberIdentity}>{memberStatus(item)}
    <AgentSymbol role={roles.get(item.name) ?? agentSymbolRole(item)} tone={tones.get(item.name)} state={memberVisualState(item, live(item))} className={shell.choiceAvatar} />
  </span>
  const memberName = (item: TeamMemberView) => <span className={shell.memberName} style={agentColorStyle(roles.get(item.name) ?? agentSymbolRole(item), tones.get(item.name))}>{item.role === 'lead' ? t('dock.lead') : item.name}</span>
  const tasks = member ? tasksForMember(view.tasks, member).filter(task => task.status === 'in_progress') : []
  // 官方子会话标题会回退到创建 label，所以描述不能拿 label 冒充当前任务：优先用真实任务卡（按 ownerId 取
  // 进行中优先、其次最近事件时间的那条），没有任务卡时才如实标注为创建时说明。
  // 归属未确定的任务同样是成员的真实任务卡，不能因为没挂到某条指令就漏掉。
  const owned = member ? [...(view.goals?.instructions.flatMap(goal => goal.tasks) ?? []), ...(view.goals?.unattributed ?? [])].filter(task => task.ownerId === member.id) : []
  const latest = owned.reduce<(typeof owned)[number] | undefined>((best, task) => {
    if (!best) return task
    const active = task.status === 'in_progress', bestActive = best.status === 'in_progress'
    if (active !== bestActive) return active ? task : best
    return task.updatedAt > best.updatedAt ? task : best
  }, undefined)
  // 与任务行保持一致：最近任务先走 brief 解读标题，读不到再回落真实 subject。
  const latestTask = latest ? view.tasks.find(task => task.id === latest.id && task.status !== 'deleted') : undefined
  const contextLine = tasks.length > 0 || latest === undefined ? undefined
    : latestTask === undefined ? latest.subject : taskReading(brief, latestTask)?.title ?? latestTask.subject
  const createdLabel = tasks.length > 0 || latest ? undefined : member?.description
  const toggleLabel = t(minimized ? 'dock.expand' : 'dock.collapse')
  const openMember = () => {
    setMemberMenuOpen(false)
    if (member && minimized) onMinimize()
    if (member) onMember(member)
  }
  const pointer = { onPointerDown: startDrag, onPointerMove: moveDrag, onPointerUp: endDrag, onPointerCancel: endDrag, onLostPointerCapture: endDrag }
  return <aside ref={dock} className={shell.dock} data-conversation-dock data-minimized={minimized || undefined} data-dock-status={state ?? 'inactive'} aria-label={t('dock.title')}>
    <header className={shell.dockToolbar} data-dock-drag {...pointer} onClick={event => {
      // 收起条留白同样展开；按钮与官方 portal 菜单各自处理，避免菜单选择冒泡误展开。
      if (minimized && !(event.target as Element).closest('button, [role="menu"]')) onMinimize()
    }}>
      <div className={shell.dockHeaderMain}>
        <Menu className={`${shell.palette} ${shell.dockMember}`} listClassName={`${shell.palette} ${shell.materialMenu}`} open={memberMenuOpen} portal autoFocus
          align="end" side={minimized ? 'top' : 'bottom'} selectedId={member?.id}
          items={view.members.map(item => ({ id: item.id, label: memberName(item), icon: memberStatus(item) }))}
          onClose={() => setMemberMenuOpen(false)} onSelect={id => {
            setMemberMenuOpen(false)
            const target = view.members.find(item => item.id === id)
            if (target) onMember(target)
          }} anchor={<span className={shell.splitChoice}>
            <Tooltip label={[member?.name, stateLabel, minimized ? toggleLabel : undefined].filter(Boolean).join(' · ')} side="top" gap={6} portal disabled={memberMenuOpen}>
              <Button variant="ghost" size="sm" className={shell.dockMemberChoice} disabled={!member} data-choice-primary
                data-dock-entry-state={minimized ? state ?? 'inactive' : undefined} data-dock-loading={minimized && memberDotState(state ?? 'inactive') === 'ongoing' || undefined}
                aria-label={minimized ? toggleLabel : `${t('member.openConversation')}：${member?.name ?? ''}`} aria-description={stateLabel} aria-expanded={!minimized}
                onClick={openMember}>{member && memberIcon(member)}{member ? memberName(member) : t('dock.recipient')}</Button>
            </Tooltip>
            <Button variant="ghost" size="sm" className={shell.splitChoiceTrigger} disabled={!view.members.length} data-choice-menu
              aria-label={t('dock.chooseMember')} aria-haspopup="menu" aria-expanded={memberMenuOpen} onClick={() => setMemberMenuOpen(open => !open)}>
              <IconChevronDownOutlineMedium size={18} aria-hidden="true" />
            </Button>
          </span>} />
      </div>
      {!minimized && <Tooltip label={toggleLabel} portal><button type="button" className={shell.iconButton} aria-label={toggleLabel} aria-expanded onClick={onMinimize}><span aria-hidden="true">−</span></button></Tooltip>}
    </header>
    <div className={shell.dockContent} hidden={minimized}>
    {(contextLine || createdLabel || tasks.length > 0) && <div className={shell.dockContext} data-dock-context>
      {contextLine && <p className={shell.memberDescription} data-dock-task>{t('dock.latestTask')}{contextLine}</p>}
      {createdLabel && <p className={shell.memberDescription} data-dock-created>{t('dock.createdLabel', { label: createdLabel })}</p>}
      {tasks.length > 0 && <div className={shell.dockTasks} aria-label={t('dock.assignedTasks')}>
        <span>{t('task.inProgressCount')}</span>
        {tasks.map(task => <button type="button" key={task.id} onClick={() => onTask(task)}>{taskReading(brief, task)?.title ?? task.subject}</button>)}
      </div>}
    </div>}
    {member?.diagnostics.map(diagnostic => <p key={diagnostic} className={shell.diagnostic} role="status">{diagnostic}</p>)}
    <div className={shell.conversationBody} key={member?.id}>{conversation}</div>
    </div>
    {!minimized && dockEdges.map(edge => <div key={edge} className={shell.dockEdge} data-dock-resize={edge} aria-hidden="true" {...pointer} />)}
  </aside>
}
