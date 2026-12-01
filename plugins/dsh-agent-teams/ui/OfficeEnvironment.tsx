import { createContext, useContext, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { officeDaylight } from './office-time'

function appearance(hour: number) {
  const { day, dusk, lamp } = officeDaylight(hour)
  const mix = (night: string, noon: string, evening: string) => new THREE.Color(night).lerp(new THREE.Color(noon), day).lerp(new THREE.Color(evening), dusk * .65)
  return { sky: mix('#172c31', '#a5c5bc', '#dbad78'), skyline: mix('#283e3d', '#688d80', '#806c52'),
    sun: mix('#a7c1bd', '#ffe5b6', '#ffc189'), ambient: mix('#bdcabe', '#e0dfcb', '#dcc4a4'),
    day, lamp, sunPower: .65 + day * 1.25 + dusk * .3, ambientPower: .5 + day * .04, fillPower: .45 + day * .2 }
}
type Appearance = ReturnType<typeof appearance>
const Environment = createContext<Appearance>(null!)

/** 只在时段变化时补有限帧，不为时钟开启永久渲染循环。 */
export function OfficeEnvironment({ hour, animated, children }: { hour: number; animated: boolean; children: ReactNode }) {
  const target = useMemo(() => appearance(hour), [hour])
  const current = useMemo(() => appearance(hour), [])
  const until = useRef(0)
  const ambient = useRef<THREE.AmbientLight>(null!), hemisphere = useRef<THREE.HemisphereLight>(null!)
  const sun = useRef<THREE.DirectionalLight>(null!), fill = useRef<THREE.DirectionalLight>(null!)
  const { invalidate } = useThree()
  const update = (alpha: number) => {
    for (const key of ['sky', 'skyline', 'sun', 'ambient'] as const) current[key].lerp(target[key], alpha)
    for (const key of ['day', 'lamp', 'sunPower', 'ambientPower', 'fillPower'] as const) current[key] += (target[key] - current[key]) * alpha
    ambient.current.color.copy(current.ambient); ambient.current.intensity = current.ambientPower
    hemisphere.current.color.copy(current.ambient); hemisphere.current.intensity = .75 + current.day * .15
    sun.current.color.copy(current.sun); sun.current.intensity = current.sunPower
    fill.current.intensity = current.fillPower
  }
  useLayoutEffect(() => {
    until.current = animated ? performance.now() + 1200 : 0
    if (!animated) update(1)
    invalidate()
  }, [target, animated, invalidate])
  useFrame((_, delta) => {
    const moving = animated && performance.now() < until.current
    update(moving ? 1 - Math.exp(-Math.min(delta, .1) * 9) : 1)
    if (moving) invalidate()
  }, -1)
  return <Environment.Provider value={current}>
    <ambientLight ref={ambient} intensity={current.ambientPower} color={current.ambient} />
    <hemisphereLight ref={hemisphere} args={[current.sky, '#6d6044', .9]} />
    <directionalLight ref={sun} position={[-4, 10, 5]} intensity={current.sunPower} color={current.sun} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-.0002} shadow-normalBias={.035} shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={11} shadow-camera-bottom={-11} shadow-camera-far={35} shadow-radius={4} />
    <directionalLight ref={fill} position={[5, 6, -5]} intensity={current.fillPower} color="#b8cbc1" />
    {children}
  </Environment.Provider>
}
export function OfficeLamp({ at, power, distance }: { at: [number, number, number]; power: number; distance: number }) {
  const environment = useContext(Environment), light = useRef<THREE.PointLight>(null!)
  useFrame(() => { light.current.intensity = power * environment.lamp })
  return <pointLight ref={light} position={at} color="#ffd298" intensity={power * environment.lamp} decay={2} distance={distance} />
}
export function WindowSurface({ at, size, skyline = false }: { at: [number, number, number]; size: [number, number, number]; skyline?: boolean }) {
  const environment = useContext(Environment), material = useRef<THREE.MeshBasicMaterial>(null!)
  useFrame(() => { material.current.color.copy(skyline ? environment.skyline : environment.sky) })
  return <mesh position={at}><boxGeometry args={size} /><meshBasicMaterial ref={material} color={skyline ? environment.skyline : environment.sky} /></mesh>
}
