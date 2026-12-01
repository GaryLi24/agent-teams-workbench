import { createContext, useLayoutEffect, useMemo, useRef, type MutableRefObject, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { OfficeSeat } from './office-layout'
import { officeCatStops, officeYarn, planOfficeCat, sampleOfficeCat, type CatMove, type CatStop, type CatTheme } from './office-cat-motion'

type Vector = [number, number, number]
export type CatLines = Record<CatTheme, readonly string[]>
export const OfficeCatPreview = createContext(false)
type Material = (color: string) => THREE.MeshStandardMaterial
const ginger = '#cd8550', cream = '#f1dfba', stripe = '#9e573b', blush = '#dc9580', ink = '#2d332e'
const paws: Vector[] = [[-.16, .13, .24], [.16, .13, .24], [-.16, .13, -.25], [.16, .13, -.25]]

type CatProps = {
  animated: boolean; quiet: boolean; seats: readonly OfficeSeat[]; material: Material
  bubble: RefObject<HTMLDivElement>; lines: CatLines; speakingUntil: MutableRefObject<number>; preview?: boolean
}

export function OfficeCat({ animated, quiet, seats, material, bubble, lines, speakingUntil, preview }: CatProps) {
  const cat = useRef<THREE.Group>(null!), torso = useRef<THREE.Group>(null!), head = useRef<THREE.Group>(null!)
  const tail = useRef<THREE.Group>(null!), tailTip = useRef<THREE.Group>(null!), yarn = useRef<THREE.Group>(null!)
  const feet = useRef<Array<THREE.Group | null>>([]), eyes = useRef<Array<THREE.Group | null>>([])
  const move = useRef<CatMove>()
  const attemptedLine = useRef<CatMove>()
  const seatKey = seats.map(seat => seat.slot).sort((left, right) => left - right).join(',')
  const stops = useMemo(() => officeCatStops(seats), [seatKey])
  const home = stops[0]!
  const { camera, size, invalidate } = useThree()
  const screenPoint = useMemo(() => new THREE.Vector3(), [])
  const geometry = useMemo(() => new THREE.SphereGeometry(1, 16, 10), [])
  useLayoutEffect(() => () => geometry.dispose(), [geometry])
  useLayoutEffect(() => {
    move.current = undefined
    attemptedLine.current = undefined
    speakingUntil.current = 0
    invalidate()
    if (!animated) return
    let last = home
    let pending: CatStop[] = []
    let timer: ReturnType<typeof setTimeout>
    let visit = 0
    const choose = () => {
      if (pending.length === 0) {
        const themes = ['yarn', 'lead', 'desk', 'sofa', 'coffee'] as const
        const round = themes.flatMap(theme => {
          const options = stops.filter(stop => stop.theme === theme)
          return options.length ? [options[preview ? 0 : Math.floor(Math.random() * options.length)]!] : []
        })
        if (!preview && visit > 0) while (round.length) pending.push(...round.splice(Math.floor(Math.random() * round.length), 1))
        else pending = round
        if (pending[0] === last) pending.push(pending.shift()!)
      }
      const stop = pending.shift()!
      const line = visit++ === 0 ? 0 : Math.floor(Math.random() * (lines[stop.theme].length || 1))
      const next = planOfficeCat(last, stop, performance.now(), line)
      last = stop
      move.current = next
      invalidate()
      timer = setTimeout(choose, next.end - next.start + (preview ? 1200 : 5500 + Math.random() * 6000))
    }
    timer = setTimeout(choose, preview ? 350 : 2600)
    return () => { clearTimeout(timer); speakingUntil.current = 0 }
  }, [animated, home, stops, invalidate, preview, speakingUntil])
  useLayoutEffect(() => { invalidate() }, [quiet, lines, invalidate])
  useFrame(() => {
    const now = performance.now()
    const action = animated ? move.current : undefined
    let viewerHeading: number | undefined
    if (action?.stop.theme === 'yarn') {
      camera.getWorldDirection(screenPoint)
      viewerHeading = Math.atan2(-screenPoint.x, -screenPoint.z)
    }
    const pose = sampleOfficeCat(home, action, now, viewerHeading)
    if (action && pose.speech && attemptedLine.current !== action) {
      attemptedLine.current = action
      if (!quiet) speakingUntil.current = action.speechUntil
    }
    if (!pose.speech || quiet) speakingUntil.current = 0
    const speaking = speakingUntil.current > now
    cat.current.position.set(...pose.at)
    cat.current.rotation.y = pose.heading
    torso.current.position.y = -.145 * pose.loaf
    torso.current.rotation.x = pose.pitch
    head.current.rotation.set(pose.paw * .22 - pose.loaf * .05, Math.sin(now / 560) * (speaking ? .14 : 0), (speaking ? -.09 : 0) + pose.paw * .12)
    tail.current.rotation.set(-.38 - pose.loaf * .65, Math.sin(now / 230) * (pose.moving ? .35 : 0) + pose.loaf * .62, .36 + pose.paw * .2)
    tailTip.current.rotation.x = -.48 - pose.paw * .55
    paws.forEach(([x, y, z], index) => {
      const pace = pose.stride * (index === 0 || index === 3 ? 1 : -1)
      const swat = index === 1 ? pose.paw : 0
      feet.current[index]?.position.set(x * (1 - pose.loaf * .25), y + Math.max(0, pace) * .1 + pose.tuck * .12 + swat * .10,
        z * (1 - pose.loaf * .34) + pace * .13 + swat * .28)
    })
    for (const eye of eyes.current) eye?.scale.set(1, pose.loaf > .8 ? .20 : 1, 1)
    yarn.current.position.set(officeYarn[0] + pose.roll * .10, officeYarn[1], officeYarn[2] + pose.roll * .18)
    yarn.current.rotation.set(pose.roll * 1.35, .13, pose.roll * 1.8)
    const node = bubble.current
    if (node) {
      const theme = action?.stop.theme
      const text = action && theme && speaking ? lines[theme][action.line] : undefined
      const anchorHeight = theme === 'desk' ? 1.57 : .97
      screenPoint.set(pose.at[0], pose.at[1] + anchorHeight - pose.loaf * .12, pose.at[2] + .16).project(camera)
      const visible = !!text && Math.abs(screenPoint.x) < 1 && Math.abs(screenPoint.y) < 1 && Math.abs(screenPoint.z) < 1
      node.style.visibility = visible ? 'visible' : 'hidden'
      if (visible && node.lastElementChild) {
        if (node.lastElementChild.textContent !== text) node.lastElementChild.textContent = text!
        const margin = Math.min(size.width <= 640 ? 104 : 123, (size.width - 12) / 2)
        const center = (screenPoint.x * .5 + .5) * size.width
        const offset = theme === 'lead' || theme === 'coffee' ? 84 : theme === 'desk' ? -84 : 0
        const screenX = Math.max(margin, Math.min(size.width - margin, center + offset))
        if (node.dataset.catStop !== action?.stop.id) node.dataset.catStop = action?.stop.id
        const screenY = Math.max(108, (-screenPoint.y * .5 + .5) * size.height)
        node.style.transform = `translate(${screenX}px,${screenY}px) translate(-50%, calc(-100% - 9px))`
        node.style.setProperty('--speech-tail-x', `calc(50% + ${center - screenX}px)`)
      }
    }
    if (animated && pose.moving) invalidate()
  })
  const part = (at: Vector, scale: Vector, color: string, rotation?: Vector) => <mesh position={at} scale={scale} rotation={rotation}
    geometry={geometry} material={material(color)} castShadow />
  return <>
    <group ref={cat} position={home.route.at(-1)} rotation={[0, home.heading, 0]}>
      <group ref={torso}>
        {part([0, .35, -.08], [.252, .265, .47], ginger)}
        {part([0, .27, .25], [.193, .17, .20], cream)}
        {[-.21, -.04, .12].map((offset, index) => <group key={offset}>{part([0, .584, offset], [.136 - index * .018, .026, .034], stripe)}</group>)}
        <group ref={tail} position={[0, .38, -.46]}>
          {part([0, .11, -.15], [.092, .094, .245], ginger, [.48, 0, 0])}
          <group ref={tailTip} position={[0, .17, -.30]}>
            {part([0, .015, -.095], [.081, .083, .155], stripe, [.34, 0, 0])}
            {part([0, .033, -.183], [.075, .075, .096], cream, [.31, 0, 0])}
          </group>
        </group>
        <group ref={head} position={[0, .53, .28]}>
          {part([0, .032, 0], [.306, .265, .264], ginger)}
          {part([0, -.064, .111], [.259, .16, .18], cream)}
          {[-1, 1].map((side, index) => <group key={side}>
            <group position={[side * .205, .238, -.019]} rotation={[.11, 0, -side * .29]}>
              <mesh material={material(ginger)} rotation={[0, Math.PI / 6, 0]} castShadow><coneGeometry args={[.156, .33, 3]} /></mesh>
              <mesh material={material(blush)} position={[0, -.011, .049]} rotation={[0, Math.PI / 6, 0]}><coneGeometry args={[.102, .225, 3]} /></mesh>
            </group>
            {part([side * .083, .237, .13], [.028, .055, .025], stripe, [.62, 0, side * .22])}
            <group ref={node => { eyes.current[index] = node }} position={[side * .132, .062, .226]} rotation={[0, side * .24, 0]}>
              {part([0, 0, 0], [.04, .061, .028], ink)}
              {part([.008, .022, .022], [.013, .016, .009], '#ffebcc')}
            </group>
            {part([side * .201, -.038, .202], [.043, .022, .015], blush)}
            {[0, 1].map(mark => <group key={mark}>{part([side * .245, -.053 - mark * .033, .198], [.093, .006, .012], '#705048', [0, side * -.34, side * (.20 - mark * .31)])}</group>)}
          </group>)}
          {part([0, -.036, .282], [.045, .029, .025], '#8b554c')}
          {part([0, -.084, .275], [.025, .009, .009], '#895951')}
          {part([0, -.19, .075], [.184, .034, .146], '#537c73')}
          {part([0, -.22, .211], [.044, .044, .035], '#e8af62')}
        </group>
      </group>
      {paws.map((at, index) => <group key={index} position={at} ref={node => { feet.current[index] = node }}>
        {part([0, .047, 0], [.094, .14, .103], ginger)}
        {part([0, -.041, .043], [.105, .069, .124], cream)}
      </group>)}
    </group>
    <group ref={yarn} position={officeYarn}>
      {part([0, 0, 0], [.145, .145, .145], '#b75e58')}
      {[[-.8, .3, .1], [.65, -.6, .42], [.2, 1.2, 0], [.7, .1, .8]].map((rotation, index) => <mesh key={index} rotation={rotation as Vector} material={material(index % 2 ? '#a95450' : '#df9b86')}>
        <torusGeometry args={[.144 - index * .003, .0105, 6, 20]} />
      </mesh>)}
    </group>
  </>
}
