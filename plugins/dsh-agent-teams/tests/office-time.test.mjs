import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { build } from 'esbuild'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'
import { createRoot } from 'react-dom/client'

const require = createRequire(import.meta.url)
async function load(file) {
  const result = await build({ entryPoints: [fileURLToPath(new URL(file, import.meta.url))], bundle: true, write: false, format: 'cjs', platform: 'node', jsx: 'automatic', external: ['react', 'react/jsx-runtime'] })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', result.outputFiles[0].text)(require, module, module.exports)
  return module.exports
}
const { officeDaylight, officeClock, officeLocalHour, officeTimeDelay } = await load('../ui/office-time.ts')
const { useOfficeTime, OfficeDaylightPreview } = await load('../ui/OfficeTime.tsx')

test('午夜连续、昼夜灯光互补，全天采样保持有限且无跳变', () => {
  assert.deepEqual(officeDaylight(0), officeDaylight(24))
  assert.deepEqual(officeDaylight(-1), officeDaylight(23))
  assert.ok(officeDaylight(12).day > officeDaylight(7).day)
  assert.ok(officeDaylight(18).dusk > officeDaylight(12).dusk)
  assert.ok(officeDaylight(23).lamp > officeDaylight(12).lamp)
  let previous = officeDaylight(0)
  for (let minute = 1; minute <= 1440; minute++) {
    const next = officeDaylight(minute / 60)
    for (const key of ['day', 'dusk', 'lamp']) {
      assert.ok(Number.isFinite(next[key]) && next[key] >= 0 && next[key] <= 1)
      assert.ok(Math.abs(next[key] - previous[key]) < .015, `${minute}: ${key}`)
    }
    previous = next
  }
})

test('挂钟使用本地时区，时针包含分钟，定时器对齐半分钟边界', () => {
  const date = new Date(2026, 10, 18, 15, 30, 15)
  const clock = officeClock(date)
  assert.equal(clock.hourAngle, -3.5 * Math.PI / 6)
  assert.ok(Math.abs(clock.minuteAngle + Math.PI) < 1e-12)
  assert.equal(officeLocalHour(date), 15.5 + 15 / 3600)
  assert.equal(officeClock(new Date(2026, 10, 19, 0, 0)).hourAngle, -0)
  assert.equal(officeTimeDelay(30_000), 30_000)
  assert.equal(officeTimeDelay(59_999), 1)
})

test('隐藏与停用清理时间调度，恢复和焦点校准系统时间，演示光照不篡改挂钟', async () => {
  const dom = new JSDOM('<div id="root"></div>')
  const saved = new Map(), timers = new Map()
  let hidden = false, timerId = 0, now = new Date(2026, 10, 18, 15, 59, 45).getTime()
  const originalNow = Date.now
  Object.defineProperty(dom.window.document, 'hidden', { configurable: true, get: () => hidden })
  for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true,
    setTimeout: (callback, delay) => { timers.set(++timerId, { callback, delay }); return timerId }, clearTimeout: id => timers.delete(id) })) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  }
  Date.now = () => now
  const root = createRoot(dom.window.document.getElementById('root'))
  let observed
  function Probe({ active }) { observed = useOfficeTime(active); return null }
  const render = (active = true, hour) => act(async () => root.render(h(OfficeDaylightPreview.Provider, { value: hour }, h(Probe, { active }))))
  try {
    await render()
    assert.equal(observed.time.getTime(), now)
    assert.equal(timers.size, 1)
    assert.equal([...timers.values()][0].delay, 15_000)
    now += 15_000
    await act(async () => { const [id, timer] = [...timers][0]; timers.delete(id); timer.callback() })
    assert.equal(observed.time.getHours(), 16)
    assert.equal(observed.time.getMinutes(), 0)
    await render(true, 23)
    assert.equal(observed.previewHour, 23)
    assert.equal(observed.time.getHours(), 16)
    hidden = true
    await act(async () => dom.window.document.dispatchEvent(new dom.window.Event('visibilitychange')))
    assert.equal(timers.size, 0)
    now += 86_400_000 + 60_000
    hidden = false
    await act(async () => dom.window.document.dispatchEvent(new dom.window.Event('visibilitychange')))
    assert.equal(observed.time.getTime(), now)
    assert.equal(timers.size, 1)
    now -= 3_600_000
    await act(async () => dom.window.dispatchEvent(new dom.window.Event('focus')))
    assert.equal(observed.time.getTime(), now)
    assert.equal(timers.size, 1)
    await render(false)
    assert.equal(timers.size, 0)
    now += 600_000
    await render()
    assert.equal(observed.time.getTime(), now)
    await act(async () => root.unmount())
    assert.equal(timers.size, 0)
  } finally {
    Date.now = originalNow
    for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key] }
    dom.window.close()
  }
})
