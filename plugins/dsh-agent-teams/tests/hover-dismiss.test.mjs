import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { JSDOM } from 'jsdom'
import React from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react-dom/test-utils'

const require = createRequire(import.meta.url)
const built = await build({
  stdin: { contents: `export * from ${JSON.stringify(fileURLToPath(new URL('../ui/hover-dismiss.ts', import.meta.url)))};`, resolveDir: process.cwd() },
  bundle: true, write: false, outfile: '/virtual/hover-dismiss.js', platform: 'neutral', format: 'cjs',
  external: ['react', 'react-dom', '@deepseek-ai/*'], loader: { '.module.css': 'local-css' },
})
const module = { exports: {} }
new Function('module', 'exports', 'require', built.outputFiles.find(file => file.path.endsWith('.js')).text)(module, module.exports, require)
const { createHoverDismisser } = module.exports

const setup = () => {
  const dom = new JSDOM('<div id="root"><button id="a"><span id="inner">a</span></button><button id="b">b</button></div>')
  const { window } = dom
  const root = window.document.getElementById('root')
  const fired = []
  for (const id of ['a', 'b']) {
    window.document.getElementById(id).addEventListener('pointerout', event => fired.push({ id, related: event.relatedTarget?.tagName }))
  }
  const hover = id => window.document.getElementById(id).dispatchEvent(new window.MouseEvent('pointerover', { bubbles: true }))
  return { window, root, hover, fired }
}

test('close 只对最后悬停的锚点补发一次 pointerout，隐藏后仍能收到', () => {
  const { root, hover, fired } = setup()
  const handle = createHoverDismisser(root)
  hover('inner')
  handle.close()
  assert.deepEqual(fired, [{ id: 'a', related: 'HTML' }], '悬停子元素时也关闭锚点提示')
  handle.close()
  assert.equal(fired.length, 1, '重复 close 不再派发')
  handle.dispose()
})

test('快速从 A 移到 B 时自动关闭 A，同一时刻只留一个提示', () => {
  const { root, hover, fired } = setup()
  const handle = createHoverDismisser(root)
  hover('a')
  hover('b')
  assert.deepEqual(fired, [{ id: 'a', related: 'HTML' }], '移动即关闭上一个')
  handle.close()
  assert.deepEqual(fired.at(-1), { id: 'b', related: 'HTML' })
  handle.dispose()
})

test('同一任务行内部移动不补发离开事件，离开到另一行仍关闭旧提示', () => {
  const { window, root, hover, fired } = setup()
  const trailing = window.document.createElement('span')
  trailing.id = 'trailing'
  window.document.getElementById('a').append(trailing)
  const handle = createHoverDismisser(root)
  try {
    hover('inner')
    hover('trailing')
    trailing.dispatchEvent(new window.MouseEvent('pointermove', { bubbles: true }))
    hover('a')
    assert.equal(fired.length, 0, '标题、状态、进度及行内留白共用同一锚点，不能取消悬停计时')
    hover('b')
    assert.deepEqual(fired, [{ id: 'a', related: 'HTML' }])
  } finally { handle.dispose(); window.close() }
})

test('滚动、Esc、pointerdown 与卸载都会清理', () => {
  const { window, root, hover, fired } = setup()
  const handle = createHoverDismisser(root)
  hover('a')
  window.document.getElementById('root').dispatchEvent(new window.Event('scroll'))
  assert.equal(fired.length, 1, '滚动关闭')
  hover('a')
  window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }))
  assert.equal(fired.length, 2, 'Esc 关闭')
  hover('a')
  window.document.getElementById('a').dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true }))
  assert.equal(fired.length, 3, '按下关闭')
  hover('a')
  handle.dispose()
  assert.equal(fired.length, 4, '卸载前关闭当前提示')
  window.document.getElementById('root').dispatchEvent(new window.MouseEvent('pointerover', { bubbles: true }))
  assert.equal(fired.length, 4, 'dispose 后不再跟踪')
})


test('补发的 pointerout 能触发 React 的 onPointerLeave（官方 Tooltip 依赖这条路径）', async () => {
  const dom = new JSDOM('<div id="host"></div>', { pretendToBeVisual: true })
  const { window } = dom
  const saved = { window: globalThis.window, document: globalThis.document, Element: globalThis.Element }
  globalThis.window = window
  globalThis.document = window.document
  globalThis.Element = window.Element
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  try {
    let leaves = 0
    const host = window.document.getElementById('host')
    const root = createRoot(host)
    await act(async () => {
      root.render(React.createElement('button', { id: 'anchor', onPointerLeave: () => { leaves += 1 } }, 'x'))
    })
    const anchor = window.document.getElementById('anchor')
    const handle = createHoverDismisser(host)
    anchor.dispatchEvent(new window.MouseEvent('pointerover', { bubbles: true }))
    await act(async () => handle.close())
    assert.equal(leaves, 1, 'React onPointerLeave 收到补发事件')
    handle.dispose()
    await act(async () => root.unmount())
  } finally {
    globalThis.window = saved.window
    globalThis.document = saved.document
    globalThis.Element = saved.Element
    delete globalThis.IS_REACT_ACT_ENVIRONMENT
  }
})


test('通过 aria-controls 识别本工作台 portal；菜单移回原控件后关闭不遗留 hover，其他菜单不受影响', async () => {
  const {window,root,fired}=setup()
  const trigger=window.document.getElementById('b')
  trigger.setAttribute('aria-controls','owned-menu')
  const portal=window.document.createElement('div');portal.id='owned-menu'
  window.document.body.append(portal)
  const original=window.document.getElementById('a');portal.append(original)
  const other=window.document.createElement('button');other.id='foreign';window.document.body.append(other)
  let foreignLeaves=0;other.addEventListener('pointerout',()=>foreignLeaves++)
  const handle=createHoverDismisser(root)
  original.dispatchEvent(new window.MouseEvent('pointerover',{bubbles:true}))
  root.append(original);portal.remove()
  await Promise.resolve()
  assert.equal(fired.length,1,'原控件移回后仍收到真实 pointerout 清理')
  other.dispatchEvent(new window.MouseEvent('pointerover',{bubbles:true}))
  handle.close()
  assert.equal(foreignLeaves,0,'不接管其他菜单提示')
  handle.dispose();window.close()
})
