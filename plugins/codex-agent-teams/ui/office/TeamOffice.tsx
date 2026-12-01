import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Focus, Minus, Plus } from 'lucide-react'
import { Button, Tip } from '../controls'
import { status } from '../member'
import type { Member, Snapshot } from '../types'
import { OfficeScene, type OfficeCameraState } from './OfficeScene'
import type { AgentAppearance } from './AgentSymbol'
import { officeSeats, officeFixtures, type OfficeSeat } from './office-layout'
import { planMessageMotion, type MessageMotionPlan } from './message-motion'
import { planOfficeArrivals, type OfficeArrivals } from './office-motion'
import { officeState } from './state'
import { sceneCopy } from './scene-copy'
import css from './TeamOffice.module.css'

type Props = { snapshot: Snapshot; appearance: AgentAppearance; active: boolean; retained: boolean; selected: string; onMember: (member: Member) => void; onNavigate: (target: 'tasks' | 'messages' | 'activity') => void }
const emptyMembers: Member[] = []
const emptyMessages: NonNullable<Snapshot['messages']> = []
export function TeamOffice({ snapshot, appearance, active, retained, selected, onMember, onNavigate }: Props) {
  const members = snapshot.members ?? emptyMembers, messages = snapshot.messages ?? emptyMessages
  const seats = useRef(new Map<string, OfficeSeat>())
  seats.current = officeSeats(members, seats.current)
  const cameraState = useRef<OfficeCameraState>()
  const [zoom, setZoom] = useState(1), [reset, setReset] = useState(0)
  const [animated, setAnimated] = useState(false)
  const motionRef = useRef<MessageMotionPlan>(), arrivalsRef = useRef<OfficeArrivals>()
  const [motion, setMotion] = useState<MessageMotionPlan>(), [arrivals, setArrivals] = useState<OfficeArrivals>()
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setAnimated(active && !media.matches)
    sync(); media.addEventListener('change', sync); document.addEventListener('visibilitychange', sync)
    return () => { media.removeEventListener('change', sync); document.removeEventListener('visibilitychange', sync) }
  }, [active])
  useEffect(() => {
    if (!animated) { motionRef.current = undefined; setMotion(undefined); return }
    let timer: ReturnType<typeof setTimeout>
    const update = () => {
      const next = planMessageMotion(motionRef.current, messages, performance.now(), !animated)
      motionRef.current = next; setMotion(next)
      const until = Math.min(...[...next.flights.values()].map(flight => flight.until))
      if (Number.isFinite(until)) timer = setTimeout(update, Math.max(1, until - performance.now()))
    }
    update(); return () => clearTimeout(timer)
  }, [messages, animated])
  useLayoutEffect(() => {
    if (!animated) { arrivalsRef.current = undefined; setArrivals(undefined); return }
    let timer: ReturnType<typeof setTimeout>
    const update = () => {
      const next = planOfficeArrivals(arrivalsRef.current, members.map(member => ({ ...member, seat: seats.current.get(member.id)!, stationary: ['failed', 'awaiting', 'blocked', 'unknown'].includes(officeState(member)) })), performance.now(), !animated)
      arrivalsRef.current = next; setArrivals(next)
      const until = Math.min(...[...next.entries.values()].map(entry => entry.until))
      if (Number.isFinite(until)) timer = setTimeout(update, Math.max(1, until - performance.now()))
    }
    update(); return () => clearTimeout(timer)
  }, [members, animated])
  const running = members.filter(member => officeState(member) === 'running').length
  const waiting = members.filter(member => officeState(member) === 'awaiting').length
  const catLines = (theme: string) => Object.entries(sceneCopy).filter(([key]) => key.startsWith(`cat.${theme}.`)).map(([, text]) => text)
  // 使用 ID 作为渲染层通信地址，避免同名成员的信封飞错工位；名牌仍保留原生姓名。
  return <section className={css.office} data-team-office data-animated={animated} aria-label="团队办公室">
    <div className={css.summary}><button onClick={() => onNavigate('activity')}><span>执行中 <strong>{running}</strong></span><span>成员 <strong>{members.length}</strong></span>{waiting > 0 && <span>等待输入 <strong>{waiting}</strong></span>}</button><button className={css.taskCount} onClick={() => onNavigate('tasks')}><span>任务</span><strong>{snapshot.userTasks?.length ?? 0}</strong></button></div>
    <div className={css.stage} data-scene-state={!retained ? 'released' : active ? 'active' : 'paused'}>{retained && <OfficeScene
      actors={members.map(member => ({ member, seat: seats.current.get(member.id)!, state: officeState(member), role: appearance.roles.get(member.id)!, tone: appearance.tones.get(member.id), label: status(member) }))}
      flights={messages.filter(message => motion?.flights.has(message.id)).map(message => ({ id: message.id, from: message.sender, to: message.target, start: motion!.flights.get(message.id)!.until - 2400 }))}
      arrivals={arrivals?.entries} active={active} cameraState={cameraState} animated={animated && active} timeActive={active} clockLabel="系统时间"
      leisureLines={{ coffee: sceneCopy['office.leisureCoffee'], stretch: sceneCopy['office.leisureStretch'], board: sceneCopy['office.leisureBoard'], weights: sceneCopy['office.leisureWeights'], sofa: sceneCopy['office.leisureSofa'], briefing: sceneCopy['office.leisureBriefing'], window: sceneCopy['office.leisureWindow'], salute: sceneCopy['office.leisureSalute'] }}
      chatterLine={(role, phase, line) => sceneCopy[`office.chatter.${role}.${phase}${line === 1 ? 'Alt' : ''}`]}
      catLabel={sceneCopy['cat.name']} catLines={{ yarn: catLines('yarn'), lead: catLines('lead'), desk: catLines('desk'), sofa: catLines('sofa'), coffee: catLines('coffee') }}
      runLabel="执行用时" runState={running ? '执行中' : waiting ? '等待输入' : members.every(member => officeState(member) === 'unknown') ? '状态待确认' : '团队休息'} running={members.some(member => !member.stale && ['running','pendingInit','waitingApproval','waitingInput','inputRequested'].includes(member.state))} runStartedAt={snapshot.teamBusySince} runDurationMs={snapshot.lastBusyDurationMs}
      zoom={zoom} cameraReset={reset} selected={selected} onOpen={member => { const original = members.find(item => item.id === member.id); if (original) onMember(original) }} onNavigate={onNavigate}
      objects={[{ id: 'tasks', at: [officeFixtures.tasks[0], officeFixtures.tasks[1] + 1, officeFixtures.tasks[2]], label: `用户任务 ${snapshot.userTasks?.length ?? 0}` }, { id: 'messages', at: [officeFixtures.coffee[0] + .48, 2.7, -2.85], label: `通讯 ${messages.length}` }]}
      unavailable="3D 场景暂不可用，请通过团队成员入口查看记录" sceneLabel="团队办公室，点击角色查看成员详情" />}
      <div className={css.cameraControls}><Tip label="缩小"><Button variant="ghost" aria-label="缩小" disabled={zoom <= .8} onClick={() => setZoom(value => Math.max(.8, value - .2))}><Minus size={15}/></Button></Tip><Tip label="重置视角"><Button variant="ghost" aria-label="重置视角" onClick={() => { setZoom(1); setReset(value => value + 1) }}><Focus size={15}/></Button></Tip><Tip label="放大"><Button variant="ghost" aria-label="放大" disabled={zoom >= 1.8} onClick={() => setZoom(value => Math.min(1.8, value + .2))}><Plus size={15}/></Button></Tip></div>
    </div>
  </section>
}
