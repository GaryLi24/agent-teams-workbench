import type { AgentVisualState } from './AgentSymbol.tsx'
import { officeFixtures, officeLocation, type OfficeSeat } from './office-layout'
import { officeSpeechHoldMs } from './office-chatter'

export type OfficeArrival = { start: number; until: number }
export type OfficeArrivals = { seen: Set<string>; entries: Map<string, OfficeArrival> }
export const officeDoor: [number, number, number] = [1.25, -.22, -3.12]
const clamp = (value: number) => Math.max(0, Math.min(1, value))
const smooth = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t) }

// 沿后墙通道进入各列侧边过道，最后从椅子侧面落座，避免横穿其他工位。
function arrivalPath(seat: OfficeSeat) {
  const [x, , z] = officeLocation(seat)
  const points = [[officeDoor[0], officeDoor[2]], [officeDoor[0], -1.65], [x - 1.85, -1.65], [x - 1.85, z + .97], [x, z + .97]]
  const lengths = points.slice(1).map((at, i) => Math.hypot(at[0]! - points[i]![0]!, at[1]! - points[i]![1]!))
  return { points, lengths, length: lengths.reduce((sum, value) => sum + value, 0) }
}

/** 初次快照作为历史基线；仅本次可见期间新增身份入场，移除再恢复不重播。 */
export function planOfficeArrivals(previous: OfficeArrivals | undefined,
  members: readonly { id: string; role: string; seat: OfficeSeat; stationary?: boolean }[], now: number, immediate: boolean): OfficeArrivals {
  const seen = new Set(previous?.seen)
  const entries: OfficeArrivals['entries'] = new Map()
  let batch = 0
  for (const member of members) {
    const old = previous?.entries.get(member.id)
    if (!immediate && !member.stationary && old && old.until > now) entries.set(member.id, old)
    else if (previous && !immediate && !member.stationary && !seen.has(member.id) && member.role !== 'lead') {
      const start = now + Math.min(batch++, 4) * 260
      const distance = arrivalPath(member.seat).length
      entries.set(member.id, { start, until: start + 1500 + distance / 2.8 * 1000 })
    }
    seen.add(member.id)
  }
  return { seen, entries }
}

/** 入场只变换画面，不推导 provisioning／running，也不阻断点击和输入。 */
export function sampleOfficeArrival(entry: OfficeArrival | undefined, seat: OfficeSeat, now: number) {
  const [x, , z] = officeLocation(seat)
  if (!entry) return { desk: 1, equipment: 1, position: [x, .34, z + .97] as [number, number, number], rotation: Math.PI, walking: false, greeting: 0, visible: true }
  const age = now - entry.start
  const path = arrivalPath(seat)
  const walkDuration = entry.until - entry.start - 1500
  let remaining = clamp((age - 1100) / walkDuration) * path.length
  let px = officeDoor[0], pz = officeDoor[2], heading = 0
  for (let i = 0; i < path.lengths.length; i++) {
    const from = path.points[i]!, to = path.points[i + 1]!, length = path.lengths[i]!
    const progress = length ? Math.min(remaining / length, 1) : 1
    px = from[0]! + (to[0]! - from[0]!) * progress; pz = from[1]! + (to[1]! - from[1]!) * progress
    heading = Math.atan2(to[0]! - from[0]!, to[1]! - from[1]!)
    if (remaining <= length) break
    remaining -= length
  }
  const atDesk = age >= 1100 + walkDuration
  const sit = smooth((age - 1100 - walkDuration) / 400)
  const walking = age >= 1100 && !atDesk
  return {
    desk: smooth(age / 650), equipment: smooth((age - 300) / 550),
    position: [px,
      -.22 + sit * .56 + (walking ? Math.abs(Math.sin(age / 75)) * .045 : 0),
      pz] as [number, number, number],
    rotation: atDesk ? Math.PI / 2 + sit * Math.PI / 2 : heading,
    walking, greeting: age >= 650 && age < 1100 ? Math.sin((age - 650) / 450 * Math.PI) : 0,
    visible: age >= 650,
  }
}

type FloorPoint = [number, number]
export const officeLeisureKinds = {
  lead: ['sofa', 'briefing', 'window', 'salute'],
  teammate: ['stretch', 'board', 'weights', 'coffee'],
} as const
export type OfficeLeisureKind = typeof officeLeisureKinds[keyof typeof officeLeisureKinds][number]
type LeisureRole = keyof typeof officeLeisureKinds
export type OfficeLeisureRotation = { previous?: LeisureRole; lastTeammate: number; debut: number; turns: Map<number, number> }
export const officeLeisureRole = (seat: OfficeSeat): LeisureRole => seat.slot === 0 ? 'lead' : 'teammate'
type OfficeLeg = { from: FloorPoint; to: FloorPoint; duration: number; heading: number }
type LeisureStop = { stay: number; heading: number; seat?: FloorPoint }
export type OfficeLeisure = { kind: OfficeLeisureKind; start: number; until: number; legs: OfficeLeg[]; travel: number; stop?: LeisureStop }
const standTime = 440, seatTime = 600, speechTail = 380
const speechStart = (kind: OfficeLeisureKind) => kind === 'coffee' ? 1380 : 900
const headingMix = (from: number, to: number, weight: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * weight

export function canOfficeLeisure(state: AgentVisualState, animated: boolean, busy: boolean) {
  return animated && !busy && (state === 'inactive' || state === 'idle' || state === 'completed')
}

export function nextOfficeLeisure<Actor extends { seat: OfficeSeat }>(actors: readonly Actor[], rotation: OfficeLeisureRotation) {
  const lead = actors.find(actor => officeLeisureRole(actor.seat) === 'lead')
  const teammates = actors.filter(actor => officeLeisureRole(actor.seat) === 'teammate').sort((left, right) => left.seat.slot - right.seat.slot)
  const teammate = teammates.find(actor => actor.seat.slot > rotation.lastTeammate) ?? teammates[0]
  const actor = rotation.previous === 'lead' ? teammate ?? lead : lead ?? teammate
  if (!actor) return undefined
  const { slot } = actor.seat
  const role = officeLeisureRole(actor.seat), actions = officeLeisureKinds[role]
  const turn = rotation.turns.get(slot) ?? (role === 'lead' ? 0 : rotation.debut++)
  rotation.turns.set(slot, turn + 1)
  rotation.previous = role
  if (role === 'teammate') rotation.lastTeammate = slot
  return { actor, kind: actions[turn % actions.length]! }
}

export function planOfficeLeisure(seat: OfficeSeat, kind: OfficeLeisureKind, start: number): OfficeLeisure {
  const stay = speechStart(kind) + officeSpeechHoldMs + speechTail
  if (kind === 'salute') return { kind, start, until: start + stay, legs: [], travel: 0 }
  const [deskX, , deskZ] = officeLocation(seat)
  const points: FloorPoint[] = [[deskX, deskZ + .97]]
  let stop: LeisureStop = { stay, heading: Math.PI }
  if (kind === 'sofa') {
    const [loungeX, , loungeZ] = officeFixtures.lounge
    const row = loungeZ - .53
    points.push([deskX, 3.47], [loungeX - .15, 3.47], [loungeX - .15, row])
    stop = { stay, heading: Math.PI / 2, seat: [loungeX - .76, row] }
  } else if (kind === 'stretch' || kind === 'weights') {
    points.push([deskX - 1.85, deskZ + 1.03])
    stop = { stay, heading: .42 }
  } else {
    const aisle = seat.slot === 0 ? .92 : deskX - 1.85
    if (seat.slot === 0) points.push([deskX, 2.83], [aisle, 2.83])
    else points.push([aisle, deskZ + .97])
    points.push([aisle, -1.65])
    if (kind === 'coffee') {
      const [coffeeX, , coffeeZ] = officeFixtures.coffee
      points.push([coffeeX - .6, -1.65], [coffeeX - .6, coffeeZ + 1.09])
    } else if (kind === 'window') {
      const windowX = officeFixtures.windows.centers[0] + .36
      points.push([windowX, -1.65], [windowX, -2.30])
    } else {
      const boardX = officeFixtures.tasks[0] + (kind === 'briefing' ? -.65 : .55)
      points.push([boardX, -1.65], [boardX, -2.10])
    }
  }
  const legs = points.slice(1).map((to, index) => {
    const from = points[index]!, dx = to[0] - from[0], dz = to[1] - from[1]
    return { from, to, duration: Math.hypot(dx, dz) / 3.6 * 1000, heading: Math.atan2(dx, dz) }
  })
  const travel = legs.reduce((sum, leg) => sum + leg.duration, 0)
  return { kind, start, until: start + 2 * (standTime + travel) + stop.stay, legs, travel, stop }
}

export function sampleOfficeLeisure(plan: OfficeLeisure, desk: [number, number, number], deskHeading: number, viewerHeading: number, now: number) {
  const elapsed = now - plan.start
  if (elapsed < 0 || now >= plan.until) return undefined
  const { stop, kind } = plan
  if (!stop) {
    const turn = Math.min(smooth(elapsed / 700), smooth((plan.until - now) / 700))
    return { position: [desk[0], desk[1], desk[2] + .44 * turn] as [number, number, number], rotation: headingMix(deskHeading, viewerHeading, turn), walking: false,
      gesture: smooth((elapsed - 650) / 420) * smooth((plan.until - now - 520) / 420), activityAge: elapsed, seated: 0, cup: false, sip: 0, bubble: elapsed >= speechStart(kind) && plan.until - now > speechTail }
  }
  const pauseAge = elapsed - standTime - plan.travel
  const lastLeg = plan.legs.at(-1)!
  const facing = kind === 'coffee' || kind === 'window' || kind === 'briefing' ? viewerHeading : stop.heading
  if (pauseAge >= 0 && pauseAge < stop.stay) {
    const [x, z] = lastLeg.to
    const remaining = stop.stay - pauseAge
    const seated = stop.seat ? Math.min(smooth(pauseAge / seatTime), smooth(remaining / seatTime)) : 0
    const turn = smooth(pauseAge / 450)
    const turnToViewer = smooth((pauseAge - (kind === 'coffee' ? 800 : 2100)) / 650)
    const rotation = headingMix(headingMix(lastLeg.heading, stop.heading, turn), facing, turnToViewer)
    const sip = kind === 'coffee' ? Math.sin(Math.PI * clamp((pauseAge - 1700) / 1600)) ** 2 : 0
    const gesture = smooth((pauseAge - 440) / 480) * smooth((remaining - 430) / 560)
    return { position: [x + ((stop.seat?.[0] ?? x) - x) * seated, -.22 + .66 * seated, z] as [number, number, number],
      rotation: headingMix(rotation, lastLeg.heading + Math.PI, smooth((320 - remaining) / 320)), walking: false,
      gesture, activityAge: pauseAge, seated, cup: kind === 'coffee' && pauseAge >= 800 && pauseAge < 3800, sip,
      bubble: pauseAge >= speechStart(kind) && remaining > speechTail }
  }
  const returning = pauseAge >= stop.stay
  const walkAge = returning ? pauseAge - stop.stay : elapsed - standTime
  if (walkAge < 0 || walkAge >= plan.travel) {
    const stand = smooth((returning ? plan.until - now : elapsed) / standTime)
    return { position: [desk[0], desk[1] - stand * .56, desk[2]] as [number, number, number],
      rotation: headingMix(deskHeading, plan.legs[0]!.heading + (returning ? Math.PI : 0), stand), walking: false, gesture: 0, activityAge: 0, seated: 0, cup: false, sip: 0, bubble: false }
  }
  let remaining = walkAge
  for (let index = 0; index < plan.legs.length; index++) {
    const legIndex = returning ? plan.legs.length - 1 - index : index
    const leg = plan.legs[legIndex]!
    if (remaining < leg.duration) {
      const ratio = remaining / leg.duration
      const progress = returning ? 1 - ratio : ratio
      const previous = plan.legs[legIndex + (returning ? 1 : -1)]
      const heading = leg.heading + (returning ? Math.PI : 0)
      const fromHeading = previous ? previous.heading + (returning ? Math.PI : 0) : heading
      return { position: [leg.from[0] + (leg.to[0] - leg.from[0]) * progress, -.22 + Math.abs(Math.sin(walkAge / 75)) * .055,
        leg.from[1] + (leg.to[1] - leg.from[1]) * progress] as [number, number, number],
        rotation: headingMix(fromHeading, heading, smooth(remaining / 160)), walking: true, gesture: 0, activityAge: 0, seated: 0, cup: false, sip: 0, bubble: false }
    }
    remaining -= leg.duration
  }
  return undefined
}
