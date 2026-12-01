import { Component, createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { TeamMemberView } from './types'
import { agentColor, agentColorStyle, type AgentVisualState, type AgentSymbolRole } from './AgentSymbol'
import { officeFixtures, officeLocation as location, type OfficeSeat } from './office-layout'
import { canOfficeLeisure, nextOfficeLeisure, officeDoor, officeLeisureKinds, officeLeisureRole, planOfficeLeisure, sampleOfficeArrival, sampleOfficeLeisure, type OfficeArrival, type OfficeLeisure, type OfficeLeisureKind, type OfficeLeisureRotation } from './office-motion'
import css from './TeamOffice.module.css'
import { OfficeHotspot, type OfficeInteraction } from './OfficeInteraction'
import { OfficeEnvironment, OfficeLamp, WindowSurface } from './OfficeEnvironment'
import { OfficeCat, OfficeCatPreview, type CatLines } from './OfficeCat'
import { useOfficeTime, useRunTime } from './OfficeTime'
import { officeClock, officeLocalHour } from './office-time'
import { fitOfficeView, officeFocusPoints, officeViewAngles, type OfficeInsets } from './office-framing'
import { nextOfficeChatter, officeChatterPhase, officeSpeechHoldMs, type OfficeChatterPhase, type OfficeChatterRotation } from './office-chatter'

import { showRunHalo, failureSmokeMode, sampleHaloPulse, sampleFailureSmoke, SMOKE_DURATION_MS, SMOKE_PARTICLES } from './office-effects'
import { formatClockLines, paintRunClock } from './run-clock'

type V3 = [number, number, number]
export type OfficeCameraState = { position: V3; target: V3; reset: number }
export type OfficeActor = { member: TeamMemberView; seat: OfficeSeat; state: AgentVisualState; role: AgentSymbolRole; tone?: number | undefined; label: string; progress?: string }
type SceneObject = { id: 'tasks' | 'messages' | 'clock'; at: V3; label: string }
type Flight = { id: string; from: string; to: string; start: number }
type ActorMotion = { walking: boolean; greeting: number; leisure?: ReturnType<typeof sampleOfficeLeisure> }
type LeisureCue = { id: string; plan: OfficeLeisure }
type ChatterCue = NonNullable<ReturnType<typeof nextOfficeChatter>> & { until: number }
export const OfficeLeisurePreview = createContext<OfficeLeisureKind | undefined>(undefined)
type ActorSignal = { start: number; until: number; turn: number; kind: 'welcome' | 'send' | 'receive' }
type RunClockProps = { timeActive?: boolean; runLabel: string; runState: string; runStartedAt?: number; runDurationMs?: number; running: boolean }
type SceneProps = RunClockProps & {
  active: boolean; cameraState: MutableRefObject<OfficeCameraState | undefined>
  objects: SceneObject[]; onNavigate: (target: 'tasks' | 'messages') => void
  arrivals?: ReadonlyMap<string, OfficeArrival>
  actors: OfficeActor[]; flights: Flight[]; animated: boolean; zoom: number; cameraReset: number; selected?: string
  onOpen: (member: TeamMemberView) => void; unavailable: string; sceneLabel: string
  clockLabel: string
  leisureLines: Record<OfficeLeisureKind, string>
  chatterLine: (role: AgentSymbolRole, phase: OfficeChatterPhase, line: 0 | 1) => string
  catLabel: string; catLines: CatLines
}

// 美术资产全部为原创几何；共享几何、哑光材质与纹理由场景统一释放。
function createAssets() {
  const rounded = new RoundedBoxGeometry(1, 1, 1, 2, .075)
  const materials = new Map<string, THREE.MeshStandardMaterial>()
  const textures: THREE.Texture[] = []
  const material = (color: string, glow = false) => {
    const key = `${color}:${glow}`
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: .92,
      ...(glow ? { emissive: color, emissiveIntensity: .75 } : {}) }))
    return materials.get(key)!
  }
  const screen = document.createElement('canvas'); screen.width = 256; screen.height = 160
  const ctx = screen.getContext('2d')!
  ctx.fillStyle = '#273d3d'; ctx.fillRect(0, 0, 256, 160)
  ctx.fillStyle = '#476061'; ctx.fillRect(0, 0, 256, 18)
  for (let i = 0; i < 3; i++) { ctx.fillStyle = ['#ddac79', '#cecc99', '#98b4a2'][i]!; ctx.beginPath(); ctx.arc(12 + i * 10, 9, 2.5, 0, Math.PI * 2); ctx.fill() }
  // 仅作显示器装饰，不伪造工具调用、终端输出或任务进度。
  for (let row = 0; row < 7; row++) {
    ctx.fillStyle = row % 3 === 0 ? '#a3c4b2' : '#638f83'
    ctx.fillRect(16 + row % 2 * 13, 35 + row * 14, 55 + (row * 31) % 140, 4)
  }
  const screenTexture = new THREE.CanvasTexture(screen); screenTexture.colorSpace = THREE.SRGBColorSpace; textures.push(screenTexture)
  const feed = document.createElement('canvas'); feed.width = 256; feed.height = 128
  const feedContext = feed.getContext('2d')!
  feedContext.fillStyle = '#183d38'; feedContext.fillRect(0, 0, 256, 128)
  for (let row = 0; row < 8; row++) {
    feedContext.fillStyle = row % 3 === 0 ? '#dcbe7e' : '#75ae9c'; feedContext.fillRect(14, row * 16 + 5, 9, 5)
    feedContext.fillStyle = row % 3 === 0 ? '#bee3bd' : '#8fc5af'; feedContext.fillRect(34 + row % 2 * 17, row * 16 + 5, 76 + row * 43 % 93, 5)
    feedContext.fillStyle = '#4c9786'; feedContext.fillRect(222, row * 16 + 5, 16, 5)
  }
  const primaryFeed = new THREE.CanvasTexture(feed)
  primaryFeed.colorSpace = THREE.SRGBColorSpace; primaryFeed.wrapT = THREE.RepeatWrapping
  const screenFeeds = [primaryFeed, primaryFeed.clone(), primaryFeed.clone()]
  screenFeeds.forEach((texture, index) => { texture.offset.y = -index / 3 })
  textures.push(...screenFeeds)
  const floor = document.createElement('canvas'); floor.width = 768; floor.height = 384
  const floorContext = floor.getContext('2d')!
  floorContext.fillStyle = '#867757'; floorContext.fillRect(0, 0, 768, 384)
  for (let row = 0; row < 6; row++) for (let col = -1; col < 3; col++) {
    floorContext.fillStyle = ['#a28e6b', '#ac9876', '#a58f6c', '#b09a77'][(row + col + 4) % 4]!
    floorContext.fillRect(col * 384 + (row % 2 ? 192 : 0) + 1, row * 64 + 1, 382, 62)
  }
  const floorTexture = new THREE.CanvasTexture(floor); floorTexture.colorSpace = THREE.SRGBColorSpace
  floorTexture.wrapS = floorTexture.wrapT = THREE.RepeatWrapping; floorTexture.repeat.set(200 / 7.3, 200 / 2.7); textures.push(floorTexture)
  const haloRing = new THREE.RingGeometry(.55, .7, 40), smokePuff = new THREE.IcosahedronGeometry(1, 0)
  return { rounded, material, screenTexture, screenFeeds, floorTexture, haloRing, smokePuff, dispose() { rounded.dispose(); haloRing.dispose(); smokePuff.dispose(); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose()) } }
}
type Assets = ReturnType<typeof createAssets>
const Art = createContext<Assets>(null!)
function Block({ at = [0, 0, 0], size, color, rotation, glow = false }: { at?: V3; size: V3; color: string; rotation?: V3; glow?: boolean }) {
  const art = useContext(Art)
  return <mesh position={at} scale={size} rotation={rotation} geometry={art.rounded} material={art.material(color, glow)} dispose={null} castShadow={!glow} receiveShadow />
}
function Ball({ at, size, color, detail = 1 }: { at: V3; size: V3; color: string; detail?: number }) {
  const art = useContext(Art)
  return <mesh position={at} scale={size} material={art.material(color)} castShadow receiveShadow><icosahedronGeometry args={[1, detail]} /></mesh>
}
function Rod({ from, to, radius = .035, color }: { from: V3; to: V3; radius?: number; color: string }) {
  const art = useContext(Art)
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), delta = b.clone().sub(a)
  return <mesh position={a.add(b).multiplyScalar(.5)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.clone().normalize())} material={art.material(color)} castShadow>
    <cylinderGeometry args={[radius, radius, delta.length(), 8]} />
  </mesh>
}
function Cylinder({ at, radius, height, color, top }: { at: V3; radius: number; height: number; color: string; top?: number }) {
  const art = useContext(Art)
  return <mesh position={at} material={art.material(color)} castShadow receiveShadow><cylinderGeometry args={[top ?? radius, radius, height, 10]} /></mesh>
}
function LeafPlant({ at, scale = 1 }: { at: V3; scale?: number }) {
  return <group position={at} scale={scale}>
    <Cylinder at={[0, .25, 0]} radius={.3} top={.37} height={.5} color="#b89678" />
    <Cylinder at={[0, .505, 0]} radius={.32} height={.02} color="#514a39" />
    {[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * 2.4, h = .8 + i % 3 * .25
      return <group key={i}><Rod from={[0, .5, 0]} to={[Math.sin(a) * .3, h, Math.cos(a) * .3]} radius={.018} color="#6c7e4a" />
        <mesh position={[Math.sin(a) * .38, h + .09, Math.cos(a) * .38]} rotation={[.4 * Math.cos(a), a, -.5 * Math.sin(a)]} scale={[.16, .36, .07]} castShadow><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color={['#70884e', '#8fa064', '#a5af79'][i % 3]} roughness={1} /></mesh>
      </group> })}
  </group>
}
function Books({ at, count = 6 }: { at: V3; count?: number }) {
  return <group position={at}>{Array.from({ length: count }, (_, i) => <group key={i} position={[i * .115, 0, 0]} rotation={[0, 0, i === count - 1 ? -.15 : 0]}>
    <Block at={[0, .19 + i % 2 * .03, 0]} size={[.085, .38 + i % 2 * .06, .25]} color={['#a16d56', '#859279', '#c8b584', '#526f6a', '#b29d85'][i % 5]!} />
    <Block at={[0, .16, .128]} size={[.065, .025, .008]} color="#e2d2b2" />
  </group>)}</group>
}
function Mug({ at, color = '#d6cbb1' }: { at: V3; color?: string }) {
  const art = useContext(Art)
  return <group position={at}><Cylinder at={[0, .1, 0]} radius={.085} height={.19} color={color} />
    <Cylinder at={[0, .198, 0]} radius={.065} height={.01} color="#514330" />
    <mesh position={[.09, .1, 0]} material={art.material(color)}><torusGeometry args={[.065, .022, 5, 10]} /></mesh>
  </group>
}
function DeskLamp({ at, lead = false }: { at: V3; lead?: boolean }) {
  const art = useContext(Art)
  const metal = lead ? '#ab9161' : '#526b5e'
  return <group position={at}>
    <Cylinder at={[0, .035, 0]} radius={.16} height={.06} color={metal} />
    <Rod from={[0, .06, 0]} to={[0, .52, -.09]} color={metal} radius={.035} />
    <Rod from={[0, .52, -.09]} to={[.18, .68, -.05]} color={metal} radius={.035} />
    <mesh position={[.18, .63, -.05]} rotation={[0, 0, -.3]} material={art.material(lead ? '#bca474' : '#70836a')} castShadow><coneGeometry args={[.18, .21, 10, 1, true]} /></mesh>
    <mesh position={[.18, .545, -.05]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[.14, 12]} /><meshBasicMaterial color="#ffdaa2" side={THREE.DoubleSide} /></mesh>
    <OfficeLamp at={[.18, .47, -.05]} power={.65} distance={2.1} />
  </group>
}

// 原创小鸟职员：统一的低多边形比例，外套、帽子和配件表达角色，状态仍来自官方投影。
const birdPoses = {
  unknown: { lean: 0, turn: 0, look: 0, glance: 0, tilt: 0, left: 0, right: 0 },
  running: { lean: .30, turn: 0, look: .18, glance: -.2, tilt: 0, left: -1.30, right: -1.30 },
  awaiting: { lean: -.04, turn: -.35, look: -.10, glance: -.45, tilt: -.12, left: -2.85, right: -.15 },
  completed: { lean: -.12, turn: -.35, look: -.12, glance: -.4, tilt: 0, left: -.12, right: -2.85 },
  failed: { lean: .18, turn: -.12, look: .42, glance: -.12, tilt: .16, left: -2.35, right: -.12 },
  provisioning: { lean: .08, turn: 0, look: 0, glance: .2, tilt: -.08, left: -.25, right: -.25 },
  blocked: { lean: -.04, turn: -.35, look: -.10, glance: -.45, tilt: -.12, left: -2.85, right: -.15 },
  idle: { lean: -.12, turn: -.6, look: -.06, glance: -.35, tilt: .04, left: .05, right: .05 },
  inactive: { lean: -.12, turn: -.6, look: -.06, glance: -.35, tilt: .04, left: .05, right: .05 },
} satisfies Record<AgentVisualState, { lean: number; turn: number; look: number; glance: number; tilt: number; left: number; right: number }>

function Bird({ state, role, animated, phase, motion, signal, kind }: { state: AgentVisualState; role: AgentSymbolRole; animated: boolean; phase: number; motion: RefObject<ActorMotion>; signal?: ActorSignal; kind?: OfficeLeisureKind }) {
  const body = useRef<THREE.Group>(null!), head = useRef<THREE.Group>(null!), wingL = useRef<THREE.Group>(null!), wingR = useRef<THREE.Group>(null!)
  const footL = useRef<THREE.Group>(null!), footR = useRef<THREE.Group>(null!)
  const cup = useRef<THREE.Group>(null!)
  const propL = useRef<THREE.Group>(null!), propR = useRef<THREE.Group>(null!)
  const enteredAt = useRef(0)
  const { invalidate } = useThree()
  const art = useContext(Art)
  const color = ({ lead: '#d0a65b', developer: '#638a77', designer: '#a88384', researcher: '#8594a0', reviewer: '#a07759', planner: '#a7a173', tester: '#8b9c69', operator: '#718b98', team: '#8c9b84' } as const)[role]
  const pose = (time: number, age: number) => {
    const leisure = animated ? motion.current?.leisure : undefined
    const gesture = leisure?.gesture ?? 0, sip = leisure?.sip ?? 0, beat = leisure?.activityAge ?? 0
    const stretch = kind === 'stretch' ? gesture : 0
    const salute = kind === 'salute' ? gesture : 0
    const reading = kind === 'sofa' ? gesture : 0
    const scan = kind === 'board' || kind === 'window' ? gesture : 0
    const point = kind === 'briefing' ? gesture * Math.max(0, Math.min(1, (2170 - beat) / 470)) : 0
    const lift = kind === 'weights' ? gesture : 0
    const curlL = lift * (.5 - .5 * Math.cos(beat / 250))
    const curlR = lift * (.5 + .5 * Math.cos(beat / 250))
    const seated = leisure?.seated ?? 0
    const target = leisure ? birdPoses.idle : birdPoses[state]
    const walking = animated && motion.current?.walking
    const now = performance.now()
    const social = animated && signal && now >= signal.start && now < signal.until && !['awaiting', 'blocked', 'failed'].includes(state) ? Math.sin((now - signal.start) / (signal.until - signal.start) * Math.PI) : 0
    const greeting = ['awaiting', 'blocked', 'failed'].includes(state) ? 0 : Math.max(animated ? motion.current?.greeting ?? 0 : 0, signal?.kind === 'welcome' ? social : 0)
    const typing = animated && state === 'running' && !walking && !greeting && !social
    const tap = typing ? Math.sin(time * 17 + phase) * .12 : 0
    // 非运行状态只在切换时示意一次；减少动态效果下仍保留可辨识的静态姿态。
    const reaction = animated ? Math.max(0, 1 - age / 1.1) : 0
    const leftRaised = !leisure && (state === 'awaiting' || state === 'blocked')
    const rightRaised = !leisure && state === 'completed'
    wingL.current.position.x = leftRaised ? -.46 : -.28
    wingR.current.position.x = rightRaised || greeting ? .46 : .28
    wingL.current.scale.y = leftRaised ? 1.7 : 1
    wingR.current.scale.y = rightRaised || greeting ? 1.7 : 1
    const gait = walking ? Math.sin(now / 90 + phase) : 0
    footL.current.position.set(0, Math.max(0, gait) * .09 - seated * .1, gait * .13 + seated * .22)
    footR.current.position.set(0, Math.max(0, -gait) * .09 - seated * .1, -gait * .13 + seated * .22)
    body.current.rotation.set(walking ? .05 : target.lean + (-.04 - target.lean) * Math.max(greeting, social) - stretch * .2 - seated * .12,
      walking ? 0 : target.turn * (1 - Math.max(gesture, leisure?.cup ? 1 : 0)) + (signal?.turn ?? 0) * social * .35, 0)
    head.current.rotation.set(target.look + sip * .28 + reading * .39 - point * .36 - scan * (.24 + Math.sin(beat / 530) * .11) - stretch * .16 + Math.sin(now / 210) * salute * .13 + (typing ? Math.sin(time * 5 + phase) * .025 : 0),
      (walking ? 0 : target.glance * (1 - Math.max(gesture, leisure?.cup ? 1 : 0))) + scan * Math.sin(beat / 485) * .24 + (signal?.turn ?? 0) * social * .65 + (state === 'failed' ? Math.sin(age * 18) * .16 * reaction : 0), target.tilt)
    wingL.current.rotation.set(walking ? -.15 + gait * .35 : target.left + tap - lift * .34 - curlL * 1.65 - stretch * 1.26 - reading * 1.17, 0,
      -.10 - stretch * .98 - lift * .32 + reading * .20 + (leftRaised ? Math.sin(age * 14) * .20 * reaction : 0))
    const rightPitch = walking ? -.15 - gait * .35 : leisure?.cup ? -1.15 - sip * .95 : target.right - tap + (-2.8 - target.right) * greeting - salute * 2.48 - lift * .34 - curlR * 1.65 - stretch * 1.26 - point * 2.20 - reading * 1.17 + (signal?.kind === 'send' ? (-1.7 - target.right) * social : 0)
    wingR.current.rotation.set(rightPitch, 0, leisure?.cup ? -.18 - sip * .25 : .10 + stretch * .98 + lift * .32 + point * (.42 + Math.sin(beat / 160) * .15) - reading * .20 + salute * (.45 + Math.sin(now / 82) * .28) + (greeting ? Math.sin(now / 65) * .22 * greeting : rightRaised ? Math.sin(age * 14) * .20 * reaction : 0))
    cup.current.visible = leisure?.cup ?? false
    cup.current.rotation.x = -rightPitch + sip * .38
    if (propL.current) propL.current.visible = lift > .1
    if (propR.current) {
      propR.current.visible = lift > .1 || reading > .45
      propR.current.rotation.x = reading ? -rightPitch - .34 : 0
    }
  }
  useLayoutEffect(() => {
    enteredAt.current = performance.now()
    pose(0, 0)
    invalidate()
  }, [state, animated, phase, invalidate])
  useLayoutEffect(() => { if (signal && animated) invalidate() }, [signal, animated, invalidate])
  useFrame(({ clock }) => {
    const age = (performance.now() - enteredAt.current) / 1000
    pose(clock.elapsedTime, age)
    if (animated && ((age < 1.1 && ['awaiting', 'blocked', 'failed', 'completed'].includes(state)) || (signal && performance.now() < signal.until))) invalidate()
  })
  return <group>
    <group ref={footL}><Ball at={[-.18, .35, .16]} size={[.14, .09, .23]} color="#c39250" /></group>
    <group ref={footR}><Ball at={[.18, .35, .16]} size={[.14, .09, .23]} color="#c39250" /></group>
    <group ref={body} position={[0, .65, 0]}>
      <Ball at={[0, .08, 0]} size={[.4, .47, .32]} color={color} detail={2} />
      <Block at={[0, .2, .294]} size={[.13, .2, .05]} color="#d9d3bd" />
      <Block at={[0, .23, .325]} size={[.07, .035, .01]} color={color} />
      <group ref={wingL} position={[-.28, .36, .02]}>
        <Ball at={[-.025, -.18, .035]} size={[.13, .27, .14]} color={color} />
        <Ball at={[-.025, -.39, .07]} size={[.11, .075, .11]} color="#e6dfc8" />
        {kind === 'weights' && <group ref={propL} position={[-.08, -.4, .13]} visible={false}><Dumbbell /></group>}
      </group>
      <group ref={wingR} position={[.28, .36, .02]}>
        <Ball at={[.025, -.18, .035]} size={[.13, .27, .14]} color={color} />
        <Ball at={[.025, -.39, .07]} size={[.11, .075, .11]} color="#e6dfc8" />
        <group ref={cup} position={[-.04, -.42, .095]} visible={false}><Mug at={[0, -.06, 0]} color="#edc88d" /></group>
        {kind === 'weights' && <group ref={propR} position={[.08, -.4, .13]} visible={false}><Dumbbell /></group>}
        {kind === 'sofa' && <group ref={propR} position={[-.22, -.39, .12]} visible={false}>
          <Block size={[.51, .04, .31]} color="#566d61" />
          {[-.121, .121].map(side => <group key={side} position={[side, .03, 0]} rotation={[0, 0, Math.sign(side) * .12]}>
            <Block size={[.235, .035, .28]} color="#e9d8b0" />
            {[-.07, 0, .07].map(line => <Block key={line} at={[0, .022, line]} size={[.15, .008, .012]} color="#b4a27e" />)}
          </group>)}
        </group>}
      </group>
      <group ref={head} position={[0, .53, 0]}>
        <Ball at={[0, 0.09, 0]} size={[.43, .43, .39]} color="#e6dfc8" detail={2} />
        <Ball at={[0, -0.03, .355]} size={[.22, .09, .18]} color="#d5a45c" />
        {[-1, 1].map(side => <group key={side}>
          <Ball at={[side * .2, 0.16, .326]} size={[.045, state === 'inactive' ? .025 : .06, .027]} color="#303c35" />
          <Ball at={[side * .255, 0.025, .315]} size={[.065, .035, .018]} color="#c9af8f" />
        </group>)}
        {role === 'lead' ? <><Cylinder at={[0, 0.43, -.01]} radius={.34} height={.12} color="#8e8054" /><Block at={[0, 0.39, .35]} size={[.34, .045, .2]} color="#8e8054" /></>
          : role === 'developer' || role === 'operator' ? <><Rod from={[-.39, 0.12, 0]} to={[-.32, 0.45, 0]} radius={.04} color="#3f514c" /><Rod from={[-.32, 0.45, 0]} to={[.32, 0.45, 0]} radius={.04} color="#3f514c" /><Rod from={[.32, 0.45, 0]} to={[.39, 0.12, 0]} radius={.04} color="#3f514c" />{[-1, 1].map(side => <Block key={side} at={[side * .4, 0.12, 0]} size={[.11, .22, .19]} color="#485e53" />)}</>
          : role === 'designer' ? <><Ball at={[0, 0.41, -.02]} size={[.39, .14, .33]} color="#9c7370" /><Block at={[0, 0.54, -.05]} size={[.07, .09, .07]} color="#745b51" /></>
          : <>{[-1, 1].map(side => <mesh key={side} position={[side * .19, 0.16, .35]} material={art.material('#625e48')}><torusGeometry args={[.09, .016, 5, 10]} /></mesh>)}<Rod from={[-.1, 0.16, .365]} to={[.1, 0.16, .365]} radius={.012} color="#625e48" /></>}
      </group>
    </group>
  </group>
}

function Dumbbell() {
  return <>
    <Rod from={[-.19, 0, 0]} to={[.19, 0, 0]} color="#9eaa9f" />
    {[-.18, .18].map(side => <group key={side} position={[side, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
      <Cylinder at={[0, 0, 0]} radius={.13} height={.115} color="#496357" />
      <Cylinder at={[0, Math.sign(side) * -.063, 0]} radius={.087} height={.018} color="#bd9a63" />
    </group>)}
  </>
}

function WorkstationLights({ lead, slot, animated }: { lead: boolean; slot: number; animated: boolean }) {
  const keyLight = useRef<THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>(null!)
  const deskLight = useRef<THREE.Mesh>(null!)
  const color = lead ? '#e2bd74' : '#8acdb9', edge = lead ? .834 : .618
  useFrame(({ clock }) => {
    if (!animated) return
    const time = clock.elapsedTime + slot * .37
    const tap = .5 + Math.sin(time * 17) * .5
    keyLight.current.material.opacity = .28 + tap * .62
    keyLight.current.position.z = .36 + Math.floor((time * 6) % 3) * .065
    deskLight.current.position.x = .32 + (1 - Math.cos(time * 3.3)) * .29
  })
  return <>
    <mesh ref={keyLight} position={[-.10, 1.185, .425]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[.65, .022]} /><meshBasicMaterial color={color} transparent opacity={.62} depthWrite={false} toneMapped={false} />
    </mesh>
    <Block at={[.61, 1.056, edge]} size={[.86, .096, .03]} color="#41534b" />
    <mesh position={[.61, 1.056, edge + .019]}><planeGeometry args={[.77, .06]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
    <mesh ref={deskLight} position={[.61, 1.056, edge + .021]}><planeGeometry args={[.15, .06]} /><meshBasicMaterial color="#e5f3cb" toneMapped={false} /></mesh>
  </>
}

/** 运行中成员的地垫光环：只跟随真实运行态，身份色复用同一套 Agent 色板。 */
function MatHalo({ role, tone, slot, animated, lead }: { role: AgentSymbolRole; tone?: number | undefined; slot: number; animated: boolean; lead: boolean }) {
  const art = useContext(Art)
  const ring = useRef<THREE.Mesh>(null!)
  const color = agentColor(role, tone) ?? '#8acdb9'
  // 每次实例一个材质（需要独立透明度），几何由场景资产共享并在卸载时统一释放。
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .5, depthWrite: false, toneMapped: false }), [color])
  useEffect(() => () => material.dispose(), [material])
  useFrame(({ clock }) => {
    if (!animated || !ring.current) return
    const pulse = sampleHaloPulse(clock.elapsedTime + slot * .37)
    material.opacity = .34 + pulse * .3
    ring.current.scale.setScalar((lead ? 1.25 : 1) + pulse * .02)
  })
  return <mesh ref={ring} geometry={art.haloRing} material={material} position={[0, .04, .95]} rotation={[-Math.PI / 2, 0, 0]} scale={lead ? 1.25 : 1} userData={{ effect: 'run-halo', mode: animated ? 'pulse' : 'static' }} />
}

/** 失败冒烟：只在官方失败态挂载，2–4 秒渐隐后只留一缕余烟；减少动态效果时静态灰烟。 */
function FailureSmoke({ animated, slot }: { animated: boolean; slot: number }) {
  const art = useContext(Art)
  const group = useRef<THREE.Group>(null!)
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: '#8d938c', transparent: true, opacity: .32, depthWrite: false, toneMapped: false }), [])
  useEffect(() => () => material.dispose(), [material])
  const start = useRef<number>()
  const { invalidate } = useThree()
  useLayoutEffect(() => { invalidate() }, [invalidate])
  useFrame(({ clock }) => {
    const now = clock.elapsedTime * 1000
    if (start.current === undefined) start.current = now
    const age = now - start.current
    const sample = sampleFailureSmoke(age, animated)
    material.opacity = sample.opacity
    const nodes = group.current?.children ?? []
    for (let index = 0; index < nodes.length; index++) {
      const node = nodes[index]!, particle = sample.particles[index]
      if (particle === undefined) continue
      node.visible = particle.visible
      node.position.set(particle.x, particle.y, 0)
      node.scale.setScalar(particle.scale)
    }
    if (animated && age < SMOKE_DURATION_MS) invalidate()
  })
  return <group ref={group} position={[-.27, 1.95, -.31]} userData={{ effect: 'failure-smoke', mode: animated ? 'animated' : 'static', slot }}>
    {Array.from({ length: SMOKE_PARTICLES }, (_, index) => <mesh key={index} geometry={art.smokePuff} material={material} position={[0, .24 + index * .055, 0]} />)}
  </group>
}

function Workstation({ actor, animated, selected, onOpen, arrival, positions, signal, interaction, leisure, labelRefs }: { actor: OfficeActor; animated: boolean; selected: boolean; onOpen: () => void; arrival?: OfficeArrival; positions: RefObject<Map<string, V3>>; signal?: ActorSignal; interaction: OfficeInteraction; leisure?: OfficeLeisure; labelRefs: RefObject<Map<string, HTMLButtonElement>> }) {
  const art = useContext(Art), [x, , z] = location(actor.seat)
  const lead = actor.member.role === 'lead'
  const furniture = useRef<THREE.Group>(null!), equipment = useRef<THREE.Group>(null!), avatar = useRef<THREE.Group>(null!)
  const chair = useRef<THREE.Group>(null!)
  const viewDirection = useMemo(() => new THREE.Vector3(), [])
  const motion = useRef<ActorMotion>({ walking: false, greeting: 0 })
  const { camera, invalidate } = useThree()
  const update = () => {
    const now = performance.now()
    const entry = animated ? arrival : undefined
    const pose = sampleOfficeArrival(entry, actor.seat, now)
    const resting = !entry && !(signal && now < signal.until) && (actor.state === 'idle' || actor.state === 'inactive')
    const deskHeading = resting ? Math.PI - .95 : pose.rotation
    const routine = animated && leisure ? sampleOfficeLeisure(leisure, pose.position, deskHeading,
      Math.atan2(-camera.getWorldDirection(viewDirection).x, -viewDirection.z), now) : undefined
    const position = routine?.position ?? pose.position
    const rotation = routine?.rotation ?? deskHeading
    furniture.current.scale.y = Math.max(.001, pose.desk)
    equipment.current.scale.setScalar(Math.max(.001, pose.equipment))
    equipment.current.position.y = (1 - pose.equipment) * .3
    const swivel = routine && !leisure?.stop
    chair.current.rotation.y = entry ? 0 : (swivel ? rotation : deskHeading) - Math.PI
    chair.current.position.z = 1.02 + (swivel ? position[2] - pose.position[2] : 0)
    avatar.current.position.set(...position); avatar.current.rotation.y = rotation; avatar.current.visible = pose.visible
    motion.current = { walking: routine?.walking ?? pose.walking, greeting: pose.greeting, leisure: routine }
    positions.current?.set(actor.member.id, position)
    const label = labelRefs.current?.get(actor.member.id)
    const beat = routine?.bubble ? leisure?.kind : undefined
    if (label && label.dataset.officeBeat !== beat) {
      if (beat) label.dataset.officeBeat = beat
      else delete label.dataset.officeBeat
    }
    if (animated && ((entry && now < entry.until) || (leisure && now < leisure.until))) invalidate()
  }
  useLayoutEffect(() => { update(); invalidate() }, [arrival, animated, actor.seat, actor.state, leisure, invalidate])
  useEffect(() => () => { positions.current?.delete(actor.member.id) }, [actor.member.id, positions])
  useFrame(update, -1)
  return <OfficeHotspot id={`member:${actor.member.id}`} interaction={interaction} onOpen={onOpen} visualRef={avatar}><group position={[x, 0, z]}><group ref={furniture}>
    <Block at={[0, .015, .4]} size={lead ? [4.8, .035, 3.9] : [2.85, .035, 2.55]} color={lead ? selected ? '#a08c64' : '#8f7857' : selected ? '#7f8464' : '#7b7f69'} />
    <Block at={[0, 1.05, 0]} size={lead ? [4.05, .19, 1.65] : [2.55, .16, 1.22]} color={lead ? '#a98055' : '#b89c75'} />
    <Block at={[0, .95, 0]} size={lead ? [3.85, .07, 1.45] : [2.35, .07, 1.02]} color={lead ? '#775e43' : '#957e5f'} />
    {lead && <>
      {/* 主控区用实物与过道区分，不增加标签或屏幕面板。 */}
      <Block at={[0, .69, -.5]} size={[3.75, .5, .065]} color="#806447" />
      <Block at={[1.83, .4, .95]} size={[.52, .75, 2.1]} color="#746d53" />
      <Block at={[1.83, .81, .95]} size={[.65, .12, 2.22]} color="#a98055" />
      {[.33, .6].map(y => <Block key={y} at={[1.55, y, .95]} size={[.035, .035, .32]} color="#b6a16f" />)}
    </>}
    {[-1.04, 1.04].map(side => <group key={side}><Block at={[side, .5, -.38]} size={[.1, .95, .1]} color="#4e5b4e" /><Block at={[side, .5, .38]} size={[.1, .95, .1]} color="#4e5b4e" /><Rod from={[side, .18, -.38]} to={[side, .18, .38]} radius={.04} color="#4e5b4e" /></group>)}
    <Block at={[.77, .63, -.08]} size={[.55, .7, .78]} color="#7e8972" />
    {[.45, .7].map(y => <group key={y}><Block at={[.77, y, .321]} size={[.48, .21, .035]} color="#929c80" /><Block at={[.77, y + .025, .35]} size={[.16, .025, .035]} color="#59644e" /></group>)}
    </group><group ref={equipment}>
    <Block at={[-.27, 1.15, -.27]} size={[.42, .055, .32]} color="#505e54" />
    <Block at={[-.27, 1.32, -.31]} size={[.08, .35, .09]} color="#505e54" />
    <group position={[-.27, 1.62, -.31]} rotation={[-.08, 0, 0]}>
      <Block size={[1.03, .66, .1]} color="#3a4944" />
      <mesh position={[0, .015, .057]}><planeGeometry args={[.91, .53]} /><meshBasicMaterial map={art.screenTexture} color={actor.state === 'failed' ? '#d3a394' : actor.state === 'awaiting' ? '#e8c181' : actor.state === 'inactive' || actor.state === 'provisioning' ? '#778c80' : '#ffffff'} toneMapped={false} /></mesh>
      {actor.state === 'running' && <mesh position={[0, -.015, .06]}>
        <planeGeometry args={[.91, .47]} /><meshBasicMaterial map={art.screenFeeds[actor.seat.slot % art.screenFeeds.length]} toneMapped={false} />
      </mesh>}
      <Block at={[.35, -.29, .06]} size={[.065, .025, .01]} color={actor.state === 'failed' ? '#dc8b72' : actor.state === 'awaiting' ? '#e8bd79' : actor.state === 'running' ? '#adcfac' : '#65766a'} glow />
    </group>
    <Block at={[-.10, 1.15, .43]} size={[.78, .045, .25]} color="#d1ccae" />
    {Array.from({ length: 3 }, (_, i) => <Block key={i} at={[-.10, 1.177, .36 + i * .065]} size={[.66, .008, .012]} color="#a2a88e" />)}
    {actor.state === 'running' && <WorkstationLights lead={lead} slot={actor.seat.slot} animated={animated} />}
    <Block at={[.39, 1.15, .34]} size={[.29, .018, .33]} color="#657967" /><Ball at={[.39, 1.19, .34]} size={[.065, .035, .095]} color="#c4c8ac" />
    <Mug at={[.88, 1.14, .21]} color="#d4c7a5" />
    <DeskLamp at={[lead ? -1.65 : -.97, lead ? 1.16 : 1.14, -.29]} lead={lead} />
    {lead ? <>
      <Block at={[-1.1, 1.16, .28]} size={[.44, .035, .36]} color="#647461" rotation={[0, -.12, 0]} />
      <Block at={[-1.1, 1.187, .28]} size={[.35, .016, .29]} color="#ded0a9" rotation={[0, -.12, 0]} />
      <group position={[1.02, 1.17, -.31]} rotation={[0, -.16, 0]}>
        <Block size={[.58, .045, .42]} color="#d0bc8f" />
        {[-.16, 0, .16].map((at, i) => <Block key={i} at={[at, .07, i % 2 ? -.07 : .07]} size={[.11, .1, .13]} color={i === 1 ? '#a17d55' : '#6a7d63'} />)}
      </group>
    </> : <>
      <Block at={[1.03, 1.14, -.35]} size={[.24, .035, .32]} color="#e0d6b6" rotation={[0, .1, 0]} />
      <Block at={[.97, 1.17, -.35]} size={[.025, .025, .22]} color="#927352" rotation={[0, -.1, 0]} />
    </>}
    <group ref={chair} position={[0, 0, 1.02]}>
      <Cylinder at={[0, .4, 0]} radius={.06} height={.55} color="#49594e" />
      {[0, 1, 2, 3, 4].map(i => { const a = i * Math.PI * 2 / 5; return <Rod key={i} from={[0, .17, 0]} to={[Math.sin(a) * .37, .1, Math.cos(a) * .37]} radius={.035} color="#49594e" /> })}
      <Block at={[0, .62, 0]} size={[lead ? .88 : .79, .15, .74]} color={lead ? '#4f6859' : '#748674'} />
      <Block at={[0, lead ? 1.1 : .98, .3]} size={[lead ? .86 : .76, lead ? .95 : .69, .15]} color={lead ? '#4f6859' : '#748674'} rotation={[-.12, 0, 0]} />
      {lead && [-1, 1].map(side => <group key={side}><Rod from={[side * .46, .65, .1]} to={[side * .46, .94, .1]} radius={.035} color="#a38b5e" /><Block at={[side * .46, .96, .02]} size={[.12, .065, .45]} color="#4f6859" /></group>)}
    </group></group></group>
    {showRunHalo(actor.state) && <MatHalo role={actor.role} tone={actor.tone} slot={actor.seat.slot} animated={animated} lead={lead} />}
    {failureSmokeMode(actor.state, animated) !== 'hidden' && <FailureSmoke animated={failureSmokeMode(actor.state, animated) === 'animated'} slot={actor.seat.slot} />}
    <group ref={avatar}><Bird state={actor.state} role={actor.role} animated={animated} phase={actor.seat.slot * 1.8} motion={motion} signal={signal} kind={leisure?.kind} /></group>
  </OfficeHotspot>
}

// 挂钟只显示真实本地时间；演示时段不会修改钟面。
function WallClock({ time, interaction, onOpen }: { time: Date; interaction: OfficeInteraction; onOpen: () => void }) {
  const angles = officeClock(time)
  return <OfficeHotspot id="object:clock" interaction={interaction} onOpen={onOpen}>
    <group position={officeFixtures.clock} scale={1.1}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[.39, .39, .10, 24]} /><meshStandardMaterial color="#63765f" roughness={.92} /></mesh>
      <mesh position={[0, 0, .057]}><circleGeometry args={[.337, 24]} /><meshBasicMaterial color="#dbd2b4" /></mesh>
      {Array.from({ length: 12 }, (_, i) => <group key={i} rotation={[0, 0, -i * Math.PI / 6]}>
        <Block at={[0, .285, .07]} size={[i % 3 ? .016 : .028, i % 3 ? .035 : .06, .012]} color="#596751" />
      </group>)}
      <group rotation={[0, 0, angles.hourAngle]}><Block at={[0, .084, .085]} size={[.032, .19, .016]} color="#3e5346" /></group>
      <group rotation={[0, 0, angles.minuteAngle]}><Block at={[0, .113, .105]} size={[.021, .27, .014]} color="#3e5346" /></group>
      <mesh position={[0, 0, .125]}><circleGeometry args={[.032, 12]} /><meshBasicMaterial color="#b48c57" /></mesh>
    </group>
  </OfficeHotspot>
}
function WallRunClock({ timeActive, runLabel, runState, runStartedAt, runDurationMs, running }: RunClockProps) {
  const elapsed = useRunTime(runStartedAt, (timeActive ?? true) && running)
  const lines = formatClockLines({ running, elapsedMs: elapsed, lastDurationMs: runDurationMs, state: runState })
  const { gl, invalidate } = useThree()
  const texture = useMemo(() => {
    const face = document.createElement('canvas')
    // 保持原逻辑排版，以四倍采样绘字并改善斜视角的纹理清晰度。
    face.width = 2048; face.height = 768
    const texture = new THREE.CanvasTexture(face)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
    return texture
  }, [gl])
  useEffect(() => () => texture.dispose(), [texture])
  useLayoutEffect(() => {
    const context = texture.image.getContext('2d')
    if (!context) return
    paintRunClock(context, lines, runLabel, running)
    texture.needsUpdate = true; invalidate()
  }, [lines.main, lines.sub, running, runLabel, texture, invalidate])
  const { at, width, height } = officeFixtures.runClock
  return <group position={at}>
    <Block at={[0, 0, .025]} size={[width, height, .17]} color="#a58a61" />
    <mesh position={[0, 0, .112]}><planeGeometry args={[width - .19, height - .17]} /><meshBasicMaterial map={texture} toneMapped={false} /></mesh>
    {[-1, 1].map(side => <Block key={side} at={[side * (width / 2 - .055), 0, .12]} size={[.027, .07, .014]} color="#d7be87" />)}
  </group>
}

function RunClockFallback({ timeActive, runLabel, runState, runStartedAt, runDurationMs, running }: RunClockProps) {
  const elapsed = useRunTime(runStartedAt, (timeActive ?? true) && running)
  const lines = formatClockLines({ running, elapsedMs: elapsed, lastDurationMs: runDurationMs, state: runState })
  return <div className={css.runFallback} role="timer" aria-label={runLabel} data-office-run-time><span>{runLabel}</span><strong>{lines.main}{lines.sub && <small>{lines.sub}</small>}</strong></div>
}
function Window({ x }: { x: number }) {
  return <group position={[x, 3.0, -3.65]} scale={[officeFixtures.windows.scaleX, 1.35, 1]}>
    <Block size={[2.05, 1.75, .15]} color="#343f3b" />
    <WindowSurface at={[0, 0, .09]} size={[1.84, 1.53, .025]} />
    {[0, 1, 2, 3, 4].map(i => <group key={i}><WindowSurface at={[-.73 + i * .35, -.49 + i % 3 * .09, .11]} size={[.25, .38 + i % 3 * .18, .02]} skyline />
      {i % 2 === 0 && <Block at={[-.72 + i * .35, -.35, .124]} size={[.055, .07, .008]} color="#bbaa7f" glow />}</group>)}
    <Block at={[0, 0, .14]} size={[.065, 1.6, .06]} color="#909984" />
    <Block at={[0, -.18, .14]} size={[1.85, .045, .06]} color="#909984" />
    <Block at={[0, .40, .14]} size={[1.85, .045, .06]} color="#909984" />
    {/* 短帘与窗沿绿植形成完整窗景，保持原低多边形材质。 */}
    <Block at={[0, .83, .23]} size={[2.1, .25, .18]} color="#8e9b80" />
    {[-1, 1].map(side => <group key={`curtain-${side}`}>
      {[0, 1, 2].map(i => <Block key={i} at={[side * (1.02 + i * .065), .03, .20 + i % 2 * .045]} size={[.12, 1.65, .12]} color={i % 2 ? '#73846b' : '#87977b'} />)}
    </group>)}
    <LeafPlant at={[-.64, -.85, .29]} scale={.23} />
    <Block at={[0, -.9, .16]} size={[2.2, .12, .35]} color="#b4a78a" />
    <Block at={[0, .95, .13]} size={[2.23, .11, .32]} color="#9e9f88" />
    {[-1, 1].map(side => <group key={side}><Block at={[side * .94, -.01, .18]} size={[.22, 1.8, .18]} color="#a9a895" /><Block at={[side * 1.03, -.01, .19]} size={[.025, 1.8, .19]} color="#8c947f" /></group>)}
  </group>
}
function WallSconce({ x }: { x: number }) {
  const art = useContext(Art)
  return <group position={[x, 3.55, -3.4]}>
    <Block size={[.22, .5, .12]} color="#55634f" />
    <Rod from={[0, -.1, .1]} to={[0, -.1, .32]} color="#ad9364" radius={.035} />
    <mesh position={[0, .04, .32]} material={art.material('#c8b78d')} castShadow><cylinderGeometry args={[.17, .23, .3, 8, 1, true]} /></mesh>
    <Cylinder at={[0, -.1, .32]} radius={.17} height={.03} color="#f3d5a2" />
    <OfficeLamp at={[0, -.15, .5]} power={4} distance={5.5} />
  </group>
}

/** 原创剪纸山景；大块面呼应办公室材质，不使用真实图片或文字标牌。 */
function LoungePicture() {
  const hill = useMemo(() => new THREE.Shape().moveTo(-1.18, -.52).lineTo(-.35, .52).lineTo(.65, -.52).closePath(), [])
  return <group position={[-5.3, 2.9, 4.9]} rotation={[0, Math.PI / 2, 0]}>
    <Block size={[2.9, 1.8, .12]} color="#b69b70" />
    <Block at={[0, 0, .075]} size={[2.68, 1.58, .025]} color="#d0c8a5" />
    <mesh position={[.68, .32, .105]}><circleGeometry args={[.24, 16]} /><meshBasicMaterial color="#c49a64" /></mesh>
    <mesh position={[.15, -.10, .115]}><shapeGeometry args={[hill]} /><meshBasicMaterial color="#8e9b7b" /></mesh>
    <mesh position={[-.22, -.17, .13]} scale={[1.05, .6, 1]}><shapeGeometry args={[hill]} /><meshBasicMaterial color="#647d68" /></mesh>
    <Block at={[0, -.64, .145]} size={[2.68, .24, .025]} color="#7f8b69" />
  </group>
}

function ArchiveShelf() {
  return <group position={[-5.03, 0, 1.3]}>
    <Block at={[0, 1.55, 0]} size={[.64, 3.1, 1.65]} color="#9f8865" />
    <Block at={[.34, 1.65, 0]} size={[.035, 2.75, 1.43]} color="#586b55" />
    {[.42, 1.05, 1.75, 2.45, 3.1].map(y => <Block key={y} at={[.15, y, 0]} size={[.56, .075, 1.6]} color="#b69b71" />)}
    {[1.1, 2.5].map((y, i) => <group key={y} position={[.38, y, i ? -.52 : -.37]} rotation={[0, Math.PI / 2, 0]}><Books at={[0, 0, 0]} count={i ? 5 : 7} /></group>)}
    {[-.4, .4].map(z => <group key={z}><Block at={[.32, .72, z]} size={[.35, .45, .59]} color="#849174" /><Block at={[.51, .76, z]} size={[.025, .04, .16]} color="#c5b38a" /></group>)}
    <Block at={[.36, 1.94, .35]} size={[.32, .3, .48]} color="#b49b72" />
    <LeafPlant at={[0, 3.15, -.23]} scale={.43} />
  </group>
}
function Lounge() {
  return <group position={officeFixtures.lounge}>
    <Block at={[0, .018, 0]} size={[3.45, .035, 2.7]} color="#7a8568" />
    {[-1.48, 1.48].map(x => <Block key={x} at={[x, .04, 0]} size={[.025, .01, 2.5]} color="#a6ac8d" />)}
    <group rotation={[0, Math.PI / 2, 0]} position={[-.84, 0, -.1]}>
      {[-.82, .82].map(x => <Block key={x} at={[x, .16, 0]} size={[.1, .3, .56]} color="#6e684e" />)}
      <Block at={[0, .4, 0]} size={[2.05, .39, .94]} color="#819478" />
      <Block at={[0, .8, -.38]} size={[2.05, .7, .22]} color="#91a184" />
      {[-.94, .94].map(x => <Block key={x} at={[x, .69, .02]} size={[.22, .48, 1.03]} color="#92a284" />)}
      {[-.43, .43].map(x => <Block key={x} at={[x, .65, .08]} size={[.77, .16, .7]} color="#a5af91" />)}
      <Block at={[-.58, .88, -.17]} size={[.38, .38, .13]} rotation={[.1, 0, -.2]} color="#d2bb8b" />
    </group>
    <Block at={[.62, .49, 0]} size={[1.3, .12, .84]} color="#b39973" />
    {[-.43, .43].map(x => <Block key={x} at={[.62 + x, .23, 0]} size={[.1, .48, .55]} color="#7c7359" />)}
    <Block at={[.55, .57, .02]} size={[.46, .045, .34]} color="#506f65" rotation={[0, -.12, 0]} />
    <Block at={[.55, .6, .02]} size={[.4, .025, .28]} color="#cfb98f" rotation={[0, .08, 0]} />
    <Mug at={[.98, .56, -.14]} />
    <LeafPlant at={[-1.31, 0, 1.15]} scale={.85} />
    <group position={[-1.3, 0, -1.18]}><Cylinder at={[0, .05, 0]} radius={.27} height={.09} color="#626a55" /><Rod from={[0, .05, 0]} to={[0, 1.9, 0]} radius={.035} color="#a99875" /><mesh position={[0, 1.92, 0]}><cylinderGeometry args={[.28, .38, .43, 12, 1, true]} /><meshStandardMaterial color="#dcc49a" side={THREE.DoubleSide} roughness={1} emissive="#dec08f" emissiveIntensity={.25} /></mesh><OfficeLamp at={[0, 1.7, 0]} power={1.8} distance={3.5} /></group>
  </group>
}
function CoffeeCorner({ onOpen, interaction }: { onOpen: () => void; interaction: OfficeInteraction }) {
  return <group position={officeFixtures.coffee}>
    <Block at={[0, .47, 0]} size={[2.6, .9, .86]} color="#7b8770" />
    <Block at={[0, .96, 0]} size={[2.74, .14, .98]} color="#b9a17c" />
    {[-.83, 0, .83].map(x => <group key={x}><Block at={[x, .5, .44]} size={[.77, .69, .035]} color="#919a7d" /><Block at={[x + .23, .61, .48]} size={[.04, .16, .05]} color="#4f5f4b" /></group>)}
    <Block at={[-.6, 1.32, -.03]} size={[.62, .61, .48]} color="#475b50" />
    <Block at={[-.6, 1.54, .23]} size={[.48, .11, .12]} color="#b5b39a" />
    <Block at={[-.6, 1.25, .24]} size={[.39, .21, .025]} color="#293c34" />
    <Block at={[-.6, 1.075, .24]} size={[.48, .06, .43]} color="#829188" />
    <Cylinder at={[-.82, 1.63, -.08]} radius={.115} height={.12} color="#88715b" />
    <Ball at={[-.45, 1.55, .299]} size={[.025, .025, .014]} color="#dfb775" />
    <Rod from={[-.6, 1.46, .27]} to={[-.6, 1.35, .27]} radius={.022} color="#a9b6a4" />
    <Mug at={[-.6, 1.04, .25]} color="#e1c6a1" />
    <Mug at={[-1.02, 1.04, .16]} color="#c4bf98" />
    <OfficeHotspot id="object:messages" interaction={interaction} onOpen={onOpen}><group position={[.48, 1.04, .13]}>
      {/* 原创桌面通讯台：底座、话筒与天线表达用途，屏幕符号仅作设备装饰。 */}
      <Block at={[.06, .065, .04]} size={[1.46, .13, .66]} color="#525f50" />
      <Block at={[-.08, .39, -.04]} size={[1.06, .59, .43]} color="#89977c" />
      <Block at={[-.22, .43, .185]} size={[.58, .35, .025]} color="#344c43" />
      <Block at={[-.22, .45, .204]} size={[.37, .18, .012]} color="#c6cc9b" glow />
      <Block at={[-.32, .34, .204]} size={[.10, .09, .012]} rotation={[0, 0, -.45]} color="#c6cc9b" glow />
      {[0, 1, 2, 3].map(i => <Block key={i} at={[.24, .32 + i * .075, .185]} size={[.16, .025, .025]} color="#46594c" />)}
      <Ball at={[-.4, .18, .19]} size={[.05, .05, .035]} color="#d7b77c" />
      <Ball at={[-.18, .18, .19]} size={[.05, .05, .035]} color="#526854" />
      <Rod from={[.28, .68, .08]} to={[.39, 1.39, .08]} radius={.023} color="#b2bba1" />
      <Ball at={[.39, 1.39, .08]} size={[.038, .038, .038]} color="#d5c69c" />
      <Cylinder at={[.61, .17, .12]} radius={.13} height={.16} color="#78876f" />
      <Rod from={[.61, .23, .12]} to={[.61, .56, .12]} radius={.027} color="#46594c" />
      <Rod from={[.61, .56, .12]} to={[.48, .72, .12]} radius={.027} color="#46594c" />
      <Ball at={[.47, .74, .12]} size={[.095, .14, .09]} color="#3c4f44" />
    </group></OfficeHotspot>
    <Block at={[0, 2.18, -.45]} size={[2.78, 2.35, .1]} color="#63735e" />
    {[-1.34, 1.34].map(x => <Block key={x} at={[x, 2.18, -.37]} size={[.1, 2.45, .13]} color="#a68e68" />)}
    <Block at={[0, 3.35, -.2]} size={[2.9, .12, .62]} color="#b69a72" />
    <Books at={[-1.01, 3.42, -.23]} count={5} />
    <Block at={[-.15, 3.47, -.15]} size={[.5, .12, .36]} color="#c2b287" />
    <Block at={[-.15, 3.58, -.15]} size={[.43, .08, .3]} color="#879377" />
    <LeafPlant at={[.86, 3.42, -.23]} scale={.43} />
  </group>
}
function Bulletin({ onOpen, interaction }: { onOpen: () => void; interaction: OfficeInteraction }) {
  const art = useContext(Art)
  return <OfficeHotspot id="object:tasks" interaction={interaction} onOpen={onOpen}><group position={officeFixtures.tasks}>
    <Block size={[3.0, 1.7, .11]} color="#b39a70" />
    <Block at={[0, 0, .065]} size={[2.8, 1.49, .015]} color="#786f52" />
    {[-.91, 0, .91].map((x, i) => <group key={x} position={[x, .10 - i % 2 * .08, .08]} rotation={[0, 0, (i - 1) * .035]}>
      <Block size={[.68, .95, .018]} color={['#d2c39d', '#adb99d', '#d0b69b'][i]!} />
      <mesh position={[0, .4, .02]} material={art.material('#8c6b45')}><sphereGeometry args={[.024, 6, 4]} /></mesh>
      {[0, 1, 2, 3].map(j => <Block key={j} at={[-.04, .22 - j * .14, .025]} size={[j === 3 ? .28 : .43, .023, .008]} color="#9a967b" />)}
    </group>)}
    <Block at={[0, -.83, .18]} size={[3.12, .08, .38]} color="#b39a70" />
    <Block at={[.96, -.75, .2]} size={[.36, .07, .15]} color="#d1c9a4" />
  </group></OfficeHotspot>
}
function Entrance({ arrivals, animated }: { arrivals?: ReadonlyMap<string, OfficeArrival>; animated: boolean }) {
  const hinge = useRef<THREE.Group>(null!)
  const { invalidate } = useThree()
  const update = () => {
    const now = performance.now()
    let open = 0
    if (animated) for (const entry of arrivals?.values() ?? []) {
      const age = now - entry.start
      open = Math.max(open, Math.min(1, Math.max(0, age / 450), Math.max(0, (1900 - age) / 500)))
      if (age < 1900) invalidate()
    }
    hinge.current.rotation.y = -open * 1.25
  }
  useLayoutEffect(() => { update(); invalidate() }, [arrivals, animated, invalidate])
  useFrame(update)
  return <group position={[officeDoor[0], 0, -3.57]}>
    <Block at={[0, 1.54, 0]} size={[1.4, 3.08, .05]} color="#303d34" />
    {[-.77, .77].map(x => <Block key={x} at={[x, 1.6, .06]} size={[.14, 3.2, .18]} color="#b6a27d" />)}
    <Block at={[0, 3.24, .06]} size={[1.68, .14, .19]} color="#b6a27d" />
    <Block at={[0, .04, .17]} size={[1.68, .08, .48]} color="#9f9276" />
    <group ref={hinge} position={[-.7, 0, .08]}>
      <Block at={[.7, 1.52, 0]} size={[1.4, 3.04, .10]} color="#63765f" />
      <Block at={[.7, 2.1, .07]} size={[.92, 1.18, .025]} color="#b4bb9e" />
      <Block at={[1.16, 1.12, .09]} size={[.17, .04, .07]} color="#d4bc87" />
    </group>
  </group>
}
function Room({ children, onNavigate, arrivals, animated, interaction }: { children: ReactNode; onNavigate: SceneProps['onNavigate']; arrivals?: ReadonlyMap<string, OfficeArrival>; animated: boolean; interaction: OfficeInteraction }) {
  const art = useContext(Art)
  return <>
    {/* 墙地面连续延伸出视口，避免微缩模型外围露出黑色底板。 */}
    <mesh position={[0, .015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[200, 200]} /><meshStandardMaterial map={art.floorTexture} roughness={.95} /></mesh>
    <Block at={[0, 200, -3.77]} size={[400, 400, .22]} color="#77836b" />
    <Block at={[-5.55, 200, 0]} size={[.22, 400, 400]} color="#68765f" />
    <Block at={[0, .21, -3.61]} size={[200, .2, .08]} color="#55664f" />
    <Block at={[-5.4, .21, 0]} size={[.08, .2, 200]} color="#52634b" />
    <Block at={[0, .65, -3.6]} size={[200, .92, .09]} color="#63745e" />
    <Block at={[0, 1.14, -3.53]} size={[200, .08, .15]} color="#8d967b" />
    <Block at={[-5.37, .65, 0]} size={[.09, .92, 200]} color="#5d7058" />
    <Block at={[-5.3, 1.14, 0]} size={[.15, .08, 200]} color="#879276" />
    <Block at={[0, 5.05, -3.5]} size={[200, .13, .18]} color="#9da38c" />
    <Block at={[-5.25, 5.05, 0]} size={[.18, .13, 200]} color="#929d84" />
    <Entrance arrivals={arrivals} animated={animated} />
    {officeFixtures.windows.centers.map(x => <Window key={x} x={x} />)}<CoffeeCorner interaction={interaction} onOpen={() => onNavigate('messages')} /><Bulletin interaction={interaction} onOpen={() => onNavigate('tasks')} />
    <LeafPlant at={[-4.65, 0, -2.9]} scale={1.03} />
    <LeafPlant at={[12.9, 0, -2.9]} scale={1.15} />
    <Lounge />
    <ArchiveShelf /><LoungePicture />
    {/* 公告板、挂钟与下柜组成同一组，设备无需各自占一段墙。 */}
    <group position={[officeFixtures.tasks[0], 0, -3.1]}>
      <Block at={[0, .48, 0]} size={[3.65, .92, .6]} color="#78836b" />
      <Block at={[0, .98, 0]} size={[3.8, .12, .72]} color="#b59b74" />
      {[-1.18, 0, 1.18].map(x => <group key={x}><Block at={[x, .51, .32]} size={[1.08, .7, .035]} color="#8c977b" /><Block at={[x, .68, .35]} size={[.22, .03, .04]} color="#bca77b" /></group>)}
    </group>
    <WallSconce x={2.35} /><WallSconce x={6.25} />
    {children}
  </>
}

function MessageFlight({ flight, actors, positions }: { flight: Flight; actors: OfficeActor[]; positions: RefObject<Map<string, V3>> }) {
  const mesh = useRef<THREE.Group>(null!)
  const from = actors.find(a => a.member.id === flight.from), to = actors.find(a => a.member.id === flight.to)
  const curve = useMemo(() => new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()), [])
  useFrame(() => {
    if (!from || !to || !mesh.current) return
    const point = (actor: OfficeActor) => positions.current?.get(actor.member.id) ?? [location(actor.seat)[0], .34, location(actor.seat)[2] + .97] as V3
    curve.v0.set(...point(from)).y += 1.65
    curve.v2.set(...point(to)).y += 1.65
    curve.v1.copy(curve.v0).lerp(curve.v2, .5).y += 1.5
    const t = Math.max(0, Math.min(1, (performance.now() - flight.start) / 2400))
    mesh.current.position.copy(curve.getPoint(t)); mesh.current.rotation.set(-.25 + Math.sin(t * Math.PI * 4) * .12, Math.atan2(curve.v2.x - curve.v0.x, curve.v2.z - curve.v0.z), Math.sin(t * Math.PI * 2) * .2)
  })
  if (!from || !to || from === to) return null
  return <group ref={mesh}>
    <Block size={[.38, .24, .045]} color="#e4d6ad" />
    <Rod from={[-.18, .11, .025]} to={[0, -.025, .025]} radius={.012} color="#a78f60" />
    <Rod from={[.18, .11, .025]} to={[0, -.025, .025]} radius={.012} color="#a78f60" />
    <Block at={[0, -.035, .032]} size={[.045, .04, .012]} color="#9f7850" />
  </group>
}

function CameraRig({ actors, objects, labelRefs, zoom, reset, positions, cameraState }: { cameraState: SceneProps['cameraState']; actors: OfficeActor[]; objects: SceneObject[]; labelRefs: RefObject<Map<string, HTMLButtonElement>>; zoom: number; reset: number; positions: RefObject<Map<string, V3>> }) {
  const { camera, gl, size, invalidate } = useThree()
  const controls = useMemo(() => new OrbitControls(camera, gl.domElement), [camera, gl.domElement])
  const seatKey = actors.map(actor => actor.seat.slot).join(',')
  const points = useMemo(() => officeFocusPoints(actors.map(actor => actor.seat)), [seatKey])
  useLayoutEffect(() => {
    controls.enableDamping = false; controls.enablePan = false; controls.enableZoom = false
    controls.minAzimuthAngle = officeViewAngles.minAzimuth; controls.maxAzimuthAngle = officeViewAngles.maxAzimuth
    controls.minPolarAngle = officeViewAngles.minPolar; controls.maxPolarAngle = officeViewAngles.maxPolar
    return () => controls.dispose()
  }, [controls])
  useLayoutEffect(() => {
    // 横向窗口采用更正面的视角，窄窗口保留等距纵深；手动旋转在 resize 时保持。
    const aspect = size.width / Math.max(1, size.height - 240)
    const azimuth = THREE.MathUtils.clamp(.75 - aspect * .2, .24, .55)
    const polar = THREE.MathUtils.clamp(.7 + aspect * .13, .82, 1.08)
    const saved = cameraState.current
    if (saved && saved.reset === reset) {
      camera.position.fromArray(saved.position); controls.target.fromArray(saved.target)
      controls.update(); invalidate(); return
    }
    controls.target.copy(new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3()))
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSphericalCoords(30, polar, azimuth))
    controls.update(); invalidate()
  }, [camera, controls, reset, points, invalidate])
  useLayoutEffect(() => {
    const ortho = camera as THREE.OrthographicCamera
    if (!size.width || !size.height) return
    const insets: OfficeInsets = { top: 76, left: 28, right: 28, bottom: Math.max(28, Math.min(size.height * .45, 180)) }
    const fit = () => {
      const view = fitOfficeView(points, ortho, size.width, size.height, insets, zoom)
      ortho.zoom = view.zoom
      ortho.setViewOffset(size.width, size.height, view.viewOffset.x, view.viewOffset.y, size.width, size.height)
      cameraState.current = { position: camera.position.toArray() as V3, target: controls.target.toArray() as V3, reset }
      invalidate()
    }
    // 不在 change 中调用 controls.update，避免重入与拖动中心漂移。
    controls.addEventListener('change', fit); fit()
    return () => { controls.removeEventListener('change', fit) }
  }, [camera, controls, size.width, size.height, zoom, points, reset, invalidate])
  useFrame(() => {
    const labels = [...actors.map(actor => {
      const at = [...(positions.current?.get(actor.member.id) ?? [location(actor.seat)[0], .34, location(actor.seat)[2] + .97])] as V3; at[1] += 2.11
      return { id: actor.member.id, at }
    }), ...objects.map(object => ({ id: `object:${object.id}`, at: object.at }))]
    for (const label of labels) {
      const node = labelRefs.current?.get(label.id); if (!node) continue
      const pos = new THREE.Vector3(...label.at).project(camera)
      const screenX = (pos.x * .5 + .5) * size.width
      node.style.transform = `translate(-50%, -100%) translate(${screenX}px,${(-pos.y * .5 + .5) * size.height}px)`
      if (node.dataset.officeBeat || node.dataset.officeChatter) {
        const margin = Math.min(108, size.width / 2)
        const shift = Math.max(margin, Math.min(size.width - margin, screenX)) - screenX
        node.style.setProperty('--leisure-shift', `${shift}px`)
      }
      node.style.visibility = pos.z < 1 && Math.abs(pos.x) < 1 && Math.abs(pos.y) < 1 ? 'visible' : 'hidden'
    }
  })
  return null
}
function Diorama({ cameraState, time, daylightHour, onClock, interaction, arrivals, actors, objects, onNavigate, flights, animated, zoom, cameraReset, selected, onOpen, labelRefs, timeActive, runLabel, runState, runStartedAt, runDurationMs, running, leisure, chatterActive, catBubble, catLines, catPreview, catSpeakingUntil }: SceneProps & { time: Date; daylightHour?: number; onClock: () => void; labelRefs: RefObject<Map<string, HTMLButtonElement>>; interaction: OfficeInteraction; leisure?: LeisureCue; chatterActive: boolean; catBubble: RefObject<HTMLDivElement>; catPreview: boolean; catSpeakingUntil: MutableRefObject<number> }) {
  const art = useMemo(createAssets, [])
  const positions = useRef(new Map<string, V3>())
  const { gl } = useThree()
  useEffect(() => {
    const previous = gl.domElement.style.cursor
    gl.domElement.style.cursor = interaction.hovered ? 'pointer' : 'grab'
    return () => { gl.domElement.style.cursor = previous }
  }, [gl, interaction.hovered])
  useEffect(() => () => art.dispose(), [art])
  useFrame(({ clock }) => {
    if (!running || !animated) return
    art.screenFeeds.forEach((texture, index) => { texture.offset.y = -((clock.elapsedTime * .32 + index / 3) % 1) })
  })
  return <Art.Provider value={art}>
    <color attach="background" args={['#252c29']} />
    <OfficeEnvironment hour={daylightHour ?? officeLocalHour(time)} animated={animated}>
    <WallClock time={time} interaction={interaction} onOpen={onClock} />
    <WallRunClock {...{ timeActive, runLabel, runState, runStartedAt, runDurationMs, running }} />
    <Room onNavigate={onNavigate} arrivals={arrivals} animated={animated} interaction={interaction}>
      <OfficeCat animated={animated} quiet={Boolean(arrivals?.size || flights.length || leisure || chatterActive)} seats={actors.map(actor => actor.seat)} bubble={catBubble} lines={catLines} material={art.material} preview={catPreview} speakingUntil={catSpeakingUntil} />
      {actors.map(actor => <Workstation key={actor.member.id} actor={actor} interaction={interaction} animated={animated} selected={selected === actor.member.id} onOpen={() => onOpen(actor.member)} arrival={arrivals?.get(actor.member.id)} positions={positions} labelRefs={labelRefs} leisure={leisure && leisure.id === actor.member.id ? leisure.plan : undefined} signal={(() => {
        const recent = flights.filter(flight => flight.from !== flight.to && (flight.from === actor.member.id || flight.to === actor.member.id)).at(-1)
        const other = recent && actors.find(other => other.member.id === (recent.from === actor.member.id ? recent.to : recent.from))
        if (recent && other) {
          const at = location(other.seat), here = location(actor.seat)
          const angle = Math.atan2(at[0] - here[0], at[2] - here[2]) - Math.PI
          const turn = Math.atan2(Math.sin(angle), Math.cos(angle))
          const start = recent.start + (recent.from === actor.member.id ? 0 : 1650)
          return { start, until: start + 750, turn: Math.max(-1.1, Math.min(1.1, turn)), kind: recent.from === actor.member.id ? 'send' : 'receive' }
        }
        const entry = actor.member.role === 'lead' ? [...(arrivals?.values() ?? [])].at(-1) : undefined
        return entry ? { start: entry.start + 650, until: entry.start + 1350, turn: -1, kind: 'welcome' } : undefined
      })()} />)}
      {flights.map(flight => <MessageFlight key={flight.id} flight={flight} actors={actors} positions={positions} />)}
    </Room>
    <CameraRig actors={actors} objects={objects} labelRefs={labelRefs} cameraState={cameraState} zoom={zoom} reset={cameraReset} positions={positions} />
    </OfficeEnvironment>
  </Art.Provider>
}
class SceneBoundary extends Component<{ children: ReactNode; label: string; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error) { this.props.onFailure(); console.error('[Gary Agent Teams] 办公室 3D 渲染失败', error) }
  render() { return this.state.failed ? <div className={css.sceneUnavailable}>{this.props.label}</div> : this.props.children }
}

function useOfficeDaily(props: SceneProps, enabled: boolean, catSpeakingUntil: RefObject<number>, preview?: OfficeLeisureKind) {
  const [cue, setCue] = useState<LeisureCue | ChatterCue>()
  const candidates = props.actors.filter(actor => canOfficeLeisure(actor.state, enabled,
    Boolean(props.arrivals?.size) || props.flights.some(flight => flight.from === actor.member.id || flight.to === actor.member.id))
    && (!preview || (officeLeisureKinds[officeLeisureRole(actor.seat)] as readonly OfficeLeisureKind[]).includes(preview)))
  const speakers = enabled && !preview && !props.flights.length && !props.arrivals?.size ? props.actors.flatMap(actor => {
    const phase = officeChatterPhase(actor.state)
    return phase ? [{ id: actor.member.id, slot: actor.seat.slot, phase }] : []
  }) : []
  const available = useRef({ speakers, candidates })
  useLayoutEffect(() => { available.current = { speakers, candidates } })
  const chatterRotation = useRef<OfficeChatterRotation>({ slots: { idle: -1, working: -1 }, nextLines: new Map() })
  const leisureRotation = useRef<OfficeLeisureRotation>({ lastTeammate: 0, debut: 0, turns: new Map() })
  const previous = useRef<'chatter' | 'leisure'>()
  const canTalk = speakers.length > 0, canAct = candidates.length > 0
  const chatter = cue && 'phase' in cue && speakers.some(speaker => speaker.id === cue.id && speaker.phase === cue.phase) ? cue : undefined
  const leisure = cue && 'plan' in cue && candidates.some(actor => actor.member.id === cue.id) ? cue : undefined
  useEffect(() => {
    if (cue && !chatter && !leisure) { setCue(undefined); return }
    if (!canTalk && !canAct) return
    const until = chatter?.until ?? leisure?.plan.until
    const wait = until !== undefined ? until - performance.now() : preview ? 350 : previous.current ? (canTalk && canAct ? 3500 : 5200) : 1000
    const play = () => {
      if (cue) { setCue(undefined); return }
      const remaining = (catSpeakingUntil.current ?? 0) - performance.now()
      if (remaining > 0) { timer = setTimeout(play, Math.ceil(remaining)); return }
      const { speakers, candidates } = available.current
      if (speakers.length && (previous.current !== 'chatter' || !candidates.length)) {
        const next = nextOfficeChatter(speakers, chatterRotation.current)
        if (next) { previous.current = 'chatter'; setCue({ ...next, until: performance.now() + officeSpeechHoldMs }) }
      } else {
        const next = nextOfficeLeisure(candidates, leisureRotation.current)
        if (next) { previous.current = 'leisure'; setCue({ id: next.actor.member.id, plan: planOfficeLeisure(next.actor.seat, preview ?? next.kind, performance.now()) }) }
      }
    }
    let timer = setTimeout(play, Math.max(0, wait))
    return () => clearTimeout(timer)
  }, [canTalk, canAct, chatter, leisure, cue, catSpeakingUntil, preview])
  return { leisure, chatter }
}

export function OfficeScene(props: SceneProps) {
  const labelRefs = useRef(new Map<string, HTMLButtonElement>())
  const catBubble = useRef<HTMLDivElement>(null!)
  const catSpeakingUntil = useRef(0)
  const catPreview = useContext(OfficeCatPreview)
  const leisurePreview = useContext(OfficeLeisurePreview)
  const [hovered, setHovered] = useState<string>()
  const [focused, setFocused] = useState<string>()
  const [failed, setFailed] = useState(false)
  const [clockOpen, setClockOpen] = useState(false)
  const { time, previewHour } = useOfficeTime(props.timeActive ?? true)
  const clockText = time.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const dateText = time.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' })
  const objects: SceneObject[] = [...props.objects, { id: 'clock', at: [officeFixtures.clock[0], officeFixtures.clock[1] + .55, -3.35], label: `${props.clockLabel} ${clockText}` }]
  const openClock = () => { setClockOpen(value => !value); labelRefs.current.get('object:clock')?.focus() }
  useEffect(() => {
    if (!clockOpen) return
    const close = (event: PointerEvent) => { if (!(event.target instanceof Element) || !event.target.closest('[data-office-clock]')) setClockOpen(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [clockOpen])
  useEffect(() => {
    const present = (id?: string) => !id || props.actors.some(actor => `member:${actor.member.id}` === id) || objects.some(object => `object:${object.id}` === id)
    if (!present(hovered)) setHovered(undefined)
    if (!present(focused)) setFocused(undefined)
  }, [props.actors, props.objects, props.animated, hovered, focused])
  const interaction: OfficeInteraction = { active: hovered ?? focused, hovered, onHover: setHovered }
  // 无 WebGL 的环境仍保留原有成员、任务与通信列表；不以截图伪装实时场景。
  const supported = typeof window !== 'undefined' && 'WebGL2RenderingContext' in window
  const { leisure, chatter } = useOfficeDaily(props, supported && !failed && props.animated && !catPreview, catSpeakingUntil, leisurePreview)
  const continuous = props.animated && (props.actors.some(actor => actor.state === 'running') || props.flights.length > 0)
  return <div className={css.scene3d} data-office-time={time.toISOString()} data-office-hour={previewHour ?? officeLocalHour(time)} data-spatial={supported && !failed} data-office-highlight={interaction.active} aria-label={props.sceneLabel} onPointerLeave={() => setHovered(undefined)}>
    <SceneBoundary label={props.unavailable} onFailure={() => setFailed(true)}>
      {/* 正交相机允许负近裁面，避免俯视时把延伸到相机后方的室内墙切开。 */}
      {supported ? <Canvas orthographic shadows dpr={[1, 1.6]} frameloop={!props.active ? 'never' : continuous ? 'always' : 'demand'} camera={{ position: [12, 18, 17], near: -600, far: 150, zoom: 50 }}
        gl={{ antialias: true, alpha: false, powerPreference: 'low-power' }} onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1; gl.shadowMap.type = THREE.PCFSoftShadowMap }}>
        <Diorama {...props} objects={objects} time={time} daylightHour={previewHour} onClock={openClock} labelRefs={labelRefs} interaction={interaction} leisure={leisure} chatterActive={!!chatter} catBubble={catBubble} catPreview={catPreview} catSpeakingUntil={catSpeakingUntil} />
      </Canvas> : <div className={css.sceneUnavailable}>{props.unavailable}</div>}
    </SceneBoundary>
    {(!supported || failed) && <RunClockFallback {...props} />}
    <div className={css.sceneLabels}>
      {supported && !failed && <div ref={catBubble} className={`${css.speechBubble} ${css.catBubble}`} data-office-cat-bubble aria-hidden="true"><b>{props.catLabel}</b><span /></div>}
      {props.actors.map(actor => <button key={actor.member.id} ref={node => { if (node) labelRefs.current.set(actor.member.id, node); else labelRefs.current.delete(actor.member.id) }}
      type="button" aria-label={`${actor.member.name} ${actor.label}`} onPointerEnter={() => setHovered(`member:${actor.member.id}`)} onPointerLeave={() => setHovered(undefined)} onFocus={() => setFocused(`member:${actor.member.id}`)} onBlur={() => setFocused(undefined)} data-office-member={actor.member.id} data-office-arriving={props.arrivals?.has(actor.member.id) || undefined} data-office-chatter={chatter && chatter.id === actor.member.id ? chatter.phase : undefined} data-selected={props.selected === actor.member.id} data-state={actor.state} onClick={() => props.onOpen(actor.member)} title={`${actor.member.name} · ${actor.label}`}>
      <strong style={agentColorStyle(actor.role, actor.tone)}>{actor.member.name}</strong><span>{actor.label}</span>
      {leisure && leisure.id === actor.member.id && <small className={`${css.speechBubble} ${css.agentBubble}`} aria-hidden="true">{props.leisureLines[leisure.plan.kind]}</small>}
      {chatter && chatter.id === actor.member.id && <small className={`${css.speechBubble} ${css.agentBubble}`} aria-hidden="true">{props.chatterLine(actor.role, chatter.phase, chatter.line)}</small>}
    </button>)}
      {objects.map(object => <button key={object.id} type="button" aria-label={object.label} data-office-clock={object.id === 'clock' || undefined} data-open={object.id === 'clock' && clockOpen || undefined} aria-expanded={object.id === 'clock' ? clockOpen : undefined} onKeyDown={event => { if (object.id === 'clock' && event.key === 'Escape') { setClockOpen(false); event.stopPropagation() } }} onFocus={() => setFocused(`object:${object.id}`)} onBlur={() => setFocused(undefined)} data-office-object={object.id} ref={node => { if (node) labelRefs.current.set(`object:${object.id}`, node); else labelRefs.current.delete(`object:${object.id}`) }} onClick={() => object.id === 'clock' ? openClock() : props.onNavigate(object.id)}>
        {object.id !== 'clock' && <span aria-hidden="true">{object.id === 'tasks' ? '▤' : '↔'}</span>}<strong>{object.label}</strong>{object.id === 'clock' && clockOpen && <small>{dateText}</small>}
      </button>)}
    </div>
  </div>
}
