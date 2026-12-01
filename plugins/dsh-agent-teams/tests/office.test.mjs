import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'

async function load(path) {
  const bundle = await build({ entryPoints: [fileURLToPath(new URL(path, import.meta.url))], write: false, format: 'cjs', platform: 'node' })
  const module = { exports: {} }
  new Function('module', 'exports', bundle.outputFiles[0].text)(module, module.exports)
  return module.exports
}
const { officeSeats, tasksForMember } = await load('../ui/office-layout.ts')
const { memberVisualState, visualStateLabel, memberDotState } = await load('../ui/member-state.ts')
const { nextOfficeChatter, officeChatterPhase } = await load('../ui/office-chatter.ts')
const { zh, en } = await load('../ui/locales.ts')
const lead = { id: 'lead-session', name: 'lead', role: 'lead', status: 'running' }
const dev = { id: 'dev-session', name: 'dev', role: 'teammate', status: 'running' }

test('办公室台词按当前状态、角色和成员轮换，不为审批、失败或启动中的角色发言', () => {
  const speakers = [
    { id: 'design', slot: 2, phase: officeChatterPhase('running') },
    { id: 'lead', slot: 0, phase: officeChatterPhase('running') },
    { id: 'review', slot: 3, phase: officeChatterPhase('inactive') },
  ]
  const rotation = { slots: { idle: -1, working: -1 }, nextLines: new Map() }
  const turns = Array.from({ length: 6 }, () => nextOfficeChatter(speakers, rotation))
  assert.deepEqual(turns.map(({ id, phase, line }) => [id, phase, line]), [
    ['lead', 'working', 0], ['review', 'idle', 0], ['design', 'working', 0],
    ['review', 'idle', 1], ['lead', 'working', 1], ['review', 'idle', 0],
  ])
  assert.equal(officeChatterPhase('completed'), 'idle')
  for (const state of ['awaiting', 'failed', 'provisioning', 'blocked']) assert.equal(officeChatterPhase(state), undefined)
  assert.equal(nextOfficeChatter([], rotation), undefined)
  for (const role of ['team', 'lead', 'developer', 'designer', 'researcher', 'planner', 'reviewer', 'tester', 'operator']) {
    for (const phase of ['idle', 'working']) for (const locale of [zh, en]) {
      const primary = locale[`office.chatter.${role}.${phase}`], alternate = locale[`office.chatter.${role}.${phase}Alt`]
      assert.ok(primary?.length && alternate?.length)
      assert.notEqual(primary, alternate)
    }
  }
})

test('办公室按真实成员身份保留工位，状态更新、重排及增员不搬动旧成员', () => {
  const original = officeSeats([lead, dev], new Map())
  const next = officeSeats([{ ...dev, status: 'idle' }, lead, { id: 'review-session', name: 'review', role: 'teammate' }], original)
  assert.deepEqual(next.get(dev.id), original.get(dev.id))
  assert.deepEqual(next.get(lead.id), original.get(lead.id))
  assert.notEqual(next.get('review-session').slot, next.get(dev.id).slot)
  const restored = officeSeats([lead, dev], officeSeats([lead], next))
  assert.deepEqual(restored.get(dev.id), original.get(dev.id))
})

test('办公室实时停止覆盖旧运行快照，待审批优先，轮次结束不推导任务完成', () => {
  assert.equal(memberVisualState(dev, { running: false }), 'inactive')
  assert.equal(memberVisualState({ ...dev, status: 'failed' }, { running: false, completionUnread: true }), 'failed', '失败不能误显示为本轮结束')
  assert.equal(memberVisualState(dev, { running: true, completionUnread: true }), 'running', '新轮次运行覆盖旧未读完成标记')
  assert.equal(memberVisualState(dev, { running: true, pendingInteraction: { kind: 'approval' } }), 'awaiting')
  const state = memberVisualState(dev, { running: false, completionUnread: true })
  assert.equal(state, 'completed')
  assert.equal(visualStateLabel(state, key => key), 'memberStatus.turnEnded')
  const task = { id: 't1', ownerId: dev.id, status: 'in_progress' }
  assert.equal(tasksForMember([task], dev)[0].status, 'in_progress')
})

test('任务归属以 ownerId 为准，仅无 ID 时使用明确姓名，删除任务不进入工位', () => {
  const tasks = [
    { id: 'mine', ownerId: dev.id, ownerName: 'old-name', status: 'pending' },
    { id: 'other', ownerId: 'other-session', ownerName: dev.name, status: 'pending' },
    { id: 'named', ownerName: dev.name, status: 'completed' },
    { id: 'deleted', ownerId: dev.id, status: 'deleted' },
  ]
  assert.deepEqual(tasksForMember(tasks, dev).map(task => task.id), ['mine', 'named'])
})

test('状态点按真实成员状态映射官方 StateDot：只有运行与启动中转圈', () => {
  assert.equal(memberDotState('running'), 'ongoing')
  assert.equal(memberDotState('provisioning'), 'ongoing', '沿用左侧状态点对启动中的既有活跃分组')
  assert.equal(memberDotState('awaiting'), 'warning')
  assert.equal(memberDotState('failed'), 'error')
  assert.equal(memberDotState('completed'), 'done', '本轮结束沿用已确认的绿色静态点，不覆盖空闲色')
  assert.equal(memberDotState('blocked'), 'warning', '等待使用同一黄色状态语义')
  assert.equal(memberDotState('idle'), 'idle')
  assert.equal(memberDotState('inactive'), 'idle')
})
