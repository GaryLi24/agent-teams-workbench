import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'
const result = await build({ entryPoints: [fileURLToPath(new URL('../ui/office-motion.ts', import.meta.url))], bundle: true, write: false, format: 'cjs' })
const module = { exports: {} }
new Function('module', 'exports', result.outputFiles[0].text)(module, module.exports)
const { planOfficeArrivals: plan, sampleOfficeArrival: sample, officeDoor, canOfficeLeisure, nextOfficeLeisure, officeLeisureKinds, planOfficeLeisure, sampleOfficeLeisure } = module.exports
const catResult = await build({ entryPoints: [fileURLToPath(new URL('../ui/office-cat-motion.ts', import.meta.url))], bundle: true, write: false, format: 'cjs' })
const catModule = { exports: {} }
new Function('module', 'exports', catResult.outputFiles[0].text)(catModule, catModule.exports)
const { officeCatStops, planOfficeCat, sampleOfficeCat } = catModule.exports
const lead = { id: 'root', role: 'lead', seat: { slot: 0 } }
const dev = { id: 'dev', role: 'teammate', seat: { slot: 1 } }
const designer = { id: 'design', role: 'teammate', seat: { slot: 2 } }

test('历史团队不重建，仅新成员入场；重排和状态变化不重播，移除后同身份返回不重建', () => {
  const restored = plan(undefined, [lead, dev], 0, false)
  assert.equal(restored.entries.size, 0)
  const joined = plan(restored, [lead, dev, designer], 100, false)
  assert.deepEqual([...joined.entries.keys()], ['design'])
  const refreshed = plan(joined, [designer, { ...dev, status: 'running' }, lead], 200, false)
  assert.equal(refreshed.entries.get('design').start, 100)
  const removed = plan(refreshed, [lead, dev], 300, false)
  assert.equal(removed.entries.size, 0)
  assert.equal(plan(removed, [lead, dev, designer], 400, false).entries.size, 0)
})

test('隐藏和减少动态效果直接落座，恢复不补播；批量成员独立入场并保留旧工位', () => {
  const initial = plan(undefined, [lead], 0, false)
  const added = plan(initial, [lead, dev, designer], 100, false)
  assert.equal(added.entries.size, 2)
  assert.ok(added.entries.get('design').start > added.entries.get('dev').start)
  const hidden = plan(added, [lead, dev, designer], 200, true)
  assert.equal(hidden.entries.size, 0)
  assert.equal(plan(hidden, [lead, dev, designer], 300, false).entries.size, 0)
  const complete = plan(added, [lead, dev, designer], 10000, false)
  assert.equal(complete.entries.size, 0)
})

test('桌椅先展开，角色从门口沿过道到座位；最终位置与无动画一致且没有穿过桌面', () => {
  const entry = plan(plan(undefined, [lead], 0, false), [lead, dev], 100, false).entries.get('dev')
  assert.equal(sample(entry, dev.seat, 100).visible, false)
  const greet = sample(entry, dev.seat, 950)
  assert.equal(greet.desk, 1)
  assert.equal(greet.equipment, 1)
  assert.equal(greet.visible, true)
  assert.deepEqual(greet.position, officeDoor)
  assert.ok(greet.greeting > 0)
  const aisle = sample(entry, dev.seat, 1300)
  assert.equal(aisle.walking, true)
  assert.equal(aisle.position[0], officeDoor[0], '先从门口走到后墙通道')
  const settled = sample(entry, dev.seat, entry.until)
  const baseline = sample(undefined, dev.seat, entry.until)
  settled.position.forEach((value, index) => assert.ok(Math.abs(value - baseline.position[index]) < 1e-9))
  assert.equal(settled.rotation, baseline.rotation)
  assert.equal(settled.walking, false)
  const members = [lead, ...Array.from({ length: 16 }, (_, index) => ({ id: `member-${index}`, role: 'teammate', seat: { slot: index + 1 } }))]
  const arrivals = plan(plan(undefined, [lead], 0, false), members, 100, false)
  for (const member of members.slice(1)) {
    const arrival = arrivals.entries.get(member.id)
    for (let now = arrival.start; now <= arrival.until; now += 30) {
      const pose = sample(arrival, member.seat, now)
      assert.ok(pose.position.every(Number.isFinite))
      if (!pose.walking) continue
      for (const desk of members) {
        const [dx, , chairZ] = sample(undefined, desk.seat, now).position
        const halfWidth = desk.role === 'lead' ? 2.03 : 1.28
        assert.ok(Math.abs(pose.position[0] - dx) > halfWidth + .18 || Math.abs(pose.position[2] - (chairZ - .97)) > .83,
          `${member.id} 的入场路径不能穿过 ${desk.id} 桌面`)
      }
    }
  }
})


test('失败或待用户处理时结束入场，恢复运行不重新建造', () => {
  const initial = plan(undefined, [lead], 0, false)
  const arriving = plan(initial, [lead, dev], 100, false)
  const waiting = plan(arriving, [lead, { ...dev, stationary: true }], 200, false)
  assert.equal(waiting.entries.size, 0)
  assert.equal(plan(waiting, [lead, dev], 300, false).entries.size, 0)
})

test('日常动作只用于空闲成员，真实动作或抑制动画时不调度', () => {
  for (const state of ['inactive', 'idle', 'completed']) {
    assert.equal(canOfficeLeisure(state, true, false), true)
    assert.equal(canOfficeLeisure(state, false, false), false)
    assert.equal(canOfficeLeisure(state, true, true), false)
  }
  for (const state of ['running', 'awaiting', 'blocked', 'failed', 'provisioning']) assert.equal(canOfficeLeisure(state, true, false), false)
})

test('猫咪走过道，在正确高度落到桌面与沙发，离开落点后才经过地面；只有落地后吐槽', () => {
  const seats = Array.from({ length: 9 }, (_, slot) => ({ slot, x: 0, z: 0 }))
  const stops = officeCatStops(seats)
  const home = stops[0]
  const tables = seats.map(seat => {
    const [x, , chairZ] = sample(undefined, seat, 0).position
    return { x, z: chairZ - .97, width: seat.slot === 0 ? 2.025 : 1.275, depth: seat.slot === 0 ? .825 : .61, top: seat.slot === 0 ? 1.145 : 1.13 }
  })
  assert.equal(sampleOfficeCat(home, undefined, 0).loaf, 1)
  assert.equal(sampleOfficeCat(home, undefined, 0).speech, false)
  assert.equal(officeCatStops([]).filter(stop => stop.theme === 'desk' || stop.theme === 'lead').length, 0)
  assert.equal(stops.filter(stop => stop.theme === 'desk').length, 4)
  for (const from of stops) for (const to of stops) {
    if (from === to) continue
    const move = planOfficeCat(from, to, 100, 2)
    assert.deepEqual(sampleOfficeCat(home, move, move.start).at, from.route.at(-1))
    for (let time = move.start; time < move.arrive; time += 20) {
      const pose = sampleOfficeCat(home, move, time)
      const [x, y, z] = pose.at
      assert.ok(!pose.speech && pose.at.every(Number.isFinite))
      for (const table of tables) assert.ok(y >= table.top - .02 || Math.abs(x - table.x) > table.width || Math.abs(z - table.z) > table.depth,
        `${from.id} → ${to.id} 在 ${x},${y},${z} 穿过桌面`)
    }
    assert.deepEqual(sampleOfficeCat(home, move, move.arrive + 3000).at, to.route.at(-1))
    assert.equal(sampleOfficeCat(home, move, move.arrive + 649).speech, false)
    assert.equal(sampleOfficeCat(home, move, move.arrive + 650).speech, true)
    assert.equal(sampleOfficeCat(home, move, move.arrive + 7649).speech, true)
    assert.equal(sampleOfficeCat(home, move, move.arrive + 7650).speech, false)
    const settled = sampleOfficeCat(home, move, move.end)
    assert.equal(settled.speech, false)
    assert.equal(settled.moving, false)
    assert.equal(settled.roll, 0)
    if (to.theme === 'yarn') {
      for (const viewer of [.12, .42, 1.25]) {
        const playing = sampleOfficeCat(home, move, move.arrive + 900, viewer)
        assert.ok(playing.roll > .5 && Math.cos(playing.heading - viewer) > .9)
      }
    }
  }
})

test('主控与成员交替，每只鸭子都会轮到全部对应动作，忙碌成员可跳过', () => {
  const members = [lead, dev, designer, { role: 'teammate', seat: { slot: 3 } }, { role: 'teammate', seat: { slot: 4 } }]
  const rotation = { lastTeammate: 0, debut: 0, turns: new Map() }
  const cues = Array.from({ length: 32 }, () => nextOfficeLeisure(members, rotation))
  assert.equal(cues[0].kind, 'sofa')
  assert.ok(cues.every((cue, index) => cue.actor.role === (index % 2 ? 'teammate' : 'lead')))
  for (const member of members) assert.deepEqual(new Set(cues.filter(cue => cue.actor === member).map(cue => cue.kind)), new Set(officeLeisureKinds[member.role]))
  assert.equal(nextOfficeLeisure([designer], rotation).actor, designer)
  assert.equal(nextOfficeLeisure([], rotation), undefined)
})

test('看板、沙发、窗边和工位往返不穿桌且仅停稳后说话', () => {
  const members = [lead, ...Array.from({ length: 16 }, (_, index) => ({ id: `member-${index}`, role: 'teammate', seat: { slot: index + 1 } }))]
  for (const member of members) for (const kind of officeLeisureKinds[member.role]) {
    const desk = sample(undefined, member.seat, 0).position
    const cue = planOfficeLeisure(member.seat, kind, 0)
    const frames = []
    for (let now = 0; now < cue.until; now += 30) {
      const pose = sampleOfficeLeisure(cue, desk, Math.PI, .42, now)
      assert.ok(pose?.position.every(Number.isFinite))
      frames.push(pose)
      if (!pose.walking) continue
      for (const other of members) {
        const [deskX, , chairZ] = sample(undefined, other.seat, 0).position
        const halfWidth = other === lead ? 2.03 : 1.28
        assert.ok(Math.abs(pose.position[0] - deskX) > halfWidth + .18 || Math.abs(pose.position[2] - (chairZ - .97)) > .83,
          `${member.id} 的 ${kind} 路线不能穿过 ${other.id} 的桌面`)
        if (other === lead) assert.ok(Math.abs(pose.position[0] - (deskX + 1.83)) > .60 || Math.abs(pose.position[2] - (chairZ - .02)) > 1.33,
          `${member.id} 的 ${kind} 路线不能穿过主桌侧柜`)
      }
    }
    assert.deepEqual(frames[0].position, desk)
    assert.ok(frames.some(pose => pose.gesture === 1 && pose.bubble && !pose.walking))
    assert.ok(frames.filter(pose => pose.bubble).length * 30 >= 6970)
    assert.ok(frames.every(pose => !pose.walking || !pose.bubble))
    if (kind === 'coffee') assert.ok(frames.some(pose => pose.cup && pose.sip > .9 && pose.bubble && !pose.walking))
    else assert.ok(frames.every(pose => !pose.cup))
    if (kind === 'sofa') assert.ok(frames.some(pose => pose.seated === 1 && pose.position[1] > desk[1] && pose.bubble))
    if (kind === 'salute') assert.ok(frames.every(pose => !pose.walking && pose.position[0] === desk[0]))
    const back = sampleOfficeLeisure(cue, desk, Math.PI, .42, cue.until - 1)
    assert.ok(Math.hypot(back.position[0] - desk[0], back.position[2] - desk[2]) < .001)
    assert.ok(Math.abs(back.position[1] - desk[1]) < .001)
    assert.equal(sampleOfficeLeisure(cue, desk, Math.PI, .42, cue.until), undefined)
  }
})
