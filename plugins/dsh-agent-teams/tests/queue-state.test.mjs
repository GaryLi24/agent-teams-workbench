import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const built = await build({
  stdin: { contents: `export * from ${JSON.stringify(fileURLToPath(new URL('../ui/queue-state.ts', import.meta.url)))};\nexport { waitsForPrerequisites, openPrerequisites, prerequisites } from ${JSON.stringify(fileURLToPath(new URL('../ui/prerequisites.ts', import.meta.url)))};\nexport { zh } from ${JSON.stringify(fileURLToPath(new URL('../ui/locales.ts', import.meta.url)))};`, resolveDir: process.cwd() },
  bundle: true, write: false, outfile: '/virtual/queue-state.js', platform: 'neutral', format: 'cjs',
  external: ['react', 'react-dom', 'react/jsx-runtime', '@deepseek-ai/*'], loader: { '.module.css': 'local-css' },
})
const module = { exports: {} }
new Function('module', 'exports', 'require', built.outputFiles.find(file => file.path.endsWith('.js')).text)(module, module.exports, require)
const { assignmentState, queuedCount, queueHint, memberHint, waitsForPrerequisites, openPrerequisites, prerequisites, zh } = module.exports

const task = (id, over = {}) => ({ id, subject: id, description: '', status: 'pending', blockedBy: [], writeScopes: [], writeScopeWarnings: [], ready: true, revision: 1, ...over })
const view = tasks => ({ members: [], tasks, messages: ['x'] })
const running = names => name => names.includes(name)

test('四态判定只按任务卡、真实前置与成员运行态，互不错标', () => {
  const tasks = [task('dep', { status: 'in_progress' })]
  const all = [...tasks, task('unassigned'), task('waiting', { blockedBy: ['dep'] }), task('queued', { ownerName: 'dev' }), task('executing', { ownerName: 'dev', status: 'in_progress' })]
  const v = view(all)
  const state = id => assignmentState(all.find(item => item.id === id), v, running(['dev']))
  assert.equal(state('unassigned'), 'unassigned')
  assert.equal(state('waiting'), 'waitingPrereq', '前置未完成不能写成未分配')
  assert.equal(state('queued'), 'assigned', '负责人运行不能证明这张任务已经排队')
  assert.equal(assignmentState({ ...all.find(item => item.id === 'executing'), blockedBy: ['dep'] }, v, running(['dev'])), 'executing', '已在执行的任务优先显示执行中，不被后加前置改写')
  assert.equal(state('executing'), 'executing', '任务卡已在执行才是执行中')
  const idle = assignmentState(all.find(item => item.id === 'queued'), v, running([]))
  assert.equal(idle, 'assigned', '成员空闲时是已转交待开始，不谎称排队')
  assert.equal(waitsForPrerequisites(all.find(item => item.id === 'waiting'), v), true)
  assert.deepEqual(openPrerequisites(all.find(item => item.id === 'waiting'), v).map(item => item.id), ['dep'])
})

test('排队位次只数本面板提交且任务卡版本未变的转交，否则只说将排队', () => {
  const tasks = [task('a', { ownerName: 'dev' }), task('b', { ownerName: 'dev', revision: 2 })]
  const v = view(tasks)
  const submitted = new Map([['a', { revision: 1, owner: 'dev' }], ['b', { revision: 1, owner: 'dev' }], ['c', { revision: 1, owner: 'dev' }]])
  assert.equal(queuedCount(submitted, v, 'dev'), 1, 'b 已被服务端推进 revision、c 不存在，都不算位次')
  assert.equal(queuedCount(submitted, v, 'other'), 0)
  assert.equal(JSON.stringify(queueHint(false, 3)), undefined, '空闲成员不提示排队')
  assert.deepEqual(queueHint(true, 0), { key: 'plan.queueBehind' }, '无可核对数量时只说将排队')
  assert.deepEqual(queueHint(true, 2), { key: 'plan.queueAhead', count: 2 })
})

test('分配菜单的成员参考优先最近真实任务，其次创建说明，且不做任何阻止判断', () => {
  const member = { id: 'dev', name: 'developer', role: 'teammate', status: 'idle', diagnostics: [], description: '实现面板加载态' }
  const goals = { instructions: [{ tasks: [{ id: 't1', subject: '整理页面交互与回归', ownerId: 'dev', status: 'in_progress', updatedAt: 10 }] }], unattributed: [], readability: 'full', omittedInstructions: 0, counts: { instructions: 1, completed: 0 } }
  assert.equal(memberHint(member, goals), '整理页面交互与回归')
  const long = { instructions: [{ tasks: [{ id: 't1', subject: '把整个任务面板的分配与等待原因都整理清楚并回归', ownerId: 'dev', status: 'pending', updatedAt: 10 }] }], unattributed: [], readability: 'full', omittedInstructions: 0, counts: { instructions: 1, completed: 0 } }
  assert.equal(memberHint(member, long), '把整个任务面板的分配与等待原…', '过长标题截断到 14 字')
  assert.equal(memberHint({ ...member, description: '短说明' }, undefined), '短说明')
  assert.equal(memberHint({ ...member, description: undefined }, undefined), undefined)
})


test('前置解析：已完成不算等待，已删除/解析不到仍算阻塞且不编造标题', () => {
  const v = { members: [], messages: ['x'], tasks: [
    { ...task('done', { status: 'completed' }), subject: '完成的依赖' },
    { ...task('gone', { status: 'deleted' }), subject: '已删除依赖' },
    task('wait', { blockedBy: ['done'] }),
    task('stuck', { blockedBy: ['done', 'gone', 'ghost'] }),
  ] }
  const wait = v.tasks.find(item => item.id === 'wait')
  const stuck = v.tasks.find(item => item.id === 'stuck')
  assert.equal(waitsForPrerequisites(wait, v), false, '全部前置完成时不再等待')
  assert.deepEqual(openPrerequisites(wait, v), [])
  assert.equal(waitsForPrerequisites(stuck, v), true, '已删除/解析不到的 ID 仍算阻塞')
  const open = openPrerequisites(stuck, v)
  assert.deepEqual(open.map(item => [item.id, item.status, item.subject]), [
    ['gone', 'deleted', '已删除依赖'],
    ['ghost', 'unknown', undefined],
  ], '不编造缺失前置的标题')
  assert.equal(open.every(item => item.openable === false), true)
  assert.deepEqual(prerequisites(stuck, v).map(item => item.status), ['completed', 'deleted', 'unknown'], '详情保留已完成前置的真实状态')
})


test('队列措辞说明数字来源（本面板已提交 N 条），不可核对只说将排队', () => {
  assert.match(zh['plan.queueAhead'], /本面板已提交 \{count\} 条，将排队/)
  assert.equal(zh['plan.queueAhead'].includes('前面'), false, '不再像全局位次')
  assert.equal(zh['plan.queueBehind'], '将排队')
  assert.deepEqual(queueHint(true, 1), { key: 'plan.queueAhead', count: 1 })
})
