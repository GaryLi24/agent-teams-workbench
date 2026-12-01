import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const built = await build({
  stdin: { contents: `export * from ${JSON.stringify(fileURLToPath(new URL('../ui/run-clock.ts', import.meta.url)))};`, resolveDir: process.cwd() },
  bundle: true, write: false, outfile: '/virtual/run-clock.js', platform: 'neutral', format: 'cjs',
  external: ['react', 'react-dom', '@deepseek-ai/*'], loader: { '.module.css': 'local-css' },
})
const module = { exports: {} }
new Function('module', 'exports', 'require', built.outputFiles.find(file => file.path.endsWith('.js')).text)(module, module.exports, require)
const { RUN_CLOCK_PLACEHOLDER, RUN_CLOCK_TEXTURE, formatClockLines, paintRunClock } = module.exports

test('计时文本四组合：忙碌有/无起点、空闲有/无上一轮时长', () => {
  assert.deepEqual(formatClockLines({ running: true, elapsedMs: 65_000, state: '团队待命' }), { main: '00:01:05' }, '忙碌有起点只显示计时，不带团队待命')
  assert.deepEqual(formatClockLines({ running: true, elapsedMs: undefined, state: '团队待命' }), { main: RUN_CLOCK_PLACEHOLDER }, '忙碌无起点占位且不显示团队待命')
  assert.deepEqual(formatClockLines({ running: false, lastDurationMs: 125_000, state: '团队待命' }), { main: '00:02:05', sub: '团队待命' }, '空闲显示上一轮总用时 + 团队待命')
  assert.deepEqual(formatClockLines({ running: false, lastDurationMs: undefined, state: '团队待命' }), { main: RUN_CLOCK_PLACEHOLDER, sub: '团队待命' }, '空闲无时长占位，不伪造 00:00:00')
  assert.deepEqual(formatClockLines({ running: false, lastDurationMs: 0, state: '团队待命' }), { main: RUN_CLOCK_PLACEHOLDER, sub: '团队待命' }, '零时长不算可信记录')
})

test('3D 纹理绘制与无 WebGL 回退共用同一组合：spy 捕获真实绘制文本', () => {
  const painted = []
  const context = {
    transform: undefined,
    setTransform(...args) { this.transform = args },
    fillRect() {}, beginPath() {}, arc() {}, fill() {},
    fillStyle: '', font: '', textAlign: 'start',
    fillText(text, x, y) { painted.push({ text, x, y }) },
  }
  paintRunClock(context, formatClockLines({ running: false, lastDurationMs: 125_000, state: '团队待命' }), '本轮用时', false)
  assert.deepEqual(context.transform, [4, 0, 0, 4, 0, 0], '保持四倍采样 setTransform')
  assert.deepEqual(RUN_CLOCK_TEXTURE, { width: 2048, height: 768 }, '纹理尺寸不变')
  assert.ok(painted.some(line => line.text === '00:02:05'), '3D 纹理绘制上一轮总用时')
  assert.ok(painted.some(line => line.text === '团队待命'), '3D 纹理绘制状态小字')

  painted.length = 0
  paintRunClock(context, formatClockLines({ running: true, elapsedMs: 65_000, state: '团队待命' }), '本轮用时', true)
  assert.ok(painted.some(line => line.text === '00:01:05'), '3D 忙碌绘制计时')
  assert.equal(painted.some(line => line.text === '团队待命'), false, '3D 忙碌时不显示团队待命')

  painted.length = 0
  paintRunClock(context, formatClockLines({ running: false, lastDurationMs: undefined, state: '团队待命' }), '本轮用时', false)
  assert.ok(painted.some(line => line.text === RUN_CLOCK_PLACEHOLDER), '3D 空闲无时长占位')
  assert.ok(painted.some(line => line.text === '团队待命'), '3D 空闲无时长仍有状态小字')
})
