import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { build } from 'esbuild'
import * as THREE from 'three'

const require = createRequire(import.meta.url)
const result = await build({ entryPoints: [fileURLToPath(new URL('../ui/office-framing.ts', import.meta.url))], bundle: true, write: false, format: 'cjs', platform: 'node', external: ['three'] })
const module = { exports: {} }
new Function('require', 'module', 'exports', result.outputFiles[0].text)(require, module, module.exports)
const { fitOfficeView, officeFocusPoints, officeViewAngles } = module.exports

test('桌面宽窄与多成员取景完整容纳物件和工位，至少贴合一个安全边界', () => {
  for (const [width, height] of [[1680, 838], [981, 853], [1366, 650], [740, 900]]) {
    for (const count of [0, 1, 5, 17]) for (const right of [28, ...(width >= 1280 ? [510] : [])]) {
      const seats = Array.from({ length: count }, (_, slot) => ({ slot, x: 0, z: 0 }))
      const points = officeFocusPoints(seats)
      const camera = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, -600, 150)
      camera.position.set(12, 18, 17); camera.lookAt(new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3()))
      const insets = { top: 76, left: 28, right, bottom: right === 28 ? 180 : 28 }
      const fit = fitOfficeView(points, camera, width, height, insets)
      assert.ok(Number.isFinite(fit.zoom) && fit.zoom > 0)
      camera.zoom = fit.zoom; camera.setViewOffset(width, height, fit.viewOffset.x, fit.viewOffset.y, width, height); camera.updateMatrixWorld()
      const projected = points.map(point => {
        const p = point.clone().project(camera)
        return [(p.x + 1) * width / 2, (1 - p.y) * height / 2]
      })
      const xs = projected.map(p => p[0]), ys = projected.map(p => p[1]), epsilon = 1e-7
      assert.ok(Math.min(...xs) >= insets.left - epsilon && Math.max(...xs) <= width - insets.right + epsilon)
      assert.ok(Math.min(...ys) >= insets.top - epsilon && Math.max(...ys) <= height - insets.bottom + epsilon)
      assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - (width - insets.left - insets.right)) < epsilon || Math.abs(Math.max(...ys) - Math.min(...ys) - (height - insets.top - insets.bottom)) < epsilon)
      const second = fitOfficeView(points, camera, width, height, insets)
      assert.ok(Math.abs(second.viewOffset.x - fit.viewOffset.x) < epsilon && Math.abs(second.viewOffset.y - fit.viewOffset.y) < epsilon, '重复测量不累积投影偏移')
      const enlarged = fitOfficeView(points, camera, width, height, insets, 1.4)
      camera.zoom = enlarged.zoom; camera.setViewOffset(width, height, enlarged.viewOffset.x, enlarged.viewOffset.y, width, height); camera.updateMatrixWorld()
      const center = points.reduce((box, point) => box.expandByPoint(point.clone().project(camera)), new THREE.Box3()).getCenter(new THREE.Vector3())
      assert.ok(Math.abs(width / 2 + center.x * width / 2 - (insets.left + width - insets.right) / 2) < epsilon)
      assert.ok(Math.abs(height / 2 - center.y * height / 2 - (insets.top + height - insets.bottom) / 2) < epsilon, '手动放大仍围绕可用区域中心')
    }
  }
})


test('旋转四个极限角及往返时墙不遮挡焦点，全景始终容纳工位且旋转中心固定', () => {
  for (const [width, height] of [[1421, 877], [981, 853]]) for (const count of [1, 5, 17]) {
    const points = officeFocusPoints(Array.from({ length: count }, (_, slot) => ({ slot })))
    const pivot = new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3())
    const camera = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, -600, 150)
    const insets = { top: 76, left: 28, right: width >= 1280 ? 510 : 28, bottom: 180 }
    const angles = [officeViewAngles.minAzimuth, .35, .65, officeViewAngles.maxAzimuth]
    for (const azimuth of [...angles, ...angles.toReversed()]) for (const polar of [officeViewAngles.minPolar, .85, officeViewAngles.maxPolar]) {
      camera.position.copy(pivot).add(new THREE.Vector3().setFromSphericalCoords(30, polar, azimuth)); camera.lookAt(pivot)
      const originalPosition = camera.position.clone(), originalQuaternion = camera.quaternion.clone()
      for (let repeat = 0; repeat < 2; repeat++) {
        const fit = fitOfficeView(points, camera, width, height, insets)
        camera.zoom = fit.zoom; camera.setViewOffset(width, height, fit.viewOffset.x, fit.viewOffset.y, width, height); camera.updateMatrixWorld()
        assert.ok(camera.position.equals(originalPosition) && camera.quaternion.equals(originalQuaternion), '取景不得移动相机或旋转中心')
        // 屏幕角落也必须先命中室内表面，不能越过墙顶或近裁面露出墙外地板。
        for (const x of [-1, 1]) for (const y of [-1, 1]) {
          const start = new THREE.Vector3(x, y, -1).unproject(camera)
          const end = new THREE.Vector3(x, y, 1).unproject(camera)
          const ray = new THREE.Ray(start, end.clone().sub(start).normalize())
          const surfaces = [
            { plane: new THREE.Plane(new THREE.Vector3(1, 0, 0), 5.44), valid: p => p.y >= 0 && p.y <= 400 && Math.abs(p.z) <= 200 },
            { plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 3.66), valid: p => p.y >= 0 && p.y <= 400 && Math.abs(p.x) <= 200 },
            { plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -.015), valid: p => Math.abs(p.x) <= 100 && Math.abs(p.z) <= 100, floor: true },
          ]
          const hits = surfaces.flatMap(surface => {
            const hit = ray.intersectPlane(surface.plane, new THREE.Vector3())
            return hit && surface.valid(hit) && hit.distanceTo(start) <= end.distanceTo(start) ? [{ ...surface, hit, distance: hit.distanceTo(start) }] : []
          }).sort((a, b) => a.distance - b.distance)
          assert.ok(hits.length > 0, '角落不能露出室内模型边界')
          assert.ok(!hits[0].floor || (hits[0].hit.x >= -5.44 && hits[0].hit.z >= -3.66), JSON.stringify({ width, height, count, azimuth, polar, corner: [x, y], hit: hits[0].hit, start }))
        }
        const towardCamera = camera.position.clone().sub(pivot).normalize()
        for (const point of points) {
          const p = point.clone().project(camera), x = (p.x + 1) * width / 2, y = (1 - p.y) * height / 2
          assert.ok(x >= insets.left - 1e-7 && x <= width - insets.right + 1e-7 && y >= insets.top - 1e-7 && y <= height - insets.bottom + 1e-7)
          // 正交射线从物件朝相机的整个可见区间均留在两面墙的室内半空间。
          const rayOrigin = point.clone().addScaledVector(towardCamera, 100)
          assert.ok(point.x > -5.44 && rayOrigin.x > -5.44 && point.z > -3.66 && rayOrigin.z > -3.66, '墙体不可横穿物件的观察射线')
        }
      }
    }
  }
})
