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
const ui = path => JSON.stringify(fileURLToPath(new URL(path, import.meta.url)))
const built = await build({
  stdin: { contents: `export { SessionRowRunBadge } from ${ui('../ui/SessionRowRunBadge.tsx')};\nexport { runningMemberCount } from ${ui('../ui/session-row-status.ts')};`, resolveDir: process.cwd() },
  bundle: true, write: false, outfile: '/virtual/session-row.js', platform: 'neutral', format: 'cjs',
  external: ['react', 'react-dom', 'react/jsx-runtime', '@deepseek-ai/*'], loader: { '.module.css': 'local-css' },
})
const module = { exports: {} }
new Function('module', 'exports', 'require', built.outputFiles.find(file => file.path.endsWith('.js')).text)(module, module.exports, require)
const { SessionRowRunBadge, runningMemberCount } = module.exports

const snapshot = (catalog = [], running = {}) => ({
  byId: Object.fromEntries(Object.entries(running).map(([id, value]) => [id, { running: value }])),
  projectionsBySession: { root: { values: { subagentCatalog: catalog } } },
})

test('团队运行计数只认官方 running 标记，排除外部成员，失败/完成不显示', () => {
  const catalog = [{ id: 'dev', mode: 'continuable' }, { id: 'qa', mode: 'continuable' }, { id: 'ext', mode: 'external' }, { id: 'bad' }]
  assert.equal(runningMemberCount(undefined, 'root'), 0)
  assert.equal(runningMemberCount(snapshot(catalog, { dev: false, qa: false, bad: false }), 'root'), 0, '完成/失败/空闲都不算')
  assert.equal(runningMemberCount(snapshot(catalog, { dev: true, qa: false }), 'root'), 1)
  assert.equal(runningMemberCount(snapshot(catalog, { dev: true, qa: true, ext: true }), 'root'), 2, 'external 不计入')
  assert.equal(runningMemberCount(snapshot(catalog, { dev: true }), 'other'), 0, '只统计该根会话的团队')
})

test('会话行 loading 只在有成员执行时出现，全员空闲立即移除且不抢焦点', async () => {
  const dom = new JSDOM('<div id="host"></div>', { pretendToBeVisual: true })
  const { window } = dom
  const saved = { window: globalThis.window, document: globalThis.document, Element: globalThis.Element, HTMLElement: globalThis.HTMLElement, Node: globalThis.Node }
  globalThis.window = window
  globalThis.document = window.document
  globalThis.Element = window.Element
  globalThis.HTMLElement = window.HTMLElement
  globalThis.Node = window.Node
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  try {
    let current = snapshot([{ id: 'dev', mode: 'continuable' }], { dev: false })
    const listeners = new Set()
    const ctx = { sessions: { subagentAddress: () => undefined, list: { getSnapshot: () => current, subscribe: callback => { listeners.add(callback); return () => listeners.delete(callback) } } } }
    const t = (key, params) => `${key}:${params?.count ?? ''}`
    const child = { sessions: { ...ctx.sessions, subagentAddress: id => id === 'dev' ? { parentSessionId: 'root' } : undefined } }
    const root = createRoot(window.document.getElementById('host'))
    await act(async () => root.render(React.createElement(SessionRowRunBadge, { ctx, sessionId: 'root', t })))
    assert.equal(window.document.querySelector('[data-team-run-loading]'), null, '全员空闲不显示')
    current = snapshot([{ id: 'dev', mode: 'continuable' }], { dev: true })
    await act(async () => { for (const listener of listeners) listener() })
    const badge = window.document.querySelector('[data-team-run-loading]')
    assert.ok(badge, '成员执行时出现')
    assert.equal(badge.getAttribute('role'), 'img')
    assert.equal(badge.getAttribute('aria-label'), 'row.teamRunning:1', '可访问名称含真实数量')
    assert.equal(badge.querySelector('span').getAttribute('aria-hidden'), 'true', '装饰圆环不重复朗读')
    assert.equal(badge.tabIndex, -1, '不可聚焦，不抢行内键盘顺序')
    assert.equal(badge.hasAttribute('onclick') || badge.closest('button') !== null, false, '不拦截点击')
    current = snapshot([{ id: 'dev', mode: 'continuable' }], { root: true, dev: true })
    await act(async () => { for (const listener of listeners) listener() })
    assert.equal(window.document.querySelector('[data-team-run-loading]'), null, '根自身运行时由官方 loading 表达，不叠加第二个圆环')
    current = snapshot([{ id: 'dev', mode: 'continuable' }], { dev: false })
    await act(async () => { for (const listener of listeners) listener() })
    assert.equal(window.document.querySelector('[data-team-run-loading]'), null, '全员空闲立即移除')
    current = snapshot([{ id: 'dev', mode: 'continuable' }], { dev: true })
    await act(async () => { for (const listener of listeners) listener() })
    assert.ok(window.document.querySelector('[data-team-run-loading]'))
    // 子成员会话行不重复显示同一个团队的 loading，不能保留上一个根行的计数。
    await act(async () => root.render(React.createElement(SessionRowRunBadge, { ctx: child, sessionId: 'dev', t })))
    current = snapshot([{ id: 'dev', mode: 'continuable' }], { dev: true })
    await act(async () => { for (const listener of listeners) listener() })
    assert.equal(document.querySelector('[data-team-run-loading]'), null, '子会话行不叠加')
    await act(async () => root.unmount())
  } finally {
    globalThis.window = saved.window
    globalThis.document = saved.document
    globalThis.Element = saved.Element
    globalThis.HTMLElement = saved.HTMLElement
    globalThis.Node = saved.Node
    delete globalThis.IS_REACT_ACT_ENVIRONMENT
  }
})

test('实现只走官方 slot：无全局 CSS、无 DOM 探测/改写、不伪造 sessionStatus', async () => {
  const { readFile } = await import('node:fs/promises')
  const source = await readFile(new URL('../ui/SessionRowRunBadge.tsx', import.meta.url), 'utf8')
  const styles = await readFile(new URL('../ui/SessionRowRunBadge.module.css', import.meta.url), 'utf8')
  const entry = await readFile(new URL('../client-entry.tsx', import.meta.url), 'utf8')
  assert.ok(entry.includes("ctx.slots.inject('sidebar.session.row.trailing'"), '注册到官方会话行 trailing 槽')
  assert.equal(source.includes('MutationObserver'), false, '不探测/改写官方列表 DOM')
  assert.equal(source.includes('document.body'), false)
  assert.equal(/useSessionStatus|setSessionStatus|sessionStatus\./.test(source), false, '不改写官方 sessionStatus 语义')
  assert.equal(source.includes('retain('), false, '不绑定/保留 Session')
  assert.equal(styles.includes(':global'), false, '不使用全局 CSS')
  assert.equal(styles.includes('position: fixed'), false, '不脱离官方行布局')
})

test('多层成员的运行也计入根团队，外部目录与循环引用不造成重复或越界', () => {
  const state = snapshot([{ id: 'child', mode: 'continuable' }, { id: 'external', mode: 'external' }], { child: false, grandchild: true, external: true, outside: true })
  state.projectionsBySession.child = { values: { subagentCatalog: [{ id: 'grandchild', mode: 'continuable' }, { id: 'root', mode: 'continuable' }] } }
  state.projectionsBySession.external = { values: { subagentCatalog: [{ id: 'outside', mode: 'continuable' }] } }
  assert.equal(runningMemberCount(state, 'root'), 1)
})
