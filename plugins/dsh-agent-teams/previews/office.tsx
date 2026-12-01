import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import { TeamAction, type TeamActionProps, type TeamActionInjected } from '../ui/TeamAction'
import type { TeamBriefView, TeamMemberView, TeamView } from '../ui/types'
import { zh } from '../ui/locales'
import officeTheme from '../ui/WorkbenchShell.module.css'
import { OfficeDaylightPreview } from '../ui/OfficeTime'
import { OfficeCatPreview } from '../ui/OfficeCat'
import { OfficeLeisurePreview } from '../ui/OfficeScene'
import { officeLeisureKinds } from '../ui/office-motion'
import { createHoverDismisser } from '../ui/hover-dismiss'
import { installIconSprite } from '../../../node_modules/@deepseek-ai/dsh-client-ui-theme/src/client/icon-sprite.ts'
import { OfficialComposer } from './OfficialComposer'
import './office.css'
// 预览也使用官方图标图集；不把图标缺失误当作正式客户端的样式。
installIconSprite({ effect: (effect: () => void) => effect(), on: () => {} } as never, undefined)

// 仅预览入口生成演示数据与本地操作；不读写 DSH 会话，不进入正式客户端入口。
const baseline: TeamView = {
  members: [
    { id: 'lead', name: 'lead', role: 'lead', status: 'running', description: '协调实现与核对结果', diagnostics: [] },
    { id: 'developer', name: 'developer', role: 'teammate', subagentMode: 'continuable', parentSessionId: 'lead', status: 'running', description: '实现组件', diagnostics: [] },
    { id: 'designer', name: 'designer', role: 'teammate', subagentMode: 'continuable', parentSessionId: 'lead', status: 'running', description: '调整界面与场景', diagnostics: [] },
    { id: 'reviewer', name: 'reviewer', role: 'teammate', subagentMode: 'continuable', parentSessionId: 'lead', status: 'inactive', description: '审核字段与边界', diagnostics: [] },
    { id: 'tester', name: 'tester', role: 'teammate', subagentMode: 'continuable', parentSessionId: 'lead', status: 'running', description: '验证桌面端流程', diagnostics: [] },
  ],
  tasks: [
    { id: '1', subject: '核对场景状态与官方投影', description: '运行状态和任务完成分别显示。', status: 'in_progress', ownerId: 'lead', ownerName: 'lead', revision: 1, blockedBy: [], writeScopes: [], writeScopeWarnings: [], ready: true },
    { id: '2', subject: '演示页面已实现，等待交互检查', description: '演示记录：页面实现已完成，尚待测试成员复核完整交互。此数据不来自真实会话。', status: 'in_progress', ownerId: 'developer', ownerName: 'developer', revision: 1, blockedBy: [], writeScopes: [], writeScopeWarnings: [], ready: true },
    { id: '3', subject: '调整木质材质和灯光', description: '保持相同的场景与界面语言。核对桌面端布局及真实运行状态。', status: 'in_progress', ownerId: 'designer', ownerName: 'designer', revision: 1, blockedBy: [], writeScopes: [], writeScopeWarnings: [], ready: true },
    { id: '4', subject: '核对成员身份与权限', description: '', status: 'completed', ownerId: 'reviewer', ownerName: 'reviewer', revision: 1, blockedBy: [], writeScopes: [], writeScopeWarnings: [], ready: true },
    { id: '5', subject: '验证成员对话入口', description: '保持相同的场景与界面语言。核对桌面端布局及真实运行状态。', status: 'in_progress', ownerId: 'tester', ownerName: 'tester', revision: 1, blockedBy: [], writeScopes: [], writeScopeWarnings: [], ready: true },
  ],
  messages: [
    { id: 'm1', senderName: 'lead', targetName: 'developer', sentAt: 1796112000000, status: 'delivered', content: [{ type: 'text', text: '沿用现有数据，保留成员会话与任务操作。' }] },
    { id: 'm2', senderName: 'reviewer', targetName: 'lead', sentAt: 1794974410000, status: 'recorded', content: [{ type: 'text', text: '身份与权限核对完成，场景不会改变团队开关。' }] },
    { id: 'm3', senderName: 'designer', targetName: 'developer', sentAt: 1796112020000, status: 'delivered', content: [{ type: 'text', text: '演示交接：页面已实现，请测试成员复核完整操作流程，尚未验收。' }] },
  ],
} as TeamView
function decorate(snapshot: TeamView): TeamView {
  const originals = [
    { id: 'u1', text: '把任务面板重新设计，按我交代的事情组织起来。每项都要看到进度、主控拆分和成员分工，通信也要围绕任务展示。', ids: ['1', '2', '5'] },
    { id: 'u2', text: '再补充一下：不要放编辑标题、重新分配、删除之类的管理按钮。保留原文查看入口，长中文和很长的路径也不能把窗口横向撑破。' + '接口字段及流程都要能核对。'.repeat(18), ids: [] },
    { id: 'u3', text: '调整办公室材质和灯光，保持现有风格。', ids: ['3'] },
    { id: 'u4', text: '核对成员权限和身份来源。', ids: ['4'] },
    { id: 'u5', text: previewParams.get('hover') === 'long' ? '第一条长任务悬停检查：标题、状态与进度之间移动时原文提示应持续可见。\n'.repeat(30) : '等页面验证完成之后，再整理交付包。', ids: ['6'] },
  ]
  const tasks = snapshot.tasks.length > 1 ? [...snapshot.tasks, { ...snapshot.tasks[0]!, id: '6', subject: '整理交付包', status: 'pending' as const, blockedBy: ['5'], ownerId: 'lead', ownerName: 'lead' }] : snapshot.tasks
  const instructions = originals.filter(row => row.id === 'u2' ? tasks.length > 1 : row.ids.some(id => tasks.some(task => task.id === id))).map((row, index) => {
    const children = tasks.filter(task => row.ids.includes(task.id)).map(task => ({ ...task, firstSeenAt: 1796112000000, updatedAt: 1796112060000, blocked: task.blockedBy.length > 0, confidence: 'source' as const, transitions: [{ status: 'pending' as const, time: 1796112000000 }, { status: task.status as 'pending' | 'in_progress' | 'completed', time: 1796112060000, ownerId: task.ownerId }] }))
    return { id: row.id, seq: index + 1, sentAt: 1796112000000 + index * 60000, turn: index + 1, text: row.text, textLength: row.text.length, truncated: false, attachments: 0, tasks: children,
      completion: { status: row.id === 'u4' ? 'completed' as const : row.id === 'u2' ? 'responded' as const : 'pending' as const, basis: 'tasks' as const },
      answer: row.id === 'u2' || row.id === 'u4' ? { basis: 'window' as const, status: 'replied' as const, text: row.id === 'u4' ? '**成员报告**：身份与权限已经核对。未进行实际客户端验收。' : '已按补充要求调整阅读层级，原文保留在详情，成员可以直接打开对话。', at: 1796112090000 } : undefined }
  })
  return { ...snapshot, tasks, goals: { instructions: instructions.reverse(), unattributed: [], replies: [{ id: 'late-preview', status: 'replied', text: '工作台的任务阅读结构已完成改造。成员报告代码检查通过，真实客户端验收尚待进行。', at: 1796112200000, taskIds: [] }], readability: 'full', omittedInstructions: 0, counts: { instructions: instructions.length, completed: 1 } }, messages: snapshot.messages.map(message => ({ ...message, taskIds: message.id === 'm2' ? ['4'] : ['2'] })) }
}
const solo: TeamView = { members: baseline.members.slice(0, 1), tasks: baseline.tasks.slice(0, 1), messages: [], executionStartedAt: Date.now() - 78_000 }
const officeBreak: TeamView = { ...baseline, members: baseline.members.map(member => ({ ...member, status: 'inactive' })) }
const previewParams = new URLSearchParams(location.search)
const sceneParam = previewParams.get('scene')
const previewLeisure = sceneParam === 'break' ? [...officeLeisureKinds.lead, ...officeLeisureKinds.teammate].find(kind => kind === previewParams.get('act')) : undefined
const initialScene = sceneParam === 'break' || sceneParam === 'cat' ? 'break' : sceneParam === 'work' ? 'running' : ['running','states','failed','awaiting','ended','many'].includes(sceneParam || '') ? sceneParam! : 'solo'
const t = ((key: keyof typeof zh, params: Record<string, string | number> = {}) => Object.entries(params).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), zh[key])) as TeamActionProps['t']
const demoMessages = new Map<string, string[]>()
function DemoConversation({ member }: { member: TeamMemberView }) {
  const [messages, setMessages] = useState(demoMessages.get(member.id) ?? [])
  if (member.role !== 'lead' && member.subagentMode !== 'continuable') return <p className="demo-readonly">此成员不可续作，不能追加对话。</p>
  const send = (text: string) => {
    const next = [...messages, text]
    demoMessages.set(member.id, next); setMessages(next)
  }
  return <div className="demo-conversation">
    <div className="demo-history">
      <div className="demo-user">{member.role === 'lead' ? '把工作台改造成温暖的办公室，保留清楚的任务与对话入口。' : '保留当前任务，进一步细化交互与状态反馈。'}</div>
      <div className="demo-assistant"><strong>{member.name}</strong>
        <p>{member.role === 'lead' ? '开发、设计与验证成员正在并行处理。你可以继续在这里补充目标，或点击工位查看具体成员。' : '这里展示所选成员的会话位置。正式插件使用官方历史、输入框与执行队列。'}</p>
        <div className="demo-process"><span>演示记录</span><p>{member.role === 'lead' ? '已分派办公室、界面与校验任务' : '正在处理已登记的任务'}</p></div>
      </div>
      {messages.map((message, index) => <div key={index} className="demo-user">{message}<small>本地演示，未发送给 Agent</small></div>)}
    </div>
    <OfficialComposer memberId={member.id} onSend={send} />
  </div>
}
// 直接生成首个演示快照，避免先展示单人数据再等待订阅更新。
function scenarioView(next: string): TeamView {
  if (next === 'break') return officeBreak
  if (next === 'solo') return { ...solo, executionStartedAt: Date.now() - 78_000 }
  if (next === 'empty') return { members: [], tasks: [], messages: [] }
  const members = next === 'many' ? [...baseline.members, ...Array.from({ length: 12 }, (_, i) => ({ ...baseline.members[1]!, id: `agent-${i}`, name: `developer-${i + 2}` }))] : baseline.members
  return { ...baseline,
      executionStartedAt: next === 'ended' ? undefined : Date.now() - 78_000,
      tasks: baseline.tasks.map(task => next === 'taskdone' && task.id === '2' ? { ...task, status: 'completed', revision: task.revision + 1 } : task),
      members: members.map(member => next === 'ended' || (next === 'taskdone' && member.id === 'developer') ? { ...member, status: 'inactive' } : next === 'starting' && member.id === 'developer' ? { ...member, status: 'provisioning' } : next === 'failed' && member.id === 'developer' ? { ...member, status: 'failed' } : next === 'states' && member.id === 'lead' ? { ...member, status: 'inactive' } : next === 'states' && member.id === 'tester' ? { ...member, status: 'failed' } : member) }
}
function Preview() {
  const surface = useRef<HTMLElement>(null)
  const hover = useRef<ReturnType<typeof createHoverDismisser>>()
  useEffect(() => {
    if (!surface.current) return
    const handle = createHoverDismisser(surface.current)
    hover.current = handle
    return () => { handle.dispose(); hover.current = undefined }
  }, [])
  const [view, setView] = useState(() => scenarioView(initialScene))
  const [scenario, setScenario] = useState<string>(initialScene)
  const scenarioRef = useRef(scenario); scenarioRef.current = scenario
  const [demoRun, setDemoRun] = useState(0)
  const [capture, setCapture] = useState(previewParams.get('capture') === '1')
  const [dark, setDark] = useState(true)
  const [daylightHour, setDaylightHour] = useState<number | undefined>(previewParams.has('hour') ? Number(previewParams.get('hour')) : undefined)
  const serial = useRef(3)
  const current = useRef(view); current.current = view
  const listeners = useRef(new Set<() => void>())
  useEffect(() => { for (const listener of listeners.current) listener() }, [view])
  useEffect(() => { document.body.toggleAttribute('data-ds-dark-theme', dark) }, [dark])
  const live = useMemo(() => new Map(view.members.map(member => [member.id, {
    running: member.status === 'running', completionUnread: scenario === 'ended' || (scenario === 'states' && member.id === 'lead') || (scenario === 'taskdone' && member.id === 'developer'),
    ...((scenario === 'awaiting' && member.id === 'developer') || (scenario === 'states' && member.id === 'designer') ? { pendingInteraction: { kind: 'approval' } } : {}),
  }])) as ReturnType<TeamActionProps['useSessionStatus']>, [view.members, scenario])
  const load = useCallback(async () => ({ ok: true as const, value: decorate(current.current) }), [])
  const loadBrief = useCallback(async () => {
    const snapshot = decorate(current.current)
    if (!snapshot.tasks.length) return { ok: true as const, value: null }
    const value: TeamBriefView = {
      workstreams: [
        { id: 'u1', title: '重做任务与通信工作台', instructionIds: ['u1', 'u2'], taskIds: ['1', '2', '5'], messageIds: ['m1', 'm3'], replyIds: ['late-preview'], now: '任务列表已实现，正在复核状态和完整操作流程。', done: null, blocker: null, next: '完成页面复核后整理安装包。', evidence: ['instruction:u1', 'task:2'] },
        { id: 'u3', title: '调整办公室材质与灯光', instructionIds: ['u3'], taskIds: ['3'], messageIds: [], now: '设计成员正在调整光照和灰绿材质。', done: null, blocker: null, next: null, evidence: ['instruction:u3'] },
        { id: 'u4', title: '核对成员身份与权限', instructionIds: ['u4'], taskIds: ['4'], messageIds: ['m2'], now: null, done: '成员报告身份与权限核对完成。', blocker: null, next: null, evidence: ['instruction:u4'] },
        { id: 'u5', title: '整理交付安装包', instructionIds: ['u5'], taskIds: ['6'], messageIds: [], now: null, done: null, blocker: '等待完整操作流程验证。', next: null, evidence: ['instruction:u5'] },
      ].filter(row => snapshot.goals!.instructions.some(goal => goal.id === row.id)),
      headline: '把团队工作台改造成办公室', now: ({ break: '成员都在待命，任务与通讯记录保持不变。', starting: '开发成员正在启动，其他成员继续处理任务。', awaiting: '开发成员在等待审批，其他成员继续执行。', failed: '开发成员执行失败，需要查看错误并决定下一步。', taskdone: '开发任务已登记完成，开发成员本轮结束；其他成员仍在执行。', ended: '所有成员本轮已结束，仍有任务登记为进行中，需要核对任务记录。', states: '主控本轮结束；开发执行中，设计等待审批，审核未运行，测试失败。' } as Record<string, string>)[scenarioRef.current] ?? (snapshot.members.length === 1 ? '主控正在独立处理目标，尚未创建子成员。' : '主控与已加入的成员并行推进工作。'),
      done: snapshot.members.length === 1 ? null : '成员汇报仅代表其登记进展，仍需核对。', blocker: null, next: '验证页面实际操作，再核对整体交付。', evidence: snapshot.tasks.map(task => `task:${task.id}`),
      tasks: snapshot.tasks.map(task => ({ id: task.id, title: ({ '1': '核对团队的真实进度', '2': '实现公开演示页面', '3': '打磨办公室与界面', '4': '核对权限与身份', '5': '验证成员对话入口', '6': '整理交付安装包' } as Record<string, string>)[task.id] ?? '处理新增任务', now: task.id === '2' ? task.status === 'completed' ? '页面实现任务已登记完成；其他成员继续各自的任务。' : '演示页面已实现，等待测试复核；任务仍登记为进行中。' : task.id === '5' ? '正在检查页面上的完整操作流程。' : task.description || '成员报告权限核对完成。', done: null, blocker: null, next: task.id === '2' && task.status !== 'completed' ? '由测试成员复核页面流程。' : null, evidence: [`task:${task.id}`] })),
      messages: snapshot.messages.map(message => ({ id: message.id, dialogue: message.id === 'm3' ? '页面实现已交接，请再复核完整操作流程，目前还不能算验收完成。' : message.id === 'm2' ? '身份和权限已经核对完了，场景不会改变团队开关。' : message.id === 'm1' ? '请沿用现有数据，保留成员对话和任务操作。' : null, kind: message.id === 'm3' ? 'handoff' : 'progress', evidence: [`message:${message.id}`] })),
      generatedAt: Date.now(), sourceKey: 'explicit-local-demo', model: '演示摘要（未调用模型）', stale: false, sourceTasks: snapshot.tasks.map(task => ({ id: task.id, revision: task.revision })), sourceMessages: snapshot.messages.map(message => message.id), omittedTasks: 0, omittedMessages: 0,
    }
    return { ok: true as const, value }
  }, [scenario])
  const subscribeView = useCallback((_id: unknown, listener: () => void) => { listeners.current.add(listener); return () => { listeners.current.delete(listener) } }, [])
  const actions = useMemo(() => ({
    dismissHover: () => { hover.current?.close() },
    createTask: async (_session, input) => {
      const task = { ...baseline.tasks[0]!, ...input, id: `demo-${Date.now()}`, ownerId: undefined, ownerName: undefined, status: 'pending' as const, revision: 1 }
      setView(state => ({ ...state, tasks: [...state.tasks, task] }))
      return { ok: true, value: { ok: true, value: task } }
    },
    updateTask: async (_session, input) => {
      const original = current.current.tasks.find(task => task.id === input.taskId)!
      const task = { ...original, ...input, status: input.action === 'delete' ? 'deleted' : input.action === 'complete' ? 'completed' : input.action === 'reopen' ? 'pending' : original.status, revision: original.revision + 1 }
      setView(state => ({ ...state, tasks: state.tasks.map(item => item.id === task.id ? task : item) }))
      return { ok: true, value: { ok: true, value: task } }
    },
    requestAssignment: async (_session, input) => {
      const original = current.current.tasks.find(task => task.id === input.taskId)!
      const owner = current.current.members.find(member => member.name === input.owner)!
      const task = { ...original, ownerId: owner.id, ownerName: owner.name, revision: original.revision + 1 }
      setView(state => ({ ...state, tasks: state.tasks.map(item => item.id === task.id ? task : item) }))
      return { ok: true, value: { accepted: true, task } }
    },
    renderConversation: (member) => <DemoConversation key={member.id} member={member} />,
  }) as Pick<TeamActionInjected, 'createTask' | 'updateTask' | 'requestAssignment' | 'renderConversation' | 'dismissHover'>, [])
  const switchScenario = (next: string) => {
    setScenario(next)
    if (next === 'solo') setDemoRun(value => value + 1)
    setView(scenarioView(next))
  }
  const recruit = () => {
    const member = baseline.members.find(member => !current.current.members.some(present => present.id === member.id))
    if (!member) return
    setView(state => ({ ...state, members: [...state.members, member], tasks: [...state.tasks, ...baseline.tasks.filter(task => task.ownerId === member.id)] }))
  }
  const emit = () => {
    const id = ++serial.current
    const packet = [
      { senderName: 'lead', targetName: 'developer', text: '主控请开发优先处理任务面板，保留已有输入和草稿。' },
      { senderName: 'developer', targetName: 'lead', text: '开发向主控汇报：任务面板已调整，接下来核对状态切换。' },
      { senderName: 'designer', targetName: 'developer', text: '设计向开发交接：沿用灰绿面板材质，保持正文易读。' },
    ][(id - 4) % 3]!
    setView(state => ({ ...state, messages: [...state.messages, { ...baseline.messages[0]!, ...packet, id: `m${id}`, sentAt: Date.now(), content: [{ type: 'text', text: packet.text }] }] }))
  }
  return <main ref={surface} className="preview" data-capture={capture || undefined} data-ds-dark-theme={dark ? 'true' : undefined}>
    <div className="preview-body">
      <OfficeLeisurePreview.Provider value={previewLeisure}><OfficeCatPreview.Provider value={sceneParam === 'cat'}><OfficeDaylightPreview.Provider value={daylightHour}><TeamAction key={demoRun} {...actions} sessionId={'lead' as TeamActionProps['sessionId']} useTabInfo={(() => ({ tab: { visible: true } })) as TeamActionProps['useTabInfo']}
        useSessionStatus={selector => selector(live!)} load={load} loadBrief={loadBrief} subscribeView={subscribeView} t={t} /></OfficeDaylightPreview.Provider></OfficeCatPreview.Provider></OfficeLeisurePreview.Provider>
    </div>
    <details className="preview-controls">
      <summary>演示 · 未连接 DSH</summary>
      <div className={`preview-control-panel ${officeTheme.palette}`}>
        <strong>演示设置</strong>
        <nav className="preview-tools" aria-label="演示场景">
          {([['solo', '单人起步'], ['running', '并行执行'], ['starting', '成员启动中'], ['awaiting', '等待审批'], ['taskdone', '任务完成'], ['ended', '本轮结束'], ['failed', '成员失败'], ['many', '多人团队'], ['empty', '暂无成员'], ['states', '状态对照']] as const).map(([key, name]) => <Button key={key} size="sm" variant={scenario === key ? 'primary' : 'outline'} aria-pressed={scenario === key} onClick={() => switchScenario(key)}>{name}</Button>)}
        </nav>
        <nav className="preview-times" aria-label="演示光照">
          {([[undefined, '系统时间'], [7, '清晨'], [12, '白天'], [18, '傍晚'], [23, '夜间']] as const).map(([hour, name]) => <Button key={name} size="sm" variant={daylightHour === hour ? 'primary' : 'outline'} aria-pressed={daylightHour === hour} onClick={() => setDaylightHour(hour)}>{name}</Button>)}
        </nav>
        <footer>
          <Button size="sm" variant="primary" disabled={view.members.length === 0 || baseline.members.every(member => view.members.some(present => present.id === member.id))} onClick={recruit}>新增成员</Button>
          <Button size="sm" variant="outline" onClick={() => setDark(value => !value)}>{dark ? '浅色主题' : '深色主题'}</Button>
          <Button size="sm" variant="outline" disabled={!view.members.some(member => member.name === 'developer')} onClick={emit}>演示消息</Button>
          <Button size="sm" variant="outline" onClick={() => setCapture(true)}>隐藏预览控件</Button>
        </footer>
      </div>
    </details>
  </main>
}
createRoot(document.getElementById('root')!).render(<Preview />)
