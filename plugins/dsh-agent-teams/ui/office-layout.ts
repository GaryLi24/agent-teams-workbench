import type { TeamMemberView, TeamTaskView } from './types.ts'

export interface OfficeSeat { x: number; z: number; slot: number }

/** 以会话 ID 保留座位；状态轮询和任务变化不会让角色换工位。 */
export function officeSeats(members: readonly TeamMemberView[], previous: ReadonlyMap<string, OfficeSeat>) {
  const seats = new Map(previous)
  const occupied = new Set([...seats.values()].map(seat => seat.slot))
  for (const member of members) {
    if (seats.has(member.id)) continue
    let slot = member.role === 'lead' ? 0 : 1
    while (occupied.has(slot)) slot++
    occupied.add(slot)
    seats.set(member.id, { slot, x: slot === 0 ? 2.6 : 7 + ((slot - 1) % 2) * 4.4,
      z: slot === 0 ? 3.4 : 3.4 + Math.floor((slot - 1) / 2) * 4.4 })
  }
  return seats
}

export function tasksForMember(tasks: readonly TeamTaskView[], member: TeamMemberView) {
  return tasks.filter(task => task.status !== 'deleted' && (task.ownerId ? task.ownerId === member.id : task.ownerName === member.name))
}

/** 正交等距投影；人物与家具共用世界坐标，场景缩放不改变成员身份。 */
export const projectOffice = (x: number, z: number, height = 0): [number, number] => [(x - z) * 40, (x + z) * 20 - height * 40]

/** 固定设施与工位共享坐标，渲染、键盘入口和取景不得各自猜位置。 */
export const officeFixtures = {
  windows: { centers: [-3.8, -1.03], scaleX: 1.08 },
  tasks: [4.3, 2.7, -3.49] as [number, number, number],
  clock: [4.3, 4.2, -3.49] as [number, number, number],
  runClock: { at: [8, 3.65, -3.54] as [number, number, number], width: 2.95, height: 1.16 },
  coffee: [11.1, 0, -2.98] as [number, number, number],
  lounge: [-2.8, 0, 5.1] as [number, number, number],
}

/** 每四人构成两排办公组，先向右再向前扩展；增员不搬动既有工位。 */
export function officeLocation(seat: OfficeSeat): [number, number, number] {
  if (seat.slot === 0) return [-2.2, 0, .4]
  const index = seat.slot - 1, group = Math.floor(index / 4)
  return [3.6 + (group % 2) * 9.6 + (index % 2) * 4.8, 0,
    -.3 + Math.floor(group / 2) * 8.1 + (Math.floor(index / 2) % 2) * 4.05]
}
