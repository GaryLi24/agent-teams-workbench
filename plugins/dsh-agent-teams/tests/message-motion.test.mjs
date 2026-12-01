import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'

const result = await build({ entryPoints: [fileURLToPath(new URL('../ui/message-motion.ts', import.meta.url))], write: false, format: 'cjs' })
const module = { exports: {} }
new Function('module', 'exports', result.outputFiles[0].text)(module, module.exports)
const { planMessageMotion: plan } = module.exports

test('办公室仅播放新增真实消息，状态更新不重播，删除和到期释放动画', () => {
  const history = [{ id: 'old' }]
  const initial = plan(undefined, history, 0, false)
  assert.equal(initial.flights.size, 0)
  const messages = [...history, { id: 'a' }, { id: 'b' }]
  const added = plan(initial, messages, 100, false)
  assert.deepEqual([...added.flights.keys()], ['a', 'b'])
  assert.equal(added.flights.get('a').until, 2500)
  const delivered = plan(added, messages.map(message => ({ ...message, status: 'delivered' })), 200, false)
  assert.equal(delivered.flights.get('a').until, 2500, '同 ID 状态变化不延长动画')
  const removed = plan(delivered, [history[0], messages[2]], 300, false)
  assert.equal(removed.flights.has('a'), false)
  const expired = plan(removed, [history[0], messages[2]], 2500, false)
  assert.equal(expired.flights.size, 0)
  assert.equal(plan(expired, [history[0], messages[2]], 2600, false).flights.size, 0)
})

test('隐藏或减少动态效果时记录新增 ID，恢复后不补播历史', () => {
  const initial = plan(undefined, [], 0, false)
  const flying = plan(initial, [{ id: 'a' }], 10, false)
  const hidden = plan(flying, [{ id: 'a' }, { id: 'b' }], 20, true)
  assert.equal(hidden.flights.size, 0)
  assert.deepEqual([...hidden.seen], ['a', 'b'])
  const resumed = plan(hidden, [{ id: 'a' }, { id: 'b' }], 30, false)
  assert.equal(resumed.flights.size, 0)
  assert.deepEqual([...plan(resumed, [{ id: 'a' }, { id: 'b' }, { id: 'c' }], 40, false).flights.keys()], ['c'])
})
