import { officeFixtures, officeLocation, type OfficeSeat } from './office-layout'
import { officeSpeechHoldMs } from './office-chatter'

type Point = [number, number, number]
export type CatTheme = 'sofa' | 'yarn' | 'lead' | 'desk' | 'coffee'
export type CatStop = { id: string; theme: CatTheme; route: Point[]; heading: number }
type CatLeg = { from: Point; to: Point; start: number; duration: number; heading: number; jump: boolean }
export type CatMove = { stop: CatStop; legs: CatLeg[]; start: number; arrive: number; speechUntil: number; end: number; heading: number; line: number }

export const officeYarn: Point = [-.74, .17, 4.24]
const floor = (x: number, z: number): Point => [x, .045, z]
const hub = floor(.92, 2.65), loungeLane = floor(-.9, 3.65), rearLane = floor(.92, -1.65)
const speechDelay = 650
const clamp = (value: number) => Math.max(0, Math.min(1, value))
const smooth = (value: number) => { const ratio = clamp(value); return ratio * ratio * (3 - 2 * ratio) }
const mixHeading = (from: number, to: number, weight: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * weight
const samePoint = (left: Point, right: Point) => left.every((value, index) => value === right[index])

export function officeCatStops(seats: readonly OfficeSeat[]): CatStop[] {
  const [sofaX, , sofaZ] = officeFixtures.lounge
  const [coffeeX, , coffeeZ] = officeFixtures.coffee
  return [
    { id: 'sofa', theme: 'sofa', route: [hub, loungeLane, floor(loungeLane[0], sofaZ + 1.64), floor(sofaX - .82, sofaZ + 1.64), [sofaX - .73, .73, sofaZ + .31]], heading: 1.08 },
    { id: 'yarn', theme: 'yarn', route: [hub, loungeLane, floor(-1, 3.73)], heading: Math.atan2(.26, .51) },
    ...seats.filter(seat => seat.slot < 5).sort((left, right) => left.slot - right.slot).map((seat): CatStop => {
      const [x, , z] = officeLocation(seat)
      return seat.slot === 0
        ? { id: 'lead', theme: 'lead', route: [hub, floor(.92, z + .33), [x + 1.28, 1.145, z + .49]], heading: .37 }
        : { id: `desk-${seat.slot}`, theme: 'desk', route: [hub, rearLane, floor(x - 1.88, -1.65), floor(x - 1.88, z + .33), [x - .90, 1.13, z + .33]], heading: .38 }
    }),
    { id: 'coffee', theme: 'coffee', route: [hub, rearLane, floor(coffeeX - 1.93, -1.65), floor(coffeeX - 1.93, coffeeZ + 1.08)], heading: .52 },
  ]
}

export function planOfficeCat(from: CatStop, stop: CatStop, start: number, line: number): CatMove {
  let split = 0
  while (from.route[split + 1] && stop.route[split + 1] && samePoint(from.route[split + 1]!, stop.route[split + 1]!)) split++
  const path = [...from.route.slice(split).reverse(), ...stop.route.slice(split + 1)]
  const points = path.filter((point, index) => !index || !samePoint(point, path[index - 1]!))
  let arrive = start
  const legs = points.slice(1).map((to, index): CatLeg => {
    const from = points[index]!, dx = to[0] - from[0], dz = to[2] - from[2]
    const jump = Math.abs(from[1] - to[1]) > .2
    const duration = jump ? 640 : Math.hypot(dx, dz) / 3.55 * 1000
    const leg = { from, to, start: arrive, duration, heading: Math.atan2(dx, dz), jump }
    arrive += duration
    return leg
  })
  const speechUntil = arrive + (speechDelay + officeSpeechHoldMs)
  return { stop, legs, start, arrive, speechUntil, end: speechUntil + 300, heading: from.heading, line }
}

export function sampleOfficeCat(home: CatStop, move: CatMove | undefined, now: number, viewerHeading = .42) {
  const index = move?.legs.findIndex(leg => now < leg.start + leg.duration) ?? -1
  const leg = move?.legs[index]
  if (leg && move) {
    const ratio = clamp((now - leg.start) / leg.duration)
    const progress = leg.jump ? smooth(ratio) : ratio
    const lift = leg.jump ? Math.sin(Math.PI * ratio) * .66 : 0
    const stride = leg.jump ? 0 : Math.sin((now - move.start) / 66)
    return {
      at: [leg.from[0] + (leg.to[0] - leg.from[0]) * progress,
        leg.from[1] + (leg.to[1] - leg.from[1]) * progress + lift + Math.abs(stride) * .033,
        leg.from[2] + (leg.to[2] - leg.from[2]) * progress] as Point,
      heading: mixHeading(move.legs[index - 1]?.heading ?? move.heading, leg.heading, smooth(ratio * 4)),
      stride, pitch: leg.jump ? Math.sin(Math.PI * ratio * 2) * -.25 : 0, tuck: leg.jump ? Math.sin(Math.PI * ratio) : 0,
      loaf: 0, paw: 0, roll: 0, speech: false, moving: true,
    }
  }
  const stop = move?.stop ?? home, age = move ? now - move.arrive : 0
  const playAge = clamp((age - 400) / 4000)
  const playing = Boolean(move && stop.theme === 'yarn' && playAge > 0 && playAge < 1)
  const roll = playing ? (1 - Math.cos(playAge * Math.PI * 6)) / 2 : 0
  const facing = stop.theme === 'yarn' ? mixHeading(stop.heading, viewerHeading, .55) : stop.heading
  return {
    at: stop.route.at(-1)!, heading: mixHeading(move?.legs.at(-1)?.heading ?? facing, facing, move ? smooth(age / 390) : 1),
    stride: 0, pitch: 0, tuck: 0, loaf: stop.theme === 'coffee' || stop.theme === 'yarn' ? 0 : move ? smooth(age / 480) : 1,
    paw: playing ? Math.sin(playAge * Math.PI * 6 + .75) * .5 + .5 : 0, roll,
    speech: Boolean(move && now >= move.arrive + speechDelay && now < move.speechUntil), moving: Boolean(move && now < move.end),
  }
}
