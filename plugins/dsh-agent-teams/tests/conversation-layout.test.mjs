import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { createElement as h, act } from 'react'
import { createRoot } from 'react-dom/client'
import { JSDOM } from 'jsdom'

const require = createRequire(import.meta.url)
const built = await build({
  stdin: { contents: `export { TeamTranscript } from ${JSON.stringify(fileURLToPath(new URL('../ui/AgentConversation.tsx', import.meta.url)))}; export { ChatViewport } from ${JSON.stringify(require.resolve('@deepseek-ai/dsh-client-ui-chat/src/client/chat/use-chat-viewport.ts'))};`, resolveDir: process.cwd() },
  bundle: true, write: false, outfile: '/virtual/layout.js', platform: 'browser', format: 'cjs', jsx: 'automatic',
  external: ['react', 'react-dom', 'react/jsx-runtime', '@deepseek-ai/*'], loader: { '.module.css': 'local-css' },
})
const module = { exports: {} }
// 此用例只挂载正文视口，Button属于同文件中未挂载的错误恢复UI；保留真实ChatViewport合同。
new Function('module', 'exports', 'require', built.outputFiles.find(file => file.path.endsWith('.js')).text)(module, module.exports,
  id => id === '@deepseek-ai/dsh-client-ui-primitives' ? { Button: () => { throw new Error('正文布局检查不应挂载重试按钮') } } : require(id))
const { TeamTranscript, ChatViewport } = module.exports

test('官方 ChatViewport 绑定正文独立滚动区，输入不进入滚动测量且编辑器保持原实例', async () => {
  const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true })
  const previous = new Map()
  const observers = []
  for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: true, ResizeObserver: class { constructor(callback) { this.callback = callback; observers.push(this) } observe() {} disconnect() {} } })) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
  }
  const root = createRoot(dom.window.document.querySelector('#root')), viewport = new ChatViewport()
  const render = () => root.render(h('div', { 'data-conversation-scroll': '' },
    h(TeamTranscript, { renderSlot: () => h('div', { 'data-test-chat': '' }, '官方正文') }),
    h('div', { 'data-composer-seat': '' }, h('textarea', { defaultValue: '保留的草稿' }))))
  try {
    await act(async () => render())
    const document = dom.window.document, transcript = document.querySelector('[data-gary-team-transcript]'), chat = document.querySelector('[data-test-chat]'), input = document.querySelector('textarea')
    Object.defineProperty(transcript, 'clientHeight', { value: 240 })
    observers[0].callback()
    assert.equal(transcript.style.getPropertyValue('--dsh-conversation-viewport-height'), '240px')
    viewport.attach(chat, chat)
    assert.equal(viewport.elements.scroller, transcript, '真实官方控制器按最近的 marker 绑定滚动')
    assert.equal(viewport.elements.composer, null, '正文视口已排除输入，无需再次扣减输入高度')
    assert.equal(transcript.contains(input), false)
    input.value = '继续输入的草稿'
    await act(async () => render())
    assert.equal(document.querySelector('textarea'), input)
    assert.equal(input.value, '继续输入的草稿')
  } finally {
    viewport.detach()
    await act(async () => root.unmount())
    dom.window.close()
    for (const [key, descriptor] of previous) descriptor ? Object.defineProperty(globalThis, key, descriptor) : delete globalThis[key]
  }
})
