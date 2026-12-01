import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const bundle = async entry => {
  const built = await build({
    stdin: { contents: entry, resolveDir: process.cwd() }, bundle: true, write: false, outfile: '/virtual/parallel.js', platform: 'neutral', format: 'cjs',
    external: ['react', 'react-dom', '@deepseek-ai/*'], loader: { '.module.css': 'local-css' },
  })
  const module = { exports: {} }
  new Function('module', 'exports', 'require', built.outputFiles.find(file => file.path.endsWith('.js')).text)(module, module.exports, require)
  return module.exports
}
const ui = await bundle(`export * from ${JSON.stringify(fileURLToPath(new URL('../ui/parallel-groups.ts', import.meta.url)))};`)
const scope = await bundle(`export * from ${JSON.stringify(fileURLToPath(new URL('../scope-conflict.mjs', import.meta.url)))};`)
const { parallelPlan, taskReady, batchable } = ui
const { scopesOverlap, tasksConflict, writeConflictPairs, dispatchSummary } = scope

const task = (id, over = {}) => ({ id, subject: `任务 ${id}`, description: '', status: 'pending', blockedBy: [], writeScopes: [], writeScopeWarnings: [], ready: true, revision: 1, ...over })
const view = tasks => ({ members: [], tasks, messages: ['x'] })
const idle = () => false

test('写域重叠规则与官方一致：相等或按路径段前缀包含，其它不重叠', () => {
  assert.equal(scopesOverlap('plugins/agent-teams', 'plugins/agent-teams'), true)
  assert.equal(scopesOverlap('plugins/agent-teams', 'plugins'), true, '父目录包含子目录')
  assert.equal(scopesOverlap('plugins', 'plugins/agent-teams/ui'), true)
  assert.equal(scopesOverlap('plugins/agent-teams', 'plugins/agent-teams-extra'), false, '不能只比字符串前缀')
  assert.equal(scopesOverlap('a/b', 'a/c'), false)
  assert.equal(scopesOverlap('', 'a'), false, '空写域由 tasksConflict 保守处理')
  assert.equal(tasksConflict(task('a'), task('b')), true, '无写域按冲突保守处理')
  assert.equal(tasksConflict(task('a', { writeScopes: ['x/'] }), task('b', { writeScopes: ['y/'] })), false)
  assert.equal(tasksConflict(task('a', { writeScopes: ['x/'] }), task('b')), true, '一方无写域仍冲突')
})

test('并行分组：冲突任务连成串行组，组间可并行；无写域与所有任务同组', () => {
  const tasks = [
    task('a', { writeScopes: ['plugins/a'] }), task('b', { writeScopes: ['plugins/b'] }),
    task('c', { writeScopes: ['plugins/a/ui'] }), task('d'),
  ]
  const plan = parallelPlan(view(tasks), idle)
  assert.equal(plan.conflicts.length, 4, 'c 与 a、d 与其余三个共 4 对冲突')
  assert.equal(plan.groups.length, 1, '无写域把全部任务连成一组')
  const scoped = parallelPlan(view(tasks.slice(0, 3)), idle)
  assert.equal(scoped.conflicts.length, 1)
  assert.deepEqual(scoped.groups.map(group => [...group].sort()).sort(), [['a', 'c'], ['b']], 'a/c 串行组与 b 并行组')
  assert.equal(scoped.ready.length, 3, '三者都 ready')
})

test('串行原因优先级 blocked > scopeConflict > memberRunning > available，且互斥', () => {
  const tasks = [
    task('dep', { status: 'in_progress', writeScopes: ['x'] }),
    task('blocked', { blockedBy: ['dep'], writeScopes: ['y'] }),
    task('conflict', { writeScopes: ['x/ui'], ownerName: 'dev' }),
    task('queue', { writeScopes: ['z'], ownerName: 'dev' }),
    task('free', { writeScopes: ['w'] }),
  ]
  const plan = parallelPlan(view(tasks), owner => owner === 'dev')
  assert.equal(plan.reasons.blocked, 'blocked', '前置未完成优先，不因写域或排队改写')
  assert.equal(plan.reasons.conflict, 'scopeConflict', '与执行中任务写域重叠优先于成员运行中')
  assert.equal(plan.reasons.queue, 'memberRunning', '已分配且成员运行中 → 排队')
  assert.equal(plan.reasons.free, 'available')
  assert.deepEqual([...new Set(plan.ready)].sort(), ['conflict', 'free', 'queue'], 'ready 只含前置已完成的 pending 任务；blocked 不参与批量')
  assert.deepEqual(batchable(plan, new Set(['blocked', 'queue', 'free'])), ['queue', 'free'], '批量只取 ready，保持视图顺序')
  assert.equal(taskReady(tasks[1], view(tasks)), false)
})

test('Lead 快照摘要：ready/写域冲突对/运行与空闲成员，不含自动动作', () => {
  const tasks = [task('a', { writeScopes: ['x'] }), task('b', { writeScopes: ['x/y'] }), task('c', { ready: false, blockedBy: ['missing'], writeScopes: ['z'] })]
  const members = [{ name: 'lead', status: 'inactive' }, { name: 'dev', status: 'running' }]
  assert.deepEqual(dispatchSummary(tasks, members), { ready: 2, scope_conflicts: 1, running_members: 1, idle_members: 0, available_members: [], ready_tasks: [{ task_id: 'a', conflicts_with: [] }, { task_id: 'b', conflicts_with: [] }] })
  assert.deepEqual(writeConflictPairs(tasks), [{ left: 'a', right: 'b' }])
  assert.equal(leadDispatchInjectsOnlyForLead(), true)
})

/** 快照只在 Lead 分支写 dispatch：读源码确认非 Lead 不会获得该字段。 */
function leadDispatchInjectsOnlyForLead() {
  const { readFileSync } = require('node:fs')
  const source = readFileSync(new URL('../context.mjs', import.meta.url), 'utf8')
  return /membership\.role === 'lead'[\s\S]{0,120}snapshot\.dispatch = dispatchSummary/.test(source)
}

test('调度快照列出真正可续作的空闲成员和具体冲突，不把主控或一次性成员当执行余量', () => {
  const tasks = [task('busy', { status: 'in_progress', writeScopes: ['src/a'] }), task('conflict', { writeScopes: ['src/a/x'] }), task('free', { writeScopes: ['src/b'] })]
  const members = [{ name: 'lead', role: 'lead', status: 'inactive' }, { name: 'worker', role: 'teammate', status: 'inactive', subagentMode: 'continuable' }, { name: 'once', role: 'teammate', status: 'inactive', subagentMode: 'one-shot' }, { name: 'broken', role: 'teammate', status: 'failed', subagentMode: 'continuable' }]
  const before = structuredClone({ tasks, members })
  const summary = dispatchSummary(tasks, members)
  assert.deepEqual(summary.available_members, ['worker'])
  assert.equal(summary.idle_members, 1)
  assert.deepEqual(summary.ready_tasks, [{ task_id: 'conflict', conflicts_with: ['busy'] }, { task_id: 'free', conflicts_with: [] }])
  assert.deepEqual({ tasks, members }, before)
})
