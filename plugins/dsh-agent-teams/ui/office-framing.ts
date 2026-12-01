import * as THREE from 'three'
import { officeFixtures, officeLocation, type OfficeSeat } from './office-layout'

export type OfficeInsets = { top: number; right: number; bottom: number; left: number }

// 相机始终从两面墙的室内一侧观察，避免绕到延伸墙体背后。
export const officeViewAngles = { minAzimuth: .12, maxAzimuth: 1.25, minPolar: .55, maxPolar: 1.15 }

/** 只以家具和可交互物件取景；延伸到窗口边缘的墙地面不参与包围盒。 */
export function officeFocusPoints(seats: readonly OfficeSeat[]) {
  const points: THREE.Vector3[] = []
  const box = (min: number[], max: number[]) => {
    for (const x of [min[0]!, max[0]!]) for (const y of [min[1]!, max[1]!]) for (const z of [min[2]!, max[2]!]) points.push(new THREE.Vector3(x, y, z))
  }
  const windowHalfWidth = 1.23 * officeFixtures.windows.scaleX
  for (const x of officeFixtures.windows.centers) box([x - windowHalfWidth, 1.6, -3.6], [x + windowHalfWidth, 4.45, -3.3])
  const [bx, by, bz] = officeFixtures.tasks, [cx, cy, cz] = officeFixtures.clock
  box([bx - 1.95, 0, bz], [bx + 1.95, by + 1, bz + .8])
  box([cx - .45, cy - .45, cz], [cx + .45, cy + .55, cz + .2])
  const { at: [rx, ry, rz], width, height } = officeFixtures.runClock
  box([rx - width / 2, ry - height / 2, rz], [rx + width / 2, ry + height / 2, rz + .15])
  box([.4, 0, -3.6], [2.1, 3.35, -3.1])
  const [fx, , fz] = officeFixtures.coffee, [lx, , lz] = officeFixtures.lounge
  box([fx - 1.4, 0, fz - .5], [fx + 1.5, 4.2, fz + .6])
  box([lx - 1.8, 0, lz - 1.4], [lx + 1.8, 2.2, lz + 1.5])
  box([-5.25, 0, -3.4], [-4.0, 2.1, -2.25])
  box([12.3, 0, -3.5], [13.6, 2.2, -2.3])
  box([-5.3, 0, .4], [-4.4, 4.0, 2.2])
  box([-5.3, 2, 3.4], [-5.1, 3.85, 6.4])
  for (const seat of seats) {
    const [x, , z] = officeLocation(seat)
    const halfWidth = seat.slot === 0 ? 2.45 : 1.45
    box([x - halfWidth, 0, z - (seat.slot === 0 ? 1.4 : .7)], [x + halfWidth, 2.7, z + (seat.slot === 0 ? 2.4 : 1.65)])
  }
  return points
}

/** 将当前相机朝向下的实际投影范围放入安全区域，不拉伸世界坐标。 */
export function fitOfficeView(points: readonly THREE.Vector3[], camera: THREE.OrthographicCamera, width: number, height: number, insets: OfficeInsets, scale = 1) {
  camera.updateMatrixWorld()
  const bounds = new THREE.Box3().setFromPoints(points.map(point => point.clone().applyMatrix4(camera.matrixWorldInverse)))
  const extent = bounds.getSize(new THREE.Vector3()), center = bounds.getCenter(new THREE.Vector3())
  const availableWidth = Math.max(1, width - insets.left - insets.right)
  const availableHeight = Math.max(1, height - insets.top - insets.bottom)
  const zoom = Math.min(availableWidth / Math.max(.1, extent.x), availableHeight / Math.max(.1, extent.y)) * scale
  // 只平移投影窗口，不移动相机或 OrbitControls 的世界旋转中心。
  const viewOffset = { x: center.x * zoom - (insets.left - insets.right) / 2, y: -center.y * zoom + (insets.bottom - insets.top) / 2 }
  return { zoom, viewOffset }
}
