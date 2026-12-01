import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EventEmitter } from 'node:events'
import { readFile } from 'node:fs/promises'
import { Context } from '@deepseek-ai/cordis'
import SessionStore from '@deepseek-ai/dsh-session'
import { SessionProjectionRegistry } from '@deepseek-ai/dsh-session-projection'
import { evaluatePluginCompatibility, readPluginMeta } from '@deepseek-ai/dsh-app-boot'
import * as plugin from '../index.mjs'
import { registerBridge } from '../bridge.mjs'

test('官方兼容检查只允许 0.2.3-alpha.2，并读出双语插件名称', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(evaluatePluginCompatibility(manifest, {}, '0.2.3-alpha.2'), undefined)
  const rejected = evaluatePluginCompatibility(manifest, {}, '0.2.2-rc.2')
  assert.equal(rejected.exempted, false)
  assert.equal(rejected.requirements['engines.dsh'], '0.2.3-alpha.2')
  const meta = readPluginMeta('@gary/dsh-agent-teams', new URL('../../../package.json', import.meta.url).href)
  assert.deepEqual(meta.title, { en: 'Agent Teams Workspace', zh: 'Agent Teams 工作台' })
})

test('真实 Cordis 生命周期：官方团队关闭仍能加载；反复启停不残留路由与 guard', async () => {
  const ctx = new Context()
  const routes = new Map()
  const guards = new Set()
  const toolDefinitions = new Set()
  const sections = new Set()
  const contexts = new Set()
  const variables = new Map()
  await ctx.plugin(SessionStore)
  await ctx.plugin(SessionProjectionRegistry)
  // Host-only 投影不进入 wire snapshot；白盒只核对真实注册表的活动引用。
  const projectionCount = () => [...ctx.sessionProjections.registrations.values()].filter(row => row.refs > 0).length
  ctx.provide('webServer', { register(route) {
    assert.ok(!routes.has(route.path)); routes.set(route.path, route)
    return () => routes.delete(route.path)
  } })
  ctx.provide('connection', {})
  ctx.provide('sessionController', {})
  ctx.provide('sessionQuery', {})
  ctx.provide('agents', {})
  ctx.provide('subagents', {})
  ctx.provide('tools', {
    guard(value) { guards.add(value); return () => guards.delete(value) },
    register(value) { toolDefinitions.add(value); return () => toolDefinitions.delete(value) },
  })
  ctx.provide('systemPrompt', {
    section(value) { sections.add(value); return () => sections.delete(value) },
    context(value) { contexts.add(value); return () => contexts.delete(value) },
    variable(name, value) { variables.set(name, value); return () => variables.delete(name) },
  })
  for (let attempt = 0; attempt < 3; attempt++) {
    const fiber = ctx.plugin(plugin)
    await fiber
    assert.equal(routes.size, 1)
    assert.equal(guards.size, 1)
    assert.equal(toolDefinitions.size, 1)
    assert.match([...sections][0].text({}), /Do not require renewed authorization every turn/)
    assert.equal(sections.size, 1)
    assert.equal(contexts.size, 1)
    assert.equal(variables.size, 1)
    assert.equal(await projectionCount(), 1)
    const status = async () => {
      const response = new EventEmitter()
      response.writeHead = () => {}
      response.end = body => { response.body = JSON.parse(body) }
      await routes.get('/gary-agent-teams').handler({ url: '/gary-agent-teams/status', method: 'GET' }, response, { principal: { kind: 'owner' } })
      return response.body
    }
    // 必须在真实插件 fiber 内请求，根 Context 和普通对象不会执行 inject 检查。
    assert.deepEqual(await status(), { ok: true, value: { enabled: false } })
    const releaseTeam = ctx.provide('agentTeams', {})
    assert.deepEqual(await status(), { ok: true, value: { enabled: true } })
    releaseTeam()
    assert.deepEqual(await status(), { ok: true, value: { enabled: false } })
    await fiber.dispose()
    assert.equal(routes.size + guards.size + sections.size + toolDefinitions.size + contexts.size + variables.size + await projectionCount(), 0)
  }
  await ctx.fiber.dispose()
})

test('HTTP入口先验证官方认证和方法；模式关闭时保留只读根会话', async () => {
  let route
  const disposers = []
  let reads = 0
  const ctx = {
    get: () => undefined,
    agents: new Map(),
    subagents: { listDescendants: async () => [] },
    effect(factory) { disposers.push(factory()) },
    webServer: { register(value) { route = value; return () => {} } },
    connection: {},
    sessionQuery: { async observeSession() { reads++; return { header: {}, events: [], inheritedEventCount: 0, [Symbol.dispose]() {} } } },
    sessionController: {
      async projections() { return { values: {} } },
    },
  }
  registerBridge(ctx)
  const request = async (url, method, authorized, body = {}) => {
    const res = new EventEmitter()
    res.writeHead = status => { res.status = status }
    res.end = body => { res.body = JSON.parse(body) }
    await route.handler({ url, method, authorized, async * [Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify(body)) } }, res, authorized ? { principal: { kind: 'owner' } } : undefined)
    return res
  }
  assert.equal((await request('/gary-agent-teams/view?session=root', 'GET', false)).status, 403)
  assert.equal((await request('/gary-agent-teams/view?session=root', 'POST', true)).status, 405)
  assert.equal(reads, 0, '未认证或错误方法不能读取会话')
  const disabled = await request('/gary-agent-teams/view?session=root', 'GET', true)
  assert.equal(disabled.body.ok, true)
  assert.equal(disabled.body.value.readOnly, 'automatic-subagents')
  assert.equal(disabled.body.value.members[0].id, 'root')
  assert.equal(reads, 1, '只读确认是否存在自动子 Agent，不激活会话')
  assert.equal((await request('/gary-agent-teams/brief?session=root', 'POST', false)).status, 403)
  assert.equal((await request('/gary-agent-teams/brief?session=root', 'GET', true)).status, 405)
  for (const body of [[], 'text', { tasks: [] }]) {
    const invalid = await request('/gary-agent-teams/brief?session=root', 'POST', true, body)
    assert.equal(invalid.body.error.code, 'GARY_TEAM_ARGUMENT')
  }
  assert.equal(reads, 1, '无效摘要输入不能读取会话或调用模型')
  const emptyBrief = await request('/gary-agent-teams/brief?session=root', 'POST', true)
  assert.deepEqual(emptyBrief.body, { ok: true, value: null }, '没有任务或通信时不调用模型')
  for (const dispose of disposers.reverse()) await dispose()
})
