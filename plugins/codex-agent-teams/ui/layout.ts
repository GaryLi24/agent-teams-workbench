import type { Member } from './types'
import type { Node } from '@xyflow/react'

/** 多任务工具栏32 + 卡片上边距3 + 叠放位移 + 半高52；单任务不留无效工具栏。 */
export const workPortY = (count: number) => (count === 1 ? 0 : 32) + 3 + (count === 1 ? 3 : 57) + 52

/** 主控、成员、任务各占一栏；主控自己的任务占中间空行，直线不穿过成员。 */
export function teamLayout(members: Member[], width: number, workOwners: Set<string>, workCounts = new Map<string, number>()) {
  const lead = members.find(member => member.role === 'lead') || members.find(member => !member.parentId)
  const teammates = members.filter(member => member !== lead)
  const left = Math.max(32, (width - (teammates.length ? 850 : 560)) / 2)
  const taskX = left + (teammates.length ? 540 : 290)
  const positions = new Map<string, { x: number; y: number }>()
  const rowHeight = (owner: string) => workCounts.get(owner) === 1 ? 174 : 236
  let y = 68
  const leadRow = () => {
    if (!lead || !workOwners.has(lead.id)) return
    positions.set(`work:${lead.id}`, { x: taskX, y })
    positions.set(lead.id, { x: left, y: y + workPortY(workCounts.get(lead.id) || 0) - 30 })
    y += rowHeight(lead.id)
  }
  for (let index = 0; index <= teammates.length; index++) {
    if (index === Math.floor(teammates.length / 2)) leadRow()
    const member = teammates[index]
    if (!member) continue
    const hasWork = workOwners.has(member.id)
    positions.set(member.id, { x: left + 250, y: y + (hasWork ? workPortY(workCounts.get(member.id) || 0) - 30 : 48) })
    if (hasWork) positions.set(`work:${member.id}`, { x: taskX, y })
    y += hasWork ? rowHeight(member.id) : 156
  }
  for (const owner of workOwners) if (!members.some(member => member.id === owner)) {
    positions.set(`work:${owner}`, { x: taskX, y })
    y += rowHeight(owner)
  }
  if (lead && !positions.has(lead.id)) {
    const rows = teammates.map(member => positions.get(member.id)!.y)
    positions.set(lead.id, { x: left, y: rows.length ? (rows[0] + rows[rows.length - 1]) / 2 : 68 })
  }
  return positions
}

/** 初始与定位按钮共用可读视角；长图定位成员所在行，避免全图压缩文字。 */
export function readableViewport(nodes: Node[], width: number, height: number, selectedId = '') {
  const visible = nodes.filter(node => !node.hidden)
  if (!visible.length) return { x: 0, y: 0, zoom: 1 }
  const bounds = visible.map(node => ({ x: node.position.x, y: node.position.y, width: node.measured?.width || (node.type === 'work' ? 260 : 184), height: node.measured?.height || (node.type === 'work' ? 220 : 124) }))
  const minX = Math.min(...bounds.map(n => n.x)), minY = Math.min(...bounds.map(n => n.y))
  const maxX = Math.max(...bounds.map(n => n.x + n.width)), maxY = Math.max(...bounds.map(n => n.y + n.height))
  const zoom = Math.max(.9, Math.min(1, (width - 72) / Math.max(1, maxX - minX)))
  const focus = visible.find(node => node.id === selectedId) || visible.find(node => (node.data.member as Member | undefined)?.role === 'lead') || visible[0]
  const focusY = focus.position.y + (focus.measured?.height || 124) / 2
  const y = (maxY - minY) * zoom <= height - 72
    ? (height - (maxY - minY) * zoom) / 2 - minY * zoom
    : Math.max(height - 36 - maxY * zoom, Math.min(36 - minY * zoom, height / 2 - focusY * zoom))
  return { x: (width - (maxX - minX) * zoom) / 2 - minX * zoom, y, zoom }
}
