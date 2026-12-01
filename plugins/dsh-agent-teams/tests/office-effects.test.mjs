import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { applyProps } from '@react-three/fiber'
import { Mesh, Group } from 'three'

const require = createRequire(import.meta.url)
const built = await build({
  stdin: { contents: `export * from ${JSON.stringify(fileURLToPath(new URL('../ui/office-effects.ts', import.meta.url)))};`, resolveDir: process.cwd() },
  bundle: true, write: false, outfile: '/virtual/office-effects.js', platform: 'neutral', format: 'cjs',
  external: ['react', 'react-dom', '@deepseek-ai/*'], loader: { '.module.css': 'local-css' },
})
const module = { exports: {} }
new Function('module', 'exports', 'require', built.outputFiles.find(file => file.path.endsWith('.js')).text)(module, module.exports, require)
const { SMOKE_DURATION_MS, SMOKE_PARTICLES, failureSmokeMode, sampleFailureSmoke, sampleHaloPulse, showRunHalo } = module.exports

test('地垫光环只在真实运行态出现，其他状态一律不显示', () => {
  assert.equal(showRunHalo('running'), true)
  for (const state of ['idle', 'inactive', 'awaiting', 'blocked', 'provisioning', 'completed', 'failed']) {
    assert.equal(showRunHalo(state), false, `${state} 不显示地垫光环`)
  }
})

test('失败冒烟只由失败态触发，恢复/重新运行立即停止，reduced-motion 静态降级', () => {
  assert.equal(failureSmokeMode('failed', true), 'animated')
  assert.equal(failureSmokeMode('failed', false), 'static', '减少动态效果时静态灰烟')
  for (const state of ['running', 'idle', 'awaiting', 'completed', 'blocked', 'inactive']) {
    assert.equal(failureSmokeMode(state, true), 'hidden', `${state} 不冒烟`)
  }
  const staticSmoke = sampleFailureSmoke(0, false)
  assert.equal(staticSmoke.particles.length, SMOKE_PARTICLES)
  assert.ok(staticSmoke.particles.every(particle => particle.visible), '静态灰烟可见')
  assert.deepEqual(sampleFailureSmoke(5_000, false).particles, staticSmoke.particles, '静态降级不随时间移动')
})

test('冒烟 2–4 秒渐隐，失败持续只留一缕轻微余烟', () => {
  assert.ok(SMOKE_DURATION_MS >= 2_000 && SMOKE_DURATION_MS <= 4_000, '时长在 2–4 秒内')
  const early = sampleFailureSmoke(0, true)
  assert.equal(early.particles.filter(particle => particle.visible).length, SMOKE_PARTICLES, '失败瞬间冒出一股烟')
  assert.ok(early.opacity > .4, '初始浓烟有限可见')
  const middle = sampleFailureSmoke(1_600, true)
  assert.ok(middle.opacity < early.opacity, '随时间渐隐')
  const residual = sampleFailureSmoke(SMOKE_DURATION_MS + 500, true)
  assert.equal(residual.particles.filter(particle => particle.visible).length, 1, '常驻只留一缕余烟')
  assert.ok(residual.opacity <= .12, '余烟不浓，不遮挡名牌/气泡')
  assert.ok(sampleHaloPulse(0.2) >= 0 && sampleHaloPulse(1.1) <= 1, '光环呼吸幅度受限')
})

test('实现约束：桌沿亮条保留、几何/材质清理、无新增轮询或外部写入', async () => {
  const { readFile } = await import('node:fs/promises')
  const scene = await readFile(new URL('../ui/OfficeScene.tsx', import.meta.url), 'utf8')
  // 桌沿亮条原实现与触发条件必须保留。
  assert.ok(scene.includes("actor.state === 'running' && <WorkstationLights"), '桌沿亮条仍只在运行中显示')
  assert.ok(scene.includes('deskLight.current.position.x'), '桌沿亮条动画仍在')
  // 光环/冒烟只能经纯函数判定挂载。
  assert.ok(scene.includes('showRunHalo(actor.state) && <MatHalo'), '光环由运行态判定挂载')
  assert.ok(scene.includes('failureSmokeMode(actor.state, animated) !== \'hidden\' && <FailureSmoke'), '冒烟由失败态判定挂载')
  assert.ok(scene.includes("userData={{ effect: 'run-halo'"), '光环标记放在 Three userData')
  assert.ok(scene.includes("userData={{ effect: 'failure-smoke'"), '冒烟标记放在 Three userData')
  assert.doesNotMatch(scene, /<(?:mesh|group)\b[^>]*\bdata-/u, 'Three 对象不能接收 DOM data-* 属性')
  // 生命周期：共享几何随场景释放，实例材质卸载时释放。
  assert.ok(scene.includes('haloRing.dispose(); smokePuff.dispose()'), '光环/烟团几何随资产释放')
  assert.ok((scene.match(/material\.dispose\(\)/g) ?? []).length >= 2, '光环与冒烟材质卸载时释放')
  assert.equal(scene.includes('setInterval'), false, '不新增轮询/永久帧循环')
  // 效果不写业务数据。
  const effects = await readFile(new URL('../ui/office-effects.ts', import.meta.url), 'utf8')
  for (const forbidden of ['fetch(', 'updateTask', 'sendMessage', 'localStorage', 'sessionStorage']) {
    assert.equal(scene.includes(forbidden) || effects.includes(forbidden), false, `效果实现不得包含 ${forbidden}`)
  }
})

test('真实 R3F 属性应用：光环和烟雾元数据不会被当成多级对象路径', () => {
  const ring = new Mesh(), smoke = new Group()
  assert.doesNotThrow(() => applyProps(ring, { userData: { effect: 'run-halo', mode: 'pulse' } }))
  assert.doesNotThrow(() => applyProps(smoke, { userData: { effect: 'failure-smoke', mode: 'animated', slot: 2 } }))
  assert.equal(ring.userData.effect, 'run-halo')
  assert.equal(smoke.userData.slot, 2)
})
