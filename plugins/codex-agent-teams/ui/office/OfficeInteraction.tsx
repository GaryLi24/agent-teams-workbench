import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'

export type OfficeInteraction = { active?: string; hovered?: string; onHover: (target?: string) => void }

/** 轮廓沿视图法线外扩，世界空间宽度一致；不缩放原物件，也不改变共享材质。 */
export function OfficeHotspot({ id, interaction, onOpen, children, visualRef }: {
  id: string; interaction: OfficeInteraction; onOpen: () => void; children: ReactNode; visualRef?: RefObject<THREE.Group>
}) {
  const root = useRef<THREE.Group>(null!)
  const { invalidate } = useThree()
  const active = interaction.active === id
  useLayoutEffect(() => {
    if (!active) return
    const target = visualRef?.current ?? root.current
    const outline = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color('#f0dfad') }, thickness: { value: .025 } },
      vertexShader: `uniform float thickness;
        void main() {
          vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
          viewPosition.xyz += normalize(normalMatrix * normal) * thickness;
          gl_Position = projectionMatrix * viewPosition;
        }`,
      fragmentShader: `uniform vec3 color;
        void main() {
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide, depthWrite: false,
    })
    const meshes: THREE.Mesh[] = []
    target.traverse(object => { if (object instanceof THREE.Mesh) meshes.push(object) })
    const restore = meshes.map(mesh => {
      const original = mesh.material
      const brighten = (source: THREE.Material) => {
        const material = source.clone()
        if (material instanceof THREE.MeshStandardMaterial) material.emissive.lerp(new THREE.Color('#e7d6a9'), .18)
        else if (material instanceof THREE.MeshBasicMaterial) material.color.lerp(new THREE.Color('#f0dfad'), .12)
        return material
      }
      const materials = (Array.isArray(original) ? original : [original]).map(brighten)
      mesh.material = Array.isArray(original) ? materials : materials[0]!
      const edge = new THREE.Mesh(mesh.geometry, outline)
      edge.raycast = () => {}; edge.renderOrder = 1
      mesh.add(edge)
      return () => { mesh.remove(edge); mesh.material = original; materials.forEach(material => material.dispose()) }
    })
    invalidate()
    return () => { restore.forEach(dispose => dispose()); outline.dispose(); invalidate() }
  }, [active, visualRef, invalidate])
  return <group ref={root}
    onPointerOver={event => { event.stopPropagation(); interaction.onHover(id) }}
    onPointerOut={() => interaction.onHover(undefined)}
    onClick={event => { event.stopPropagation(); if (event.delta <= 4) onOpen() }}>
    {children}
  </group>
}
