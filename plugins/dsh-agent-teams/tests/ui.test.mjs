import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { JSDOM } from 'jsdom'
import { createElement as h, act, Fragment, createContext, useContext, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { Simulate } from 'react-dom/test-utils'
import { readFile } from 'node:fs/promises'
import { SlotCore } from '@deepseek-ai/dsh-client-ui-slots'

const require = createRequire(import.meta.url)
const result = await build({
  entryPoints: [fileURLToPath(new URL('../client-entry.tsx', import.meta.url))],
  bundle: true, write: false, outfile: '/virtual/client.js', platform: 'browser', format: 'cjs', jsx: 'automatic',
  external: ['react', 'react-dom', 'react/jsx-runtime', '@deepseek-ai/*'], loader: { '.module.css': 'local-css' },
})
// 宿主图标、Tooltip、Markdown 由测试适配器提供；面板使用真实组件。
const primitives = new Proxy({
  Button: ({ children, icon, variant, size, ...props }) => h('button', { type: 'button', ...props }, icon, children),
  Input: ({ icon, ...props }) => h('input', props),
  Checkbox: ({ checked, onChange, label, ...props }) => h('label', {}, h('input', { ...props, type: 'checkbox', checked, onChange: event => onChange(event.target.checked) }), label),
  Menu: ({ open, anchor, items, onSelect }) => h(Fragment, {}, anchor, open && h('div', { role: 'menu' }, items.map(item => h('button', { key: item.id, onClick: () => onSelect(item.id) }, item.icon, item.label)))),
  Modal: ({ open, title, children, footer, onClose, closeLabel }) => open ? h('dialog', { open: true, 'aria-label': title }, h('button', { 'aria-label': closeLabel, onClick: onClose }, closeLabel), children, footer) : null,
  Tooltip: ({ children }) => children, MarkdownText: ({ text }) => h('div', { 'data-markdown': true }, text),
  extractMarkdownPlainText: text => text.replaceAll('**', ''),
}, { get: (object, key) => object[key] ?? (() => h('svg', { 'aria-hidden': true })) })
const module = { exports: {} }
new Function('require', 'module', 'exports', result.outputFiles.find(file => file.path.endsWith('.js')).text)(
  id => id === '@deepseek-ai/dsh-client-ui-primitives' ? primitives : require(id), module, module.exports)
const plugin = module.exports
const officialBundle = enabled => ({ name: '@deepseek-ai/dsh-agent-team-profile', enabled,
  rows: [{ moduleName: '@deepseek-ai/dsh-agent-team', entryId: 'include:agent-team' }] })
const officialPlugins = () => ({ ok: true, value: [{ moduleName: '@deepseek-ai/dsh-agent-team', entryId: 'include:agent-team', enabled: true, fiberPhase: 'active' }] })
const sample = {
  members: [{ id: 'root', name: 'lead', role: 'lead', status: 'running', diagnostics: [] }],
  tasks: [{ id: 'task-1', subject: '核对字段', description: '使用真实接口', revision: 2, status: 'in_progress', ownerName: 'lead', blockedBy: [], writeScopes: [], writeScopeWarnings: [], ready: true }],
  messages: [{ id: 'm1', sentAt: 1791760000000, senderName: 'lead', targetName: 'lead', status: 'delivered', content: [{ type: 'text', text: '**字段契约**' }] }],
}
const goalTask = (id, subject, status, extra = {}) => ({ id, subject, status, firstSeenAt: 1791760001000, updatedAt: 1791760002000, blockedBy: [], blocked: false, confidence: 'tool', ...extra })
const goalOf = (id, text, tasks, extra = {}) => ({ id, seq: 12, sentAt: 1791760000000, turn: 1, text, textLength: text.length, truncated: false, attachments: 0, tasks, ...extra })
const goalsOf = (instructions, extra = {}) => ({ instructions, unattributed: [], readability: 'full', omittedInstructions: 0, counts: { instructions: instructions.length, completed: instructions.filter(goal => goal.completion?.status === 'completed').length }, ...extra })
/** 默认夹具：一条真实用户指令 + 它拆出的任务，供任务抽屉首屏使用。 */
const sampleGoals = goalsOf([goalOf('m1', '核对字段并用真实接口验证', [goalTask('task-1', '核对字段', 'in_progress')])])
sample.goals = sampleGoals

async function setup(t, fetcher, manager = {}) {
  const dom = new JSDOM('<html><head></head><body><div id="frame" style="grid-template-columns: 280px minmax(400px, 1fr) minmax(0px, 600px)"><div id="sidebar"></div><div id="center"></div><div data-rightbar-col><div data-sidebar-right-panel="push"><div data-dockkit-host="dock"><div id="fixture"></div></div></div></div></div></body></html>', { url: 'https://fixture.test' })
  const saved = new Map()
  for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, navigator: dom.window.navigator,
    HTMLElement: dom.window.HTMLElement, SVGElement: dom.window.SVGElement, getComputedStyle: dom.window.getComputedStyle, MutationObserver: dom.window.MutationObserver,
    IS_REACT_ACT_ENVIRONMENT: true, fetch: fetcher,
    requestAnimationFrame: callback => dom.window.setTimeout(() => callback(performance.now()), 16),
    cancelAnimationFrame: id => dom.window.clearTimeout(id),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} } })) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  }
  dom.window.requestAnimationFrame = callback => dom.window.setTimeout(() => callback(performance.now()), 16)
  dom.window.cancelAnimationFrame = id => dom.window.clearTimeout(id)
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  dom.window.HTMLDialogElement.prototype.close = function () { this.open = false }
  Object.defineProperty(dom.window.HTMLElement.prototype, 'offsetWidth', { get: () => 800 })
  Object.defineProperty(dom.window.HTMLElement.prototype, 'offsetHeight', { get: () => 600 })
  const core = new SlotCore()
  const Root = () => null
  core.register({ name: 'root', children: {
    'conversation.session.header.actions': { kind: 'list', scope: 'session' },
    'sidebar.right.pane.tab': { kind: 'keyed', scope: 'session' },
    'main.conversation': { kind: 'single', scope: 'session-maybe' },
    'shell.overlay': { kind: 'list', scope: 'root' },
    'sidebar.session.row.trailing': { kind: 'list', scope: 'root' },
  } }, Root)
  const Official = () => null
  core.register({ name: 'conversation.session.header.actions', id: 'subagent' }, Official)
  core.register({ name: 'main.conversation' }, Official)
  const disposers = []
  let source
  const eventListeners = new Set()
  let eventWindow = { entries: [], change: { kind: 'replace', entries: [] } }
  const eventSource = { getSnapshot: () => eventWindow, subscribe(listener) { eventListeners.add(listener); return () => eventListeners.delete(listener) } }
  let openedTabs = 0
  const localeBuild = await build({ entryPoints: [fileURLToPath(new URL('../ui/locales.ts', import.meta.url))], bundle: true, write: false, format: 'cjs' })
  const dictionary = { exports: {} }
  new Function('module', 'exports', localeBuild.outputFiles[0].text)(dictionary, dictionary.exports)
  const translate = (key, params) => Object.entries(params ?? {}).reduce((text, [name, value]) => text.replaceAll('{' + name + '}', value), dictionary.exports.zh[key])
  const retained = []
  const selectedBinding = { key: 'root' }
  let sessionStatuses = new Map()
  const statusListeners = new Set()
  const sessionStatus = { getSnapshot: () => sessionStatuses, subscribe(listener) { statusListeners.add(listener); return () => statusListeners.delete(listener) } }
  const drafts = new Map()
  const ctx = {
    uiSession: { adapter: { current: { getSnapshot: () => selectedBinding, subscribe: () => () => {} } } },
    inject() {},
    effect(factory) { const dispose = factory(); disposers.push(dispose); return dispose },
    slots: { inject(_name, factory) { disposers.push(factory()) }, register: (options, component) => core.register(options, component) },
    locale: { register: () => () => {}, bind: () => translate },
    sidebarRightTabs: { register: () => () => {} }, sidebarRight: { openTab() { openedTabs++ } },
    inputTriggers: { registerSource(value) { source = value; return () => { source = null } } },
    sessions: { retain(target, options) {
      const sessionId = typeof target === 'string' ? target : target.childSessionId
      const reference = { sessionId, target, options, facets: options?.facets, releaseCount: 0, release() { this.releaseCount++ } }
      reference.ready = Promise.resolve(reference)
      retained.push(reference)
      return reference
    }, subagentAddress: () => undefined, binding: () => ({ eventSource, session: { getSnapshot: () => ({ subagent: null }) } }) }, uiWorkspace: {},
    remote: { pluginManager: manager },
  }
  plugin.apply(ctx)
  const entry = core.entriesOfSlot('sidebar.right.pane.tab')[0]
  const root = createRoot(dom.window.document.querySelector('#fixture'))
  const ReferenceContext = createContext(null)
  const SessionProvider = ({ session, children }) => h(ReferenceContext.Provider, { value: session }, children)
  function ScopedConversation({ owner }) {
    const reference = useContext(ReferenceContext)
    const slot = core.entriesOfSlot('gary.team.conversation')[0]
    const id = reference.sessionId
    const inputActions = { captureInsertion: () => ({}), insertText(text) { drafts.set(id, (drafts.get(id) ?? '') + text); return true } }
    return h(slot.component, { ...owner, inputActions, t: translate,
      useSession: selector => selector({ openState: 'open', subagent: id === 'root' ? null : { address: reference.target } }),
      renderFactorySlot(name, input, options) {
        const Views = options?.slots?.views
        return h('div', { 'data-official-conversation': id, 'data-factory': name, 'data-variant': input.variant, 'data-compact-views': !!owner.compact },
          h('div', { 'data-conversation-scroll': '' }, Views && h(Views, { renderSlot: () => h('div', { 'data-test-chat': '' }, '官方正文') }),
            // 官方 TodoDock 注册在 conversation.input.dock，实际落在 composer 栈内；这里保持同一层级。
            h('section', { 'data-testid': 'todo-panel', 'aria-label': '任务' }, h('div', {}, h('span', { 'data-test-todo-progress': '' }, '任务 1 已完成'))),
            h('div', { 'data-composer-seat': '' }, h('textarea', { 'aria-label': '官方会话输入', defaultValue: drafts.get(id) ?? '', onChange: event => drafts.set(id, event.target.value) }))))
      },
    })
  }
  const props = { SessionProvider, renderSlot: (_key, owner) => h(ScopedConversation, { owner }), ...entry.inject(), sessionId: 'root', useSessionStatus: selector => selector(useSyncExternalStore(sessionStatus.subscribe, sessionStatus.getSnapshot)), useTabInfo: () => ({ panel: { id: 'dock' }, tab: { visible: true } }), t: translate, ctx }
  const render = async () => act(async () => root.render(h(entry.component, props)))
  const renderDependency = async (key = 'dependency') => act(async () => {
    const overlay = core.entriesOfSlot('shell.overlay')[0]
    root.render(h(overlay.component, { ...overlay.inject(), t: translate, key }))
  })
  const click = async label => act(async () => {
    const button = (label === '任务进展' || label === '任务通信' ? dom.window.document.querySelector(`[role=tab][data-team-view="tasks"]`) : undefined) ?? [...dom.window.document.querySelectorAll('button')].find(value => !value.closest('[hidden]') && (value.getAttribute('aria-label') === label || value.textContent === label || value.textContent.startsWith(`${label} `)))
    assert.ok(button, label); button.click()
  })
  const renderHeader = async (sessionId = 'root') => act(async () => {
    const header = core.entriesOfSlot('conversation.session.header.actions').find(entry => entry.options.id === 'gary-agent-teams')
    root.render(h(header.component, { ...header.inject(), sessionId, useSession: selector => selector({ openState: 'open' }), t: translate }))
  })
  const message = async (text, sourceKind = 'user') => act(async () => {
    const entry = { type: 'event', event: { type: 'user/message', time: Date.now(), data: { source: { kind: sourceKind }, content: [{ type: 'text', text }] } } }
    eventWindow = { entries: [...eventWindow.entries, entry], change: { kind: 'append', entries: [entry] } }
    for (const listener of eventListeners) listener()
  })
  t.after(async () => {
    await act(async () => root.unmount())
    for (const dispose of disposers.reverse()) await dispose()
    dom.window.close()
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  })
  const setSessionStatus = async statuses => act(async () => { sessionStatuses = statuses; for (const listener of statusListeners) listener() })
  return { dom, core, Official, props, render, renderDependency, renderHeader, message, click, ctx, source: () => source, disposers, openedTabs: () => openedTabs, retained, drafts, setSessionStatus }
}

test('顶部入口跟随真实团队运行，普通主控不误亮，隐藏及切换清理旧状态', async t => {
  let value = { ok: true, value: { ...sample, tasks: [], messages: [] } }
  let delayed
  const fixture = await setup(t, async (url, options) => {
    if (url.endsWith('session=slow')) return new Promise(resolve => { delayed = resolve })
    return { ok: true, json: async () => value }
  }, { listBundles: async () => ({ ok: true, value: [officialBundle(true)] }), listPlugins: officialPlugins })
  Object.defineProperty(fixture.dom.window.document, 'hidden', { configurable: true, value: false })
  const running = () => fixture.dom.window.document.querySelector('button[data-running]')?.dataset.running
  const refresh = async () => {
    await fixture.message('继续')
    await act(async () => new Promise(resolve => setTimeout(resolve, 150)))
  }
  await fixture.renderHeader()
  assert.equal(running(), 'false', '普通会话的合成 lead 不表示团队运行')
  await fixture.message('/agent-teams 开始执行')
  await act(async () => new Promise(resolve => setTimeout(resolve, 150)))
  assert.equal(running(), 'true', '只有主控的明确组队起步也点亮')
  value = { ok: true, value: { ...sample, members: [
    { ...sample.members[0], status: 'inactive' },
    { id: 'dev', name: 'developer', role: 'teammate', subagentMode: 'continuable', parentSessionId: 'root', status: 'running', diagnostics: [] },
  ] } }
  await refresh()
  assert.equal(running(), 'true', '主控等待时，子 Agent 执行仍点亮')
  value = { ok: true, value: { ...value.value, members: value.value.members.map(member => ({ ...member, status: 'inactive' })) } }
  await refresh()
  assert.equal(running(), 'false', '全部等待恢复静态')
  value = { ok: false, error: { code: 'GARY_TEAM_DISABLED', message: '未启用' } }
  await refresh()
  assert.equal(running(), 'false', '能力关闭不保留旧运行态')
  value = { ok: true, value: sample }
  await refresh()
  assert.equal(running(), 'true')
  Object.defineProperty(fixture.dom.window.document, 'hidden', { value: true })
  await act(async () => fixture.dom.window.document.dispatchEvent(new fixture.dom.window.Event('visibilitychange')))
  assert.equal(running(), 'false', '隐藏时暂停并清理状态')
  Object.defineProperty(fixture.dom.window.document, 'hidden', { value: false })
  await act(async () => fixture.dom.window.document.dispatchEvent(new fixture.dom.window.Event('visibilitychange')))
  assert.equal(running(), 'true', '恢复可见重新读取真实状态')
  await fixture.renderHeader('slow')
  assert.equal(running(), 'false')
  value = { ok: true, value: { ...sample, members: [] } }
  await fixture.renderHeader('other')
  await act(async () => delayed({ ok: true, json: async () => ({ ok: true, value: sample }) }))
  assert.equal(running(), 'false', '上一会话迟到的运行状态不覆盖新会话')
})

test('0.2.3-alpha.2 通用子 Agent 目录自动点亮入口并进入办公室，运行停止后仍保留成员', async t => {
  const listeners = new Set()
  const catalog = [{ id: 'auto-child', createdAt: 1, mode: 'continuable', label: '分析 CAS 登录可自动化性' }]
  let snapshot = { byId: { root: { running: false }, 'auto-child': { running: true } }, projectionsBySession: { root: { values: { subagentCatalog: catalog }, state: 'ready' } } }
  const { automaticSubagentView } = await import('../client-actions.mjs')
  // 新合同由 Host 返回完整成员与通信；此处仅验证入口随返回的真实运行态更新。
  const fixture = await setup(t, async () => ({ ok: true, json: async () => ({ ok: true, value: automaticSubagentView('root', catalog, snapshot.byId) }) }))
  Object.defineProperty(fixture.dom.window.document, 'hidden', { configurable: true, value: false })
  fixture.ctx.sessions.list = { getSnapshot: () => snapshot, subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) } }
  fixture.ctx.sessions.refreshProjections = async id => assert.equal(id, 'root')
  await fixture.renderHeader()
  const running = () => document.querySelector('button[data-running]')?.dataset.running
  assert.equal(running(), 'true', '无需组队指令，主控空闲且通用子 Agent 运行时点亮')
  await act(async () => {
    snapshot = { ...snapshot, byId: { ...snapshot.byId, 'auto-child': { running: false } } }
    for (const listener of listeners) listener()
    await new Promise(resolve => setTimeout(resolve, 150))
  })
  assert.equal(running(), 'false', '目录引用不变时也订阅真实运行状态')
  await fixture.render()
  assert.ok(document.querySelector('[data-office-member="auto-child"]'), '执行完成的真实子 Agent 仍在办公室')
  assert.deepEqual(fixture.retained.map(reference => reference.sessionId), ['root'], '默认仅打开根会话，不启动或恢复观测成员')
  assert.equal(fixture.openedTabs(), 0, '不强制展开面板或抢占当前工作')
})

test('入口引导只在首次真实使用时提示；换对话和重新启用不再提示', async t => {
  const fixture = await setup(t, async () => {}, {
    listBundles: async () => ({ ok: true, value: [officialBundle(false)] }),
    listPlugins: officialPlugins,
  })
  await fixture.renderHeader()
  assert.equal(fixture.dom.window.document.querySelector('[aria-label="Agent Teams 工作台入口引导"]'), null)
  await fixture.message('请实现 /agent-teams 指令')
  await fixture.message('/agent-teams', 'team-message')
  await fixture.message('/agent-teams 完成登录页')
  assert.ok(fixture.dom.window.document.querySelector('[aria-label="Agent Teams 工作台入口引导"]'))
  assert.ok(fixture.dom.window.document.body.textContent.includes('点击这里打开'))
  const input = fixture.dom.window.document.createElement('textarea')
  fixture.dom.window.document.body.append(input)
  input.focus()
  await act(async () => fixture.dom.window.document.dispatchEvent(new fixture.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
  assert.equal(fixture.dom.window.document.activeElement, input)
  assert.equal(fixture.dom.window.document.querySelector('[aria-label="Agent Teams 工作台入口引导"]'), null)
  await fixture.message('/agent-teams 再检查')
  assert.equal(fixture.dom.window.document.querySelector('[aria-label="Agent Teams 工作台入口引导"]'), null)
  await fixture.renderHeader('other')
  await fixture.message('/agent-teams 完成另一个任务')
  assert.equal(fixture.dom.window.document.querySelector('[aria-label="Agent Teams 工作台入口引导"]'), null)
  await fixture.click('打开 Agent Teams 工作台')
  assert.equal(fixture.openedTabs(), 1)
  await fixture.message('/agent-teams 完成任务')
  assert.equal(fixture.dom.window.document.querySelector('[aria-label="Agent Teams 工作台入口引导"]'), null)
  const guide = fixture.core.entriesOfSlot('conversation.session.header.actions').find(entry => entry.options.id === 'gary-agent-teams').inject().guide
  await act(async () => {
    guide.setBlocked(true)
    guide.activate('third')
    assert.equal(guide.kind('third'), null)
    guide.setBlocked(false)
  })
  assert.equal(guide.kind('third'), null)
  assert.ok(fixture.dom.window.localStorage.getItem('@gary/dsh-agent-teams:onboarding:v1:intro'))
  assert.equal(fixture.dom.window.localStorage.length, 1)
  await act(async () => {
    for (const dispose of fixture.disposers.splice(0).reverse()) await dispose()
    plugin.apply(fixture.ctx)
  })
  await fixture.renderHeader('fourth')
  await fixture.message('/agent-teams 完成新任务')
  assert.equal(fixture.dom.window.document.querySelector('[aria-label="Agent Teams 工作台入口引导"]'), null)
})

test('团队样式归属独立，其他插件物化及卸载不能误删；自身停用释放', async t => {
  const fixture = await setup(t, async () => {})
  const style = fixture.dom.window.document.querySelector('[data-gary-agent-teams]')
  assert.equal(style.dataset.plugin, '@gary/dsh-agent-teams')
  assert.equal(style.dataset.pluginCss, '@gary/dsh-agent-teams/client.css')
  // 按官方 rc.5 client-modules 的 claimStyles / removeOwnedStyles 规则复现更新。
  const other = fixture.dom.window.document.createElement('style')
  fixture.dom.window.document.head.append(other)
  for (const node of fixture.dom.window.document.querySelectorAll('style:not([data-plugin])')) node.setAttribute('data-plugin', '@gary/dsh-ui-enhancements')
  for (const node of fixture.dom.window.document.querySelectorAll('style[data-plugin]')) {
    if (node.getAttribute('data-plugin') === '@gary/dsh-ui-enhancements') node.remove()
  }
  assert.equal(other.isConnected, false)
  assert.equal(style.isConnected, true)
  for (const dispose of fixture.disposers.splice(0).reverse()) await dispose()
  assert.equal(style.isConnected, false)
})

test('rc.5 加载工作台不修改官方组合包或会话模式，也不弹旧依赖确认', async t => {
  let writes = 0
  const fixture = await setup(t, async () => ({ ok: true, json: async () => ({ ok: true, value: sample }) }), {
    listBundles: async () => { writes++; throw new Error('不应读取旧组合包') },
    setBundleEnabled: async () => { writes++; throw new Error('不应修改旧组合包') },
  })
  await fixture.renderHeader()
  assert.equal(fixture.dom.window.document.querySelector('dialog'), null)
  assert.equal(writes, 0)
})

test('办公室使用实时官方状态，审批／问答优先于旧运行快照和完成任务', async t => {
  let value = { ...sample, messages: [] }
  const fixture = await setup(t, async () => ({ ok: true, json: async () => ({ ok: true, value }) }))
  await fixture.render()
  const document = fixture.dom.window.document
  const node = document.querySelector('[data-office-member="root"]')
  assert.equal(node.dataset.state, 'running')
  const status = (running, kind, completionUnread = false) => fixture.setSessionStatus(new Map([['root', {
    running, completionUnread, pendingInteraction: kind ? { key: 'request:' + kind, kind, sessionId: 'root' } : undefined,
  }]]))
  for (const [kind, label] of [['approval', '等待审批'], ['question', '等待回答'], ['plan-review', '等待方案确认'], ['extension-request', '等待用户']]) {
    await status(true, kind)
    assert.equal(node.dataset.state, 'awaiting')
    assert.ok(node.textContent.includes(label))
    assert.equal(document.querySelector('[data-office-member="root"]'), node)
  }
  await status(true)
  assert.equal(node.dataset.state, 'running')
  await status(false)
  assert.equal(node.dataset.state, 'inactive', '实时停止覆盖 HTTP 旧 running')
  value = { ...value, tasks: value.tasks.map(task => ({ ...task, status: 'completed' })) }
  await status(true, 'approval')
  await fixture.click('刷新 Team')
  assert.equal(node.dataset.state, 'awaiting', '任务完成不能覆盖新审批')
  await status(false, undefined, true)
  assert.equal(node.dataset.state, 'completed')
  assert.ok(node.textContent.includes('本轮已结束'))
  value = { ...value, members: value.members.map(member => ({ ...member, status: 'failed' })) }
  await fixture.click('刷新 Team')
  assert.equal(node.dataset.state, 'failed', '失败不能被旧轮次结束标记覆盖')
})

test('成员嵌入官方会话：唯一编辑席位、关闭保留引用和历史、任务关联不发送', async t => {
  const value = sample
  const fixture = await setup(t, async () => ({ ok: true, json: async () => ({ ok: true, value }) }))
  const document = fixture.dom.window.document
  await fixture.render()
  await act(async () => document.querySelector('[data-office-member="root"]').dispatchEvent(new fixture.dom.window.MouseEvent('click', { bubbles: true })))
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  assert.equal(document.querySelector('[data-official-conversation]')?.dataset.officialConversation, 'root')
  assert.equal(document.querySelector('[data-factory]')?.dataset.factory, 'conversation.content')
  assert.equal(document.querySelector('[data-variant]')?.dataset.variant, 'embedded')
  assert.notEqual(fixture.core.entriesOfSlot('main.conversation')[0].component, fixture.Official)
  assert.equal(document.querySelector('[data-guidance-record]'), null)
  assert.equal(document.querySelector('[data-guidance-badge]'), null)
  assert.equal(document.querySelector('#team-member-guidance'), null)
  await fixture.click('收起对话')
  assert.notEqual(fixture.core.entriesOfSlot('main.conversation')[0].component, fixture.Official, '关闭成员面板仍留在工作台')
  const drafts = () => fixture.retained.filter(reference => reference.facets?.conversation !== true)
  const faces = () => fixture.retained.filter(reference => reference.facets?.conversation === true)
  assert.equal(drafts()[0].releaseCount, 0, '关闭面板保留官方草稿所在的引用')
  assert.equal(faces().length, 1, '展开成员对话持有正文 facet 引用')
  assert.equal(faces()[0].releaseCount, 1, '收起对话释放正文 facet 引用')
  await fixture.click('任务进展')
  await fixture.click('核对字段并用真实接口验证')
  await act(async () => document.querySelector('[data-agent-owner="root"]').click())
  assert.equal(drafts().length, 1, '从步骤负责人直接进入同一成员对话')
  assert.equal(fixture.drafts.get('root'), undefined, '查看执行步骤不自动插入任务或发送消息')
  assert.equal(fixture.ctx.sessions.prompt, undefined)

})

test('嵌入输入法组合阶段稳定编辑区高度，提交候选、失焦和关闭恢复原样式', async t => {
  const fixture = await setup(t, async () => ({ ok: true, json: async () => ({ ok: true, value: sample }) }))
  const document = fixture.dom.window.document
  await fixture.render()
  await act(async () => document.querySelector('[data-office-member="root"]').click())
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  const panel = document.querySelector('[data-gary-team-conversation]')
  const viewport = document.createElement('div')
  viewport.setAttribute('data-input-scroll', '')
  viewport.style.maxHeight = '240px'
  viewport.getBoundingClientRect = () => ({ height: 72 })
  const editor = document.createElement('div')
  editor.setAttribute('data-composer-input', '')
  editor.textContent = '已有文字'
  viewport.append(editor)
  panel.append(viewport)
  const start = () => editor.dispatchEvent(new fixture.dom.window.CompositionEvent('compositionstart', { bubbles: true, cancelable: true }))
  assert.equal(start(), true, '不拦截输入法事件')
  assert.equal(viewport.style.height, '72px')
  assert.equal(viewport.style.maxHeight, '72px')
  assert.equal(viewport.style.getPropertyPriority('height'), 'important')
  editor.textContent = '已有文字和候选'
  editor.dispatchEvent(new fixture.dom.window.CompositionEvent('compositionend', { bubbles: true }))
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  assert.equal(viewport.style.height, '')
  assert.equal(viewport.style.maxHeight, '240px')
  assert.equal(editor.textContent, '已有文字和候选', '不改写正文或候选')
  start()
  editor.dispatchEvent(new fixture.dom.window.FocusEvent('focusout', { bubbles: true }))
  assert.equal(viewport.style.height, '')
  start()
  editor.dispatchEvent(new fixture.dom.window.FocusEvent('focusout', { bubbles: true }))
  await fixture.click('收起对话')
  assert.equal(viewport.style.height, '', '收起时失焦解除组合输入锁定，编辑器保留')
})

test('工作台占内容区：保留导航、随标签恢复，不改官方偏好；浮动保留原语义', async t => {
  const fixture = await setup(t, async () => ({ ok: true, json: async () => ({ ok: true, value: sample }) }))
  const document = fixture.dom.window.document
  const frame = document.querySelector('#frame')
  const originalColumns = frame.style.gridTemplateColumns
  await fixture.render()
  assert.ok(frame.hasAttribute('data-gary-team-workspace'), '打开工作台即占内容区，无需先打开成员')
  assert.equal(frame.style.gridTemplateColumns, originalColumns, '不改写官方持久化列宽')
  assert.equal(frame.style.getPropertyValue('--gary-team-sidebar-width'), '280px')
  assert.notEqual(fixture.core.entriesOfSlot('main.conversation')[0].component, fixture.Official)
  frame.style.gridTemplateColumns = '0px minmax(400px, 1fr) minmax(0px, 600px)'
  await act(async () => {})
  assert.equal(frame.style.getPropertyValue('--gary-team-sidebar-width'), '0px', '跟随官方导航收起')
  fixture.props.useTabInfo = () => ({ panel: { id: 'dock' }, tab: { visible: false } })
  await fixture.render()
  assert.equal(frame.hasAttribute('data-gary-team-workspace'), false)
  assert.equal(document.querySelector('#center').hasAttribute('data-gary-team-center'), false)
  assert.equal(frame.style.getPropertyValue('--gary-team-sidebar-width'), '')
  assert.equal(fixture.core.entriesOfSlot('main.conversation')[0].component, fixture.Official, '切走或隐藏标签恢复官方会话')
  fixture.props.useTabInfo = () => ({ panel: { id: 'dock' }, tab: { visible: true } })
  await fixture.render()
  assert.ok(frame.hasAttribute('data-gary-team-workspace'))
  await fixture.renderHeader()
  assert.equal(frame.hasAttribute('data-gary-team-workspace'), false, '关闭标签／卸载恢复布局')
  assert.equal(fixture.core.entriesOfSlot('main.conversation')[0].component, fixture.Official)
  document.querySelector('[data-dockkit-host]').setAttribute('data-dockkit-host', 'float')
  fixture.props.useTabInfo = () => ({ panel: { id: 'float' }, tab: { visible: true } })
  await fixture.render()
  assert.equal(frame.hasAttribute('data-gary-team-workspace'), false, '浮动不占内容区')
  assert.notEqual(fixture.core.entriesOfSlot('main.conversation')[0].component, fixture.Official, '浮动默认主控对话也取得唯一编辑席位')
})

test('换会话或隐藏后旧请求不得覆盖新面板；隐藏取消等待', async t => {
  let oldResolve
  let oldSignal
  const fixture = await setup(t, (url, options) => {
    if (url.endsWith('=root')) {
      oldSignal = options.signal
      return new Promise(resolve => { oldResolve = () => resolve({ ok: true, json: async () => ({ ok: true, value: sample }) }) })
    }
    return Promise.resolve({ ok: true, json: async () => ({ ok: true, value: { ...sample, tasks: [{ ...sample.tasks[0], subject: '新会话任务' }], goals: goalsOf([]) } }) })
  })
  await fixture.render()
  fixture.props.sessionId = 'new'
  await fixture.render()
  assert.equal(oldSignal.aborted, true)
  await act(async () => oldResolve())
  assert.ok(fixture.dom.window.document.body.textContent.includes('新会话任务'))
  assert.ok(!fixture.dom.window.document.body.textContent.includes('核对字段'))
  fixture.props.useTabInfo = () => ({ panel: { id: 'dock' }, tab: { visible: false } })
  await fixture.render()
})

test('子成员使用 continuable 地址，同团队下拉切换复用引用，换根团队才释放', async t => {
  const child = { id: 'dev', name: 'developer', role: 'teammate', subagentMode: 'continuable', parentSessionId: 'root', status: 'inactive', diagnostics: [] }
  const value = { ...sample, members: [sample.members[0], child] }
  const fixture = await setup(t, async url => ({ ok: true, json: async () => ({ ok: true, value: url.includes('/brief?') ? null : value }) }))
  await fixture.render()
  const document = fixture.dom.window.document
  await act(async () => document.querySelector('[data-office-member="dev"]').dispatchEvent(new fixture.dom.window.MouseEvent('click', { bubbles: true })))
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  assert.equal(document.querySelector('[data-official-conversation]')?.dataset.officialConversation, 'dev')
  const address = { parentSessionId: 'root', childSessionId: 'dev', mode: 'continuable' }
  assert.deepEqual(fixture.retained.find(reference => reference.sessionId === 'dev').target, address)
  assert.notEqual(fixture.core.entriesOfSlot('main.conversation')[0].component, fixture.Official, '工作台占内容区，子成员也不保留中间列')
  await act(async () => Simulate.paste(document.querySelector('[aria-label="官方会话输入"]'), { clipboardData: { files: [{}] } }))
  assert.equal(document.querySelector('[data-gary-team-conversation] [role=status]'), null, '可继续子会话交给官方图片 intake')
  await fixture.click('收起对话')
  const drafts = () => fixture.retained.filter(reference => reference.facets?.conversation !== true)
  const faces = () => fixture.retained.filter(reference => reference.facets?.conversation === true)
  assert.deepEqual(faces().map(reference => [reference.sessionId, reference.releaseCount]), [['dev', 1]], '收起对话只释放正文 facet')
  fixture.ctx.sessions.subagentAddress = id => id === 'dev' ? address : undefined
  fixture.props.sessionId = 'dev'
  await fixture.render()
  assert.deepEqual(drafts().map(reference => reference.sessionId), ['root', 'dev'], '草稿引用不随收起或切根会话释放')
  await act(async () => document.querySelector('[data-office-member="dev"]').dispatchEvent(new fixture.dom.window.MouseEvent('click', { bubbles: true })))
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  assert.equal(drafts().filter(reference => reference.sessionId === 'dev').length, 1, '同一成员不重复 retain 草稿引用')
  assert.equal(faces().filter(reference => reference.releaseCount === 0).length, 1, '重新展开只持有一个在用 facet 引用')
  fixture.props.sessionId = 'other-root'
  await fixture.render()
  assert.equal(drafts()[0].releaseCount, 1)
  assert.equal(faces().filter(reference => reference.releaseCount === 0).length, 0, '切根会话释放全部在用 facet 引用')
})

test('收起工具条入口恒为当前成员状态点，运行中转圈并跟随选中成员', async t => {
  const child = { id: 'dev', name: 'developer', role: 'teammate', subagentMode: 'continuable', parentSessionId: 'root', status: 'idle', diagnostics: [] }
  const value = { ...sample, members: [{ ...sample.members[0], status: 'idle' }, child] }
  const fixture = await setup(t, async url => ({ ok: true, json: async () => ({ ok: true, value: url.includes('/brief?') ? null : value }) }))
  await fixture.render()
  const document = fixture.dom.window.document
  const dock = document.querySelector('[data-conversation-dock]')
  const entry = () => dock.querySelector('[aria-label="展开对话"], [aria-label="收起对话"]')
  const dot = () => entry().matches('[data-dock-entry-state]') ? entry() : entry().querySelector('[data-dock-entry-state]')
  const rows = () => [...document.querySelectorAll('[role="menu"] button')]
  const row = label => rows().find(button => button.textContent === label)
  assert.equal(dock.dataset.dockStatus, 'inactive', '全部空闲时标题不显示运行')
  assert.equal(entry().dataset.dockEntryState, 'inactive', '当前状态与成员身份合为同一个展开入口')
  assert.equal(dock.querySelectorAll('header button').length, 2, '收起态仅对话入口和成员菜单两个按钮')
  assert.equal(entry().querySelectorAll('[data-choice-state]').length, 1, '当前成员只有一个状态席位')
  assert.equal(dot().hasAttribute('data-dock-loading'), false, '空闲不转圈')
  assert.equal(entry().getAttribute('aria-label'), '展开对话')
  await fixture.setSessionStatus(new Map([['root', { running: true, completionUnread: false, pendingInteraction: undefined }]]))
  assert.equal(dot().getAttribute('data-dock-entry-state'), 'running', '状态点跟随当前选中主控')
  assert.equal(dot().hasAttribute('data-dock-loading'), true, '主控运行中时入口转圈')
  assert.equal(entry().getAttribute('aria-label'), '展开对话', '转圈不改变入口动作')
  await fixture.setSessionStatus(new Map([['dev', { running: true, completionUnread: false, pendingInteraction: undefined }]]))
  assert.equal(dot().getAttribute('data-dock-entry-state'), 'inactive', '仍选主控时不显示子成员状态')
  assert.equal(dot().hasAttribute('data-dock-loading'), false)
  await fixture.click('选择成员')
  const menuNameColor = row('developer').querySelector('[style*="--agent-dark"]').style.getPropertyValue('--agent-dark')
  assert.equal(menuNameColor, '#46CF8D', '菜单名称复用开发成员既有身份色')
  assert.equal(row('主控').querySelector('[style*="--agent-dark"]').style.getPropertyValue('--agent-dark'), '#F6C453', '主控保留金黄身份色')
  assert.ok(row('developer').querySelector('[data-choice-loading]'), '运行中成员条目显示加载')
  assert.equal(row('developer').querySelectorAll('[data-choice-state]').length, 1, '每个菜单成员仅保留一个状态席位')
  assert.equal(row('developer').querySelector('[data-agent-symbol]'), null, '菜单保持状态与名称两列，头像不挤占官方图标槽')
  assert.equal(row('主控').querySelector('[data-choice-state]').dataset.choiceState, 'inactive', '空闲成员也有明确状态席位')
  assert.equal(row('主控').querySelector('[data-choice-loading]'), null, '空闲成员条目不加加载')
  assert.equal(row('developer').closest('[hidden], [inert]'), null, '成员条目仍在可见官方菜单内')
  await fixture.click('developer')
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  assert.equal(document.querySelector('[data-official-conversation]').dataset.officialConversation, 'dev', '加载不拦截成员切换')
  assert.equal(dot().getAttribute('data-dock-entry-state'), 'running', '切换后状态点跟随子成员真实状态')
  assert.equal(dot().hasAttribute('data-dock-loading'), true)
  assert.equal(entry().querySelector('[style*="--agent-dark"]').style.getPropertyValue('--agent-dark'), menuNameColor, '切换后入口名称与菜单身份色一致')
  await fixture.click('展开对话')
  assert.equal(dock.hasAttribute('data-minimized'), false, '入口点击仍展开工作台对话')
  assert.equal(entry().querySelector('[data-dock-entry-state]'), null, '展开态按钮回到折叠动作')
  assert.equal(document.querySelector('[aria-label="官方会话输入"]').closest('[hidden]'), null, '展开后唯一编辑器可见')
  await fixture.click('收起对话')
  assert.ok(entry(), '收起后入口仍可点击')
  await fixture.setSessionStatus(new Map([['root', { running: false, completionUnread: false, pendingInteraction: undefined }], ['dev', { running: false, completionUnread: false, pendingInteraction: undefined }]]))
  assert.equal(dot().getAttribute('data-dock-entry-state'), 'inactive', '成员回到空闲后状态点还原')
  assert.equal(dot().hasAttribute('data-dock-loading'), false)
  await fixture.click('展开对话')
  assert.equal(dock.hasAttribute('data-minimized'), false, '空闲后仍能通过入口展开')
  await fixture.click('收起对话')
  assert.equal(dock.hasAttribute('data-minimized'), true, '入口仍能收起')
  await fixture.click('选择成员')
  assert.equal(row('developer').querySelector('[data-choice-loading]'), null, '成员空闲后条目加载还原')
  const primary = dock.querySelector('[data-choice-primary]')
  assert.ok(primary, 'Agent 名称区域提供独立的打开对话入口')
  assert.ok(document.querySelector('[data-choice-menu] svg'), '下拉按钮保留独立且可见的图标')
  await act(async () => primary.click())
  assert.equal(dock.hasAttribute('data-minimized'), false, '点击 Agent 名称区域直接展开对应对话')
  assert.equal(document.querySelector('[data-official-conversation]').dataset.officialConversation, 'dev', '名称区域不会误打开成员菜单')
  assert.equal(document.querySelector('[role="menu"]'), null, '进入对话同时关闭成员菜单')
  await fixture.click('收起对话')
  await act(async () => dock.querySelector('[data-dock-drag]').click())
  assert.equal(dock.hasAttribute('data-minimized'), false, '收起条留白同样打开当前成员对话')
  await fixture.setSessionStatus(new Map([['dev', { running: true, completionUnread: false, pendingInteraction: { kind: 'approval' } }]]))
  assert.equal(dock.querySelector('[data-choice-state]').dataset.choiceState, 'awaiting', '等待审批覆盖旧的运行态')
  assert.equal(dock.querySelector('[data-choice-loading]'), null, '待用户处理时原位还原静态圆点')
})

test('工作台表面与官方任务列表只在本工作台子树生效，不再出现第二种绿或黑底', async t => {
  const source = await readFile(new URL('../ui/WorkbenchShell.module.css', import.meta.url), 'utf8')
  const locales = await readFile(new URL('../ui/locales.ts', import.meta.url), 'utf8')
  // 任务列表作用域：工作台子树内（不再要求恰好挂在 .dock 下），且不得留下全局选择器。
  assert.match(source, /\.workbench \[data-testid='todo-panel'\] \{/u)
  assert.equal(/^\s*\[data-testid='todo-panel'\]/mu.test(source), false, '不得使用全局任务面板选择器')
  assert.match(source, /--dsw-specific-menu: color-mix\(in srgb, var\(--team-surface\) 76%, var\(--team-recess\)\)/u,
    '任务列表底色由工作台灰绿表面派生，不再使用官方深色菜单底色')
  // 会话正文、输入底座与嵌套官方面板共用同一表面 token。
  const surface = source.slice(source.indexOf('.workbench [data-gary-team-conversation]'), source.indexOf('.workbench [data-gary-team-conversation]') + 400)
  assert.match(surface, /--dsw-alias-bg-base: var\(--team-surface\)/u)
  assert.match(surface, /--dsw-alias-bg-layer-1: var\(--team-surface\)/u, '正文不再使用第二档浅绿')
  const seat = source.slice(source.indexOf('.dock [data-composer-seat]'), source.indexOf('.dock [data-composer-seat]') + 300)
  assert.match(seat, /background: var\(--team-surface\)/u, '输入底座与正文同色')
  assert.match(seat, /border-top: 1px solid color-mix\(/u, '只留极弱分隔线')
  // 右上角手柄样式与其文案一并移除。
  assert.equal(source.includes('.dockResize'), false)
  assert.equal(locales.includes('dock.resize'), false)

  const fixture = await setup(t, async url => ({ ok: true, json: async () => ({ ok: true, value: url.includes('/brief?') ? null : { ...sample } }) }))
  await fixture.render()
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  const document = fixture.dom.window.document
  const dock = document.querySelector('[data-conversation-dock]')
  const panel = () => document.querySelector("[data-testid='todo-panel']")
  assert.ok(panel(), '官方任务列表保持原组件渲染')
  assert.equal(panel().closest('[data-conversation-dock]'), dock, '任务列表挂在同一 dock 内，工作台作用域即可命中')
  assert.equal(panel().querySelector('[data-test-todo-progress]').textContent, '任务 1 已完成')
  await fixture.click('展开对话')
  await fixture.click('收起对话')
  assert.equal(panel().closest('[data-conversation-dock]'), dock, '收起态仍属同一工作台子树')
  assert.ok(panel().closest('[hidden]'), '收起只隐藏面板，不卸载官方任务列表')
})

test('展开态四边四角可拖拽缩放，受最小最大尺寸约束且点击不误触', async t => {
  const fixture = await setup(t, async url => ({ ok: true, json: async () => ({ ok: true, value: url.includes('/brief?') ? null : { ...sample } }) }))
  await fixture.render()
  const document = fixture.dom.window.document
  const dock = document.querySelector('[data-conversation-dock]')
  const zone = edge => dock.querySelector(`[data-dock-resize="${edge}"]`)
  // 收起态不参与四边缩放，也不遮挡 28px 工具条。
  assert.equal(zone('n'), null, '收起态不渲染缩放命中区')
  await fixture.click('展开对话')
  assert.deepEqual([...dock.querySelectorAll('[data-dock-resize]')].map(node => node.dataset.dockResize), ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'])
  dock.parentElement.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 700 })
  dock.getBoundingClientRect = () => ({ left: 180, top: 280, width: 640, height: 400 })
  const width = () => dock.style.getPropertyValue('--dock-width')
  const height = () => dock.style.getPropertyValue('--dock-height')
  let pointerId = 10
  const gesture = async (edge, deltaX, deltaY, inspect) => act(async () => {
    const target = zone(edge)
    target.setPointerCapture = () => {}
    const pointer = { pointerId: pointerId++, isPrimary: true, button: 0, clientX: 500, clientY: 400 }
    Simulate.pointerDown(target, pointer)
    Simulate.pointerMove(target, { ...pointer, clientX: pointer.clientX + deltaX, clientY: pointer.clientY + deltaY })
    inspect?.(target)
    Simulate.pointerUp(target, pointer)
  })
  // 只按下不拖动不改变尺寸，也不残留拖动状态。
  await gesture('e', 0, 0)
  assert.equal(width(), '')
  assert.equal(dock.hasAttribute('data-dock-dragging'), false)
  // 四条边分别只改对应方向。
  await gesture('e', 30, 0, () => assert.equal(dock.dataset.dockDragging, 'resize'))
  assert.equal(width(), '670px'); assert.equal(height(), '400px', '只改宽时高度保持当前值')
  await gesture('s', 0, 20)
  assert.equal(width(), '640px', '只改高时宽度保持当前值'); assert.equal(height(), '408px', '下边界受工作台框架限制')
  await gesture('w', -30, 0)
  assert.equal(width(), '670px'); assert.ok(dock.style.getPropertyValue('--dock-x'), '向左扩展同时移动位置')
  await gesture('n', 0, -20)
  assert.equal(height(), '420px'); assert.ok(dock.style.getPropertyValue('--dock-y'), '向上扩展同时移动位置')
  // 四个角同时改宽高。
  await gesture('ne', 30, -30)
  assert.equal(width(), '670px'); assert.equal(height(), '430px')
  await gesture('sw', -30, 20)
  assert.equal(width(), '670px'); assert.equal(height(), '408px')
  await gesture('nw', -10, -10)
  assert.equal(width(), '650px'); assert.equal(height(), '410px')
  await gesture('se', 10, 10)
  assert.equal(width(), '650px'); assert.equal(height(), '408px')
  // 最大不超过工作台边框，最小不小于 320×300。
  await gesture('e', 900, 0)
  assert.equal(width(), '808px')
  await gesture('s', 0, 900)
  assert.equal(height(), '408px')
  await gesture('e', -900, 0)
  assert.equal(width(), '320px')
  await gesture('n', 0, 900)
  assert.equal(height(), '300px')
  // 拖动结束后不残留拖动态；折叠按钮仍可用。
  assert.equal(dock.hasAttribute('data-dock-dragging'), false)
  await fixture.click('收起对话')
  assert.equal(dock.hasAttribute('data-minimized'), true, '缩放后仍能收起')
  await fixture.click('展开对话')
  assert.equal(dock.hasAttribute('data-minimized'), false, '仍能从同一入口展开')
})

test('解读失败后按限频自动重试并中性降级，不暴露内部错误码', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const attempts = []
  let failing = true
  const value = { ...sample }
  const reading = { headline: '页面实现与复核', now: '成员报告页面实现完成。', done: null, blocker: null, next: null, evidence: ['task:task-1'], tasks: [{ id: 'task-1', title: '实现业务页面', now: '等待复核。', done: null, blocker: null, next: null, evidence: ['task:task-1'] }], messages: [{ id: 'm1', dialogue: '请核对来源后再告诉我。', kind: 'request', evidence: ['message:m1'] }], generatedAt: Date.now(), sourceKey: 'fixture', model: 'current', stale: false, sourceTasks: [{ id: 'task-1', revision: 2 }], sourceMessages: ['m1'], omittedTasks: 0, omittedMessages: 0 }
  const fixture = await setup(t, async url => {
    if (!url.includes('/brief?')) return { ok: true, json: async () => ({ ok: true, value }) }
    attempts.push(Date.now())
    // 旧版客户端会把无码错误显示成 GARY_TEAM_BRIDGE；UI 不得再暴露这个内部码。
    if (failing) return { ok: true, json: async () => ({ ok: false, error: { code: 'GARY_TEAM_BRIDGE', message: '摘要缺少本条原始来源' } }) }
    return { ok: true, json: async () => ({ ok: true, value: reading }) }
  })
  await fixture.render()
  const document = fixture.dom.window.document
  const flush = () => act(async () => { await new Promise(resolve => setImmediate(resolve)) })
  const tick = async ms => { await act(async () => { t.mock.timers.tick(ms) }); await flush(); await flush() }
  await tick(300)
  assert.equal(attempts.length, 1, '首次整理失败')
  await act(async () => document.querySelector('[data-office-object="tasks"]').click())
  const header = () => document.querySelector('[data-field-drawer="tasks"] header')
  assert.ok(header().textContent.includes('按原始记录展示'), '失败仍能阅读原始任务，详细原因收进提示')
  assert.equal(header().textContent.includes('GARY_TEAM'), false, '不暴露内部错误码')
  assert.equal(header().querySelector('[aria-label="更新解读"]'), null, '没有手动刷新入口')
  await tick(91000)
  assert.equal(attempts.length, 2, '失败后按服务端 90 秒间隔自动重试')
  failing = false
  await tick(91000)
  assert.equal(attempts.length, 3, '再次失败仍自动重试，无需用户点击')
  assert.equal(document.querySelector('[data-office-progress] strong').textContent, reading.now, '成功后自动展示解读')
  assert.equal(header().textContent.includes('稍后自动重试'), false, '成功后清空失败态')
  await tick(500)
  assert.equal(attempts.length, 3, '成功后不立即重复请求')
  await tick(91000)
  assert.equal(attempts.length, 4, '成功状态按服务端限频窗口复查，一个窗口最多一次')
  assert.equal(document.querySelector('[data-office-progress] strong').textContent, reading.now, '复查命中缓存时保留原解读')
})

test('无 WebGL 时计时按团队忙碌区间：任一 agent 在跑不停，全员空闲显示上一轮总用时', async t => {
  const value = { ...sample, teamBusySince: Date.now() - 60_000, busyNow: true, executionStartedAt: Date.now() - 60_000 }
  const fixture = await setup(t, async () => ({ ok: true, json: async () => ({ ok: true, value }) }))
  Object.defineProperty(fixture.dom.window.document, 'hidden', { value: false })
  await fixture.render()
  const timer = fixture.dom.window.document.querySelector('[data-office-run-time]')
  const readout = () => timer.querySelector('strong').textContent
  assert.match(readout(), /^00:01:0\d$/u, '忙碌中按区间起点连续计时')
  await fixture.setSessionStatus(new Map([['root', { running: true, pendingInteraction: { kind: 'approval' } }]]))
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  assert.ok(timer.textContent.includes('等待你处理'), '等待审批时显示等待你处理')
  assert.doesNotMatch(readout(), /\d/u, '等待审批不伪造计时数字')
  // 全员空闲：显示上一段团队忙碌区间总用时，并保留「团队待命」。
  value.busyNow = false
  value.teamBusySince = undefined
  value.lastBusyDurationMs = 125_000
  await fixture.setSessionStatus(new Map([['root', { running: false }]]))
  await fixture.click('刷新 Team')
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  assert.equal(readout(), '00:02:05', '空闲时显示上一轮总用时')
  assert.ok(timer.textContent.includes('团队待命'), '同时保留团队待命')
  // 空闲但没有可信上一轮时长：占位 + 团队待命，不伪造 00:00:00。
  value.lastBusyDurationMs = undefined
  await fixture.click('刷新 Team')
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  assert.doesNotMatch(readout(), /\d/u, '无上一轮时长时占位')
  assert.ok(timer.textContent.includes('团队待命'), '仍如实显示团队待命')
  // 有人在跑但完全没有可信起点：占位而不是「团队待命」。
  value.busyNow = true
  value.lastBusyDurationMs = undefined
  value.executionStartedAt = undefined
  await fixture.click('刷新 Team')
  await fixture.setSessionStatus(new Map([['root', { running: true }]]))
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  assert.doesNotMatch(readout(), /\d/u, '无起点时占位')
  assert.equal(timer.textContent.includes('团队待命'), false, '有人在跑不能显示团队待命')
})


test('新成员可见时入场，隐藏立即结束；恢复及普通刷新不重播且官方输入保持同一席位', async t => {
  let value = { ...sample, messages: [] }
  const fixture = await setup(t, async () => ({ ok: true, json: async () => ({ ok: true, value }) }))
  // jsdom 默认为后台文档；此用例显式模拟可见标签，验证真正的入场分支。
  Object.defineProperty(fixture.dom.window.document, 'hidden', { configurable: true, value: false })
  await fixture.render()
  const document = fixture.dom.window.document
  const input = document.querySelector('[aria-label="官方会话输入"]')
  assert.equal(document.querySelectorAll('[data-office-arriving]').length, 0)
  const child = { id: 'dev', name: 'developer', role: 'teammate', subagentMode: 'continuable', parentSessionId: 'root', status: 'running', diagnostics: [] }
  value = { ...value, members: [...value.members, child] }
  await fixture.click('刷新 Team')
  assert.equal(document.querySelector('[data-office-member="dev"]').dataset.officeArriving, 'true')
  assert.equal(document.querySelector('[aria-label="官方会话输入"]'), input, '入场期间主控输入不能被替换')
  await fixture.click('刷新 Team')
  assert.equal(document.querySelector('[data-office-member="dev"]').dataset.officeArriving, 'true')
  fixture.props.useTabInfo = () => ({ panel: { id: 'dock' }, tab: { visible: false } })
  await fixture.render()
  assert.equal(document.querySelectorAll('[data-office-arriving]').length, 0)
  fixture.props.useTabInfo = () => ({ panel: { id: 'dock' }, tab: { visible: true } })
  await fixture.render()
  assert.equal(document.querySelectorAll('[data-office-arriving]').length, 0)
  assert.equal(document.querySelector('[aria-label="官方会话输入"]'), input)
})


test('北侧缩放命中区避开折叠按钮，八向命中区仍完整', async t => {
  const source = await readFile(new URL('../ui/WorkbenchShell.module.css', import.meta.url), 'utf8')
  // 命中带在浮窗几何边界外；此处只检查结构，不能替代真实浏览器的元素命中验收。
  assert.match(source, /\.dockToolbar \{[^}]*padding: 2px 14px 2px 8px;/u)
  assert.match(source, /\.dockEdge\[data-dock-resize='n'\] \{ top: -4px;/u)
  const fixture = await setup(t, async url => ({ ok: true, json: async () => ({ ok: true, value: url.includes('/brief?') ? null : sample }) }))
  await fixture.render()
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  const document = fixture.dom.window.document
  const dock = document.querySelector('[data-conversation-dock]')
  await fixture.click('展开对话')
  assert.deepEqual([...dock.querySelectorAll('[data-dock-resize]')].map(node => node.dataset.dockResize), ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'])
  assert.ok(dock.querySelector('[aria-label="收起对话"]'), '折叠按钮仍在顶部右侧')
})

test('成员对话按展开态持有 conversation facet 引用，收起或切换成员只释放该引用', async t => {
  const child = { id: 'dev', name: 'developer', role: 'teammate', subagentMode: 'continuable', parentSessionId: 'root', status: 'running', diagnostics: [] }
  const value = { ...sample, members: [sample.members[0], child] }
  const fixture = await setup(t, async url => ({ ok: true, json: async () => ({ ok: true, value: url.includes('/brief?') ? null : value }) }))
  await fixture.render()
  const document = fixture.dom.window.document
  const drafts = () => fixture.retained.filter(reference => reference.facets?.conversation !== true)
  const faces = () => fixture.retained.filter(reference => reference.facets?.conversation === true)
  const liveFaces = () => faces().filter(reference => reference.releaseCount === 0)
  assert.deepEqual(liveFaces(), [], '默认不持有任何正文 facet 引用')
  await act(async () => document.querySelector('[data-office-member="dev"]').click())
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  const devFace = liveFaces()
  assert.equal(devFace.length, 1, '展开子成员对话持有一个正文 facet 引用')
  assert.equal(devFace[0].sessionId, 'dev')
  assert.equal(devFace[0].options.source, 'garyAgentTeams')
  assert.deepEqual(devFace[0].facets, { conversation: true }, 'facet 引用声明 conversation')
  assert.deepEqual(devFace[0].target, { parentSessionId: 'root', childSessionId: 'dev', mode: 'continuable' })
  assert.equal(drafts().filter(reference => reference.sessionId === 'dev').length, 1, '草稿引用与正文 facet 引用各自独立')
  await fixture.click('收起对话')
  assert.equal(devFace[0].releaseCount, 1, '收起对话释放正文 facet 引用')
  assert.equal(drafts().find(reference => reference.sessionId === 'dev').releaseCount, 0, '收起对话不释放草稿引用')
  await act(async () => document.querySelector('[data-office-member="dev"]').click())
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  assert.equal(liveFaces().length, 1, '重新展开重新持有一个在用 facet 引用')
  assert.equal(drafts().filter(reference => reference.sessionId === 'dev').length, 1, '重新展开不重复 retain 草稿引用')
  await fixture.click('选择成员')
  await fixture.click('主控')
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  assert.deepEqual(liveFaces().map(reference => reference.sessionId), ['root'], '切换到主控后 dev 的 facet 引用已释放')
  assert.equal(drafts().find(reference => reference.sessionId === 'dev').releaseCount, 0, '切换成员不释放草稿引用')
})

test('成员对话标题优先用真实任务卡，没有任务卡时标注创建时说明', async t => {
  const child = { ...{ id: 'dev', name: 'developer', role: 'teammate', subagentMode: 'continuable', parentSessionId: 'root', status: 'running', diagnostics: [] }, description: '实现面板加载态' }
  const owned = goalTask('done-task', '审查页面交互', 'completed', { ownerId: 'dev', ownerName: 'developer', updatedAt: 1791760009000 })
  const value = { ...sample, members: [sample.members[0], child],
    tasks: [{ ...sample.tasks[0], id: 'done-task', subject: '审查页面交互', status: 'completed', ownerId: 'dev', ownerName: 'developer' }],
    goals: goalsOf([goalOf('g1', '把页面做完', [owned])]) }
  const fixture = await setup(t, async url => ({ ok: true, json: async () => ({ ok: true, value: url.includes('/brief?') ? null : value }) }))
  await fixture.render()
  const document = fixture.dom.window.document
  await act(async () => document.querySelector('[data-office-member="dev"]').click())
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  const dock = () => document.querySelector('[data-conversation-dock]')
  assert.equal(dock().querySelector('[data-dock-task]').textContent, '最近任务：审查页面交互', '标题下展示真实任务卡')
  assert.equal(dock().querySelector('[data-dock-created]'), null, '有任务卡时不再显示创建说明')
  assert.equal(dock().textContent.includes('实现面板加载态'), false, '不用创建 label 冒充当前任务')
})

test('成员没有任务卡时对话标题如实标注创建时说明', async t => {
  const child = { id: 'dev', name: 'developer', role: 'teammate', subagentMode: 'continuable', parentSessionId: 'root', status: 'idle', diagnostics: [], description: '实现面板加载态' }
  const bare = { ...sample, members: [{ ...sample.members[0], status: 'idle' }, child], tasks: [], goals: goalsOf([]) }
  const fixture = await setup(t, async url => ({ ok: true, json: async () => ({ ok: true, value: url.includes('/brief?') ? null : bare }) }))
  await fixture.render()
  const document = fixture.dom.window.document
  await act(async () => document.querySelector('[data-office-member="dev"]').click())
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  assert.equal(document.querySelector('[data-conversation-dock] [data-dock-created]').textContent, '创建时说明：实现面板加载态', '没有任务卡时如实标注创建时说明')
})


// 0.1.157：旧任务 CRUD／独立通信／逐条长输入的 UI 合同已由用户撤回，以下覆盖统一阅读流。
test('统一任务入口：只有办公室和任务，场景通信打开同一阅读窗且移除管理按钮', async t => {
  const writes = []
  const fixture = await setup(t, async (url, options = {}) => {
    if (options.method === 'POST' && !url.includes('/brief?')) writes.push(url)
    return { ok: true, json: async () => ({ ok: true, value: url.includes('/brief?') ? null : sample }) }
  })
  await fixture.render()
  const document = fixture.dom.window.document, office = document.querySelector('[data-team-office]')
  assert.deepEqual([...document.querySelectorAll('[role=tab]')].map(tab => tab.dataset.teamView), ['office', 'tasks'])
  await fixture.click('任务进展')
  assert.ok(document.querySelector('[data-goal-row="m1"]'))
  await fixture.click('核对字段并用真实接口验证')
  assert.ok(document.querySelector('[data-goal-detail="m1"]'))
  for (const action of ['编辑', '分配', '重开', '删除', '补充此任务', '全部任务']) assert.equal([...document.querySelectorAll('button')].some(button => button.textContent === action), false, action)
  await act(async () => document.querySelector('[role=tab][data-team-view="tasks"]').dispatchEvent(new fixture.dom.window.KeyboardEvent('keydown', { key: 'Home', bubbles: true })))
  assert.equal(document.querySelector('[role=tab][aria-selected=true]').dataset.teamView, 'office')
  await act(async () => office.querySelector('[data-office-object="messages"]').click())
  assert.equal(document.querySelector('[role=tab][aria-selected=true]').dataset.teamView, 'tasks')
  assert.equal(document.querySelector('[data-field-drawer="messages"]'), null)
  assert.equal(document.querySelector('[data-team-office]'), office)
  assert.deepEqual(writes, [])
  assert.deepEqual(fixture.source().onPick({ candidate: { value: '/agent-teams' } }), { text: '/agent-teams ' })
})

test('用户任务概括、补充版本、拆分、通信与回复在同一详情，点击成员直接对话且零任务写入', async t => {
  const writes = [], child = { id: 'dev', name: 'developer', role: 'teammate', subagentMode: 'continuable', parentSessionId: 'root', status: 'running', diagnostics: [] }
  const step = { ...sample.tasks[0], ownerId: 'dev', ownerName: 'developer' }
  const g1 = goalOf('u1', '把任务面板重新设计。' + '完整需求长文本'.repeat(100), [goalTask(step.id, step.subject, step.status, { ownerId: 'dev', ownerName: 'developer', transitions: [{ status: 'pending', time: 1 }, { status: 'in_progress', time: 2 }] })], { seq: 1 })
  const g2 = goalOf('u2', '补充：通信围绕同一任务，原文折叠起来。', [], { seq: 2, answer: { basis: 'window', status: 'replied', text: '**已调整**，仍待客户端实测。' } })
  const value = { ...sample, members: [...sample.members, child], tasks: [step], goals: goalsOf([g2, g1]), messages: [{ ...sample.messages[0], taskIds: ['task-1'] }] }
  const reading = { headline: '重做工作台', now: '核对执行流程', done: null, blocker: null, next: null, evidence: ['instruction:u1'], tasks: [], messages: [], workstreams: [{ id: 'u1', title: '重做任务与通信阅读面板', instructionIds: ['u1', 'u2'], taskIds: ['task-1'], messageIds: ['m1'], now: '正在核对执行流程', done: null, blocker: null, next: null, evidence: ['instruction:u1'] }], sourceTasks: [{ id: 'task-1', revision: 2 }], sourceMessages: ['m1'], sourceInstructions: ['u1', 'u2'], generatedAt: Date.now(), stale: false }
  const fixture = await setup(t, async (url, options = {}) => {
    if (options.method === 'POST' && !url.includes('/brief?')) writes.push(url)
    return { ok: true, json: async () => ({ ok: true, value: url.includes('/brief?') ? reading : value }) }
  })
  await fixture.render()
  await act(async () => new Promise(resolve => setTimeout(resolve, 300)))
  await fixture.click('任务进展')
  const document = fixture.dom.window.document
  assert.equal(document.querySelectorAll('[data-goal-row]').length, 1)
  assert.ok(document.querySelector('[data-goal-row]').textContent.includes('正在核对执行流程'))
  assert.equal(document.querySelector('[data-goal-row]').textContent.includes('完整需求长文本'), false)
  const progress = document.querySelector('[role=progressbar]')
  assert.equal(progress.getAttribute('aria-valuenow'), '0'); assert.equal(progress.getAttribute('aria-valuemax'), '1')
  await fixture.click('重做任务与通信阅读面板')
  assert.equal(document.querySelectorAll('[data-original-instruction]').length, 2)
  const originals = document.querySelector('[data-task-originals]')
  assert.equal(originals.open, false, '原话与补充初始收起，不挤占执行分工')
  assert.equal(document.querySelector('[data-task-messages]').open, false, '通信按需展开')
  assert.equal(document.querySelector('[data-task-results]').open, false, '存在执行步骤时长回复按需展开')
  assert.equal(document.querySelector('[data-goal-task="task-1"]').open, false, '默认先看全部分工，进行中步骤也不挤占其他成员')
  await act(async () => document.querySelector('[data-goal-task="task-1"] > summary').click())
  assert.equal(document.querySelector('[data-goal-task="task-1"]').open, true, '需要时可以展开执行过程')
  await act(async () => originals.querySelector('summary').click())
  assert.equal(originals.open, true, '一次展开即可阅读全部用户原话与补充')
  assert.ok(document.querySelector('[data-original-instruction="u1"]').textContent.includes(g1.text))
  assert.ok(document.querySelector('[data-original-instruction="u2"]').textContent.includes(g2.text))
  await act(async () => originals.querySelector('summary').click())
  assert.equal(originals.open, false, '读后可收起回到执行主线')
  assert.ok(document.querySelector('[data-goal-task="task-1"]').textContent.includes('状态流转') || document.querySelector('[aria-label="状态流转"]'))
  assert.equal(document.querySelector('[data-task-communications="m1"]') !== null, true)
  assert.ok(document.querySelector('[data-goal-answer-detail]').textContent.includes('对应未核对'))
  assert.ok(document.querySelector('[data-goal-answer-detail] [data-markdown]').textContent.includes('仍待客户端实测'))
  await act(async () => document.querySelector('[data-agent-owner="dev"]').click())
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  assert.equal(document.querySelector('[data-official-conversation]').dataset.officialConversation, 'dev')
  assert.equal(document.querySelector('[data-conversation-dock]').hasAttribute('data-minimized'), false)
  assert.deepEqual(writes, [])
})

test('任务卡更新后真实进度同步；无模型时仍可搜索与分页，回复结束不等于任务完成', async t => {
  let value = { ...sample, messages: [], goals: goalsOf(Array.from({ length: 35 }, (_, i) => goalOf(`u${i}`, `用户任务${i}`, i === 0 ? [goalTask('task-1', '核对字段', 'in_progress')] : [], { seq: i, sentAt: 1000 + i, completion: { basis: 'turn', status: 'responded' } }))) }
  const fixture = await setup(t, async url => ({ ok: true, json: async () => ({ ok: true, value: url.includes('/brief?') ? null : value }) }))
  await fixture.render(); await fixture.click('任务进展')
  const document = fixture.dom.window.document
  assert.equal(document.querySelectorAll('[data-goal-row]').length, 30)
  await fixture.click('更多任务')
  assert.equal(document.querySelectorAll('[data-goal-row]').length, 35)
  const input = document.querySelector('[aria-label="搜索任务"]')
  await act(async () => { input.value = '用户任务0'; Simulate.change(input) })
  assert.equal(document.querySelectorAll('[data-goal-row]').length, 1)
  assert.equal(document.querySelector('[role=progressbar]').getAttribute('aria-valuenow'), '0')
  value = structuredClone(value); value.tasks[0].status = 'completed'; value.tasks[0].revision++
  value.goals.instructions[0].tasks[0].status = 'completed'; value.goals.instructions[0].completion = { basis: 'tasks', status: 'completed' }
  await fixture.click('刷新 Team')
  assert.equal(document.querySelector('[role=progressbar]').getAttribute('aria-valuenow'), '1')
  assert.ok(document.querySelector('[data-goal-row]').textContent.includes('步骤完成'))
  await fixture.click('用户任务0')
  await act(async () => document.body.dispatchEvent(new fixture.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
  assert.equal(document.querySelector('[aria-label="搜索任务"]').value, '用户任务0')
  assert.equal(document.activeElement.closest('[data-goal-row]')?.dataset.goalRow, 'u0')
})

test('等待前置与未归属记录保留真实来源，可跨步骤跳转，无任务时不制造模型请求', async t => {
  const requested = []
  const pending = { ...sample.tasks[0], id: 'task-2', subject: '整理交付', status: 'pending', blockedBy: ['task-1', 'missing'] }
  const value = { ...sample, tasks: [...sample.tasks, pending], goals: goalsOf([goalOf('u1', '核对字段', [goalTask('task-1', '核对字段', 'in_progress')])], { unattributed: [goalTask('task-2', '整理交付', 'pending', { blocked: true, blockedBy: ['task-1', 'missing'] })] }) }
  const fixture = await setup(t, async (url, options = {}) => { requested.push([url, options.method]); return { ok: true, json: async () => ({ ok: true, value: url.includes('/brief?') ? null : value }) } })
  await fixture.render(); await fixture.click('任务进展'); await fixture.click('待关联记录')
  const document = fixture.dom.window.document
  assert.ok(document.querySelector('[data-goal-detail="__unlinked__"]').textContent.includes('等待前置'))
  assert.ok(document.querySelector('[data-goal-detail]').textContent.includes('前置记录 · 未知'))
  await fixture.click('核对字段 · 进行中')
  assert.ok(document.querySelector('[data-goal-detail="u1"]'))
  assert.equal(document.querySelector('[data-goal-task="task-1"]').open, true)
  assert.equal(requested.some(([url, method]) => method === 'POST' && !url.includes('/brief?')), false)
  const source = await readFile(new URL('../ui/GoalTimeline.module.css', import.meta.url), 'utf8')
  assert.match(source, /min-width: 0/u); assert.match(source, /overflow-wrap: anywhere/u)
})

test('延迟回复能按内容关联回原任务并搜索；未关联回复仍可查，前置及负责人交接直接可见', async t => {
  const child = { id: 'dev', name: 'developer', role: 'teammate', subagentMode: 'continuable', status: 'failed', diagnostics: [] }
  const steps = [sample.tasks[0], { ...sample.tasks[0], id: 'task-2', subject: '打包验证', status: 'pending', blockedBy: ['task-1', 'deleted', 'missing'], ownerId: 'dev', ownerName: 'developer' }, { ...sample.tasks[0], id: 'deleted', subject: '旧前置', status: 'deleted' }]
  const goal = goalOf('u1', '改造用户任务工作台', [goalTask('task-1', '核对字段', 'in_progress'), goalTask('task-2', '打包验证', 'pending', { blocked: true, blockedBy: ['task-1', 'deleted', 'missing'], ownerId: 'dev', ownerName: 'developer', transitions: [{ status: 'in_progress', time: 1, ownerId: 'root' }, { status: 'in_progress', time: 2, ownerId: 'dev' }] })])
  const value = { ...sample, members: [...sample.members, child], tasks: steps, messages: [], goals: { ...goalsOf([goal]), replies: [{ id: 'late-result', text: '组件实现完成，真实客户端验收仍待进行。', status: 'replied', at: 20, taskIds: [] }, { id: 'unlinked-result', text: '另一项内存诊断已给出源码依据。', status: 'incomplete', turnEndKind: 'aborted', taskIds: [] }] } }
  const reading = { headline: '改造面板', now: '核对执行结果', done: null, blocker: null, next: null, evidence: ['instruction:u1'], tasks: [], messages: [], generatedAt: Date.now(), sourceTasks: steps.map(task => ({ id: task.id, revision: task.revision })), sourceMessages: [], stale: false,
    workstreams: [{ id: 'u1', title: '改造用户任务工作台', instructionIds: ['u1'], taskIds: ['task-1', 'task-2'], messageIds: [], replyIds: ['late-result'], now: null, done: null, blocker: null, next: null, evidence: ['instruction:u1', 'reply:late-result'] }] }
  const fixture = await setup(t, async url => ({ ok: true, json: async () => ({ ok: true, value: url.includes('/brief?') ? reading : value }) }))
  await fixture.render(); await act(async () => new Promise(resolve => setTimeout(resolve, 300))); await fixture.click('任务进展')
  const document = fixture.dom.window.document, input = document.querySelector('[aria-label="搜索任务"]')
  await act(async () => { input.value = '组件实现'; Simulate.change(input) })
  assert.equal(document.querySelectorAll('[data-goal-row]').length, 1)
  await fixture.click('改造用户任务工作台')
  assert.ok(document.querySelector('[data-goal-task="task-2"]').parentElement.textContent.includes('失败'))
  assert.ok(document.querySelector('[data-prerequisites]').textContent.includes('核对字段 · 进行中'))
  assert.ok(document.querySelector('[data-prerequisites]').textContent.includes('旧前置'))
  assert.ok(document.querySelector('[data-prerequisites]').textContent.includes('已删除'))
  assert.ok(document.querySelector('[data-goal-task="task-2"] [aria-label="状态流转"]').textContent.includes('developer'))
  const result = document.querySelector('[data-goal-answer-detail]')
  assert.ok(result.textContent.includes('按内容关联的回复（待核对）'))
  assert.ok(result.textContent.includes('真实客户端验收仍待进行'))
  await act(async () => document.body.dispatchEvent(new fixture.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
  const search = document.querySelector('[aria-label="搜索任务"]')
  await act(async () => { search.value = '内存诊断'; Simulate.change(search) })
  assert.equal(document.querySelectorAll('[data-goal-row]').length, 0)
  await fixture.click('待关联记录')
  assert.ok(document.querySelector('[data-goal-answer-detail]').textContent.includes('内存诊断'))
  assert.ok(document.querySelector('[data-goal-answer-state]').textContent.includes('已中止'))
})

test('成员正文引用加载失败明确报错且可重试，草稿引用保留，不显示内部错误码', async t => {
  const fixture = await setup(t, async url => ({ ok: true, json: async () => ({ ok: true, value: url.includes('/brief?') ? null : sample }) }))
  const retain = fixture.ctx.sessions.retain
  let fail = true
  fixture.ctx.sessions.retain = (target, options) => {
    const ref = retain(target, options)
    if (options?.facets?.conversation && fail) { fail = false; ref.ready = Promise.reject(new Error('SESSION_INTERNAL_PROJECTION_ERROR')) }
    return ref
  }
  await fixture.render()
  const document = fixture.dom.window.document
  await fixture.click('展开对话')
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  assert.ok(document.querySelector('[role=alert]').textContent.includes('暂时无法读取成员对话'))
  assert.equal(document.querySelector('[role=alert]').textContent.includes('SESSION_INTERNAL'), false)
  const base = fixture.retained.find(ref => !ref.facets?.conversation)
  await fixture.click('重试')
  await act(async () => new Promise(resolve => setTimeout(resolve, 25)))
  assert.equal(document.querySelector('[role=alert]'), null)
  assert.equal(document.querySelector('[data-official-conversation]')?.dataset.officialConversation, 'root')
  assert.equal(base.releaseCount, 0, '重试正文不释放成功的草稿引用')
  assert.equal(fixture.retained.filter(ref => ref.facets?.conversation).length, 2)
  assert.equal(fixture.retained.filter(ref => ref.facets?.conversation)[0].releaseCount, 1)
})

test('全员空闲时停止两秒全量补读，用户新输入仍通过订阅刷新', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  let reads = 0
  const value = { ...sample, members: [{ ...sample.members[0], status: 'inactive' }], tasks: [], messages: [], goals: goalsOf([]) }
  const fixture = await setup(t, async url => { if (!url.includes('/brief?')) reads++; return { ok: true, json: async () => ({ ok: true, value: url.includes('/brief?') ? null : value }) } })
  await fixture.render()
  const initial = reads
  await act(async () => { t.mock.timers.tick(5100) })
  assert.equal(reads, initial, '空闲团队不反复读全部冷成员')
  await fixture.message('继续处理任务')
  await act(async () => { t.mock.timers.tick(130) })
  assert.equal(reads, initial + 1, '根用户事件仍会触发实时更新')
})
