import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { mkdtemp, rm } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createElement as h, act, useState } from 'react'
import { JSDOM } from 'jsdom'
import { Provider } from '@radix-ui/react-tooltip'
import { Simulate } from 'react-dom/test-utils'

test('用户任务搜索与分层详情保留原文、确认进度及本地成员入口', async t => {
  const dir = await mkdtemp(resolve('outputs/.user-tasks-ui-')); t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'tasks.mjs')
  await build({ entryPoints: ['ui/UserTasks.tsx'], outfile: file, bundle: true, packages: 'external', platform: 'node', format: 'esm', jsx: 'automatic', loader: { '.css': 'empty', '.module.css': 'empty' }, logLevel: 'silent' })
  const { UserTasks, taskProgress } = await import(pathToFileURL(file).href)
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { pretendToBeVisual: true, url: 'http://localhost' }), saved = new Map()
  for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, navigator: dom.window.navigator, HTMLElement: dom.window.HTMLElement, Element: dom.window.Element, Node: dom.window.Node, getComputedStyle: dom.window.getComputedStyle, MutationObserver: dom.window.MutationObserver, requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window), cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window), IS_REACT_ACT_ENVIRONMENT: true })) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key)); Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
  }
  const { createRoot } = await import('react-dom/client'), root = createRoot(dom.window.document.getElementById('root'))
  t.after(async () => { await act(() => root.unmount()); dom.window.close(); for (const [key, value] of saved) if (value) Object.defineProperty(globalThis, key, value); else delete globalThis[key] })
  const member = { id: 'a', name: '审核', role: 'reviewer', state: 'running', stale: false }, opened = []
  const tasks = Array.from({ length: 35 }, (_, index) => ({ id: `u${index}`, sourceId: `u${index}`, turnId: `t${index}`, at: 1000 + index, title: `用户需求${index}`, titleKind: 'excerpt', text: `完整用户原话${index}`, attachments: 0, state: 'responded', assignments: [{ id: `m${index}`, agentId: 'a', title: '审查布局', text: '只读检查，不改代码', tool: 'spawn_agent', at: 1, outcome: '调用已返回' }], plans: [{ agentId: 'root', at: 2, confirmed: true, explanation: '', steps: [{ step: '检查', status: 'completed' }, { step: '实测', status: 'pending' }] }], messageIds: ['outside-window'], replies: [{ id: `r${index}`, text: '仍待真实客户端确认', at: 3 }] }))
  const snapshot = { sessionId: 'root', members: [member], userTasks: tasks, tasks: [], plans: [], messages: [] }, before = JSON.stringify(snapshot)
  function Fixture() { const [selectedId, onSelect] = useState(''); return h(Provider, null, h(UserTasks, { snapshot, selectedId, onSelect, appearance: { roles: new Map([['审核', 'reviewer']]), tones: new Map() }, onMember: m => opened.push(m.id), onOpen: () => {}, onRead: () => {}, onOpenLink: async () => {} })) }
  await act(() => root.render(h(Fixture)))
  const document = dom.window.document
  assert.equal(document.querySelectorAll('.user-task-rows > li').length, 30)
  const input = document.querySelector('input')
  await act(() => { input.value = '用户需求34'; Simulate.change(input) })
  assert.equal(document.querySelectorAll('.user-task-rows > li').length, 1)
  await act(() => document.querySelector('.user-task-rows button').click())
  assert.equal(document.querySelector('.task-original').open, false)
  assert.equal(document.querySelector('.task-records').open, false)
  assert.equal(document.querySelector('[role=progressbar]').getAttribute('aria-valuenow'), '1')
  assert.equal(document.querySelector('[role=progressbar]').getAttribute('aria-valuemax'), '2')
  assert.match(document.querySelector('.user-task-bar').textContent, /本轮已回复/)
  assert.match(document.querySelector('.user-task-detail').textContent, /1 条通信超出当前读取窗口，正文未载入/)
  await act(() => document.querySelector('.task-original > summary').click())
  assert.equal(document.querySelector('.task-original').open, true)
  assert.match(document.querySelector('.task-original').textContent, /完整用户原话34/)
  await act(() => document.querySelector('.task-member').click())
  assert.deepEqual(opened, ['a']); assert.equal(JSON.stringify(snapshot), before)
  assert.deepEqual(taskProgress({ ...tasks[0], plans: [{ ...tasks[0].plans[0], confirmed: false }] }, 'root'), { done: 0, total: 0 })
})
