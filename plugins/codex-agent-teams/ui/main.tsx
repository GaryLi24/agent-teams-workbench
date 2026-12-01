import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@modelcontextprotocol/ext-apps'
import { AlertCircle, Maximize2, Network, RefreshCw, Users, X } from 'lucide-react'
import { TeamOffice } from './office/TeamOffice'
import { assignAgentSymbols, type AgentAppearance } from './office/AgentSymbol'
import { MemberIdentity, MemberStatus } from './office/MemberIdentity'
import { MemberSwitcher } from './office/MemberSwitcher'
import { UserTasks } from './UserTasks'
import { MemberActivity } from './MemberActivity'
import { MessageReader } from './MessageReader'
import { WorkDetails, workItems } from './WorkPlans'
import { DraftProvider } from './composer'
import { status } from './member'
import { Button, Tip, Tooltip } from './controls'
import { useWorkbenchLifecycle } from './useWorkbenchLifecycle'
import { useWorkbenchData } from './useWorkbenchData'
import type { Member } from './types'
import './style.css'
import './office/workbench.css'

const app = new App({ name: 'Codex Agent Teams', version: '1.0.0' }, { availableDisplayModes: ['inline', 'fullscreen'] })
type View = 'office' | 'tasks' | 'messages' | 'activity'
function Workbench() {
  const container = useRef<HTMLElement>(null)
  const lifecycle = useWorkbenchLifecycle(container)
  const { snapshot, connected, busy, error, setError, refresh, fresh } = useWorkbenchData(app, lifecycle)
  const [view, setView] = useState<View>('office'), [selected, setSelected] = useState('')
  const [workId, setWorkId] = useState(''), [messageId, setMessageId] = useState(''), [userTaskId, setUserTaskId] = useState(''), [currentMemberId, setCurrentMemberId] = useState('')
  const [notices, setNotices] = useState(false)
  const appearance = useRef<AgentAppearance>({ roles: new Map(), tones: new Map() }), appearanceSession = useRef(snapshot.sessionId)
  const lastTrigger = useRef<HTMLButtonElement | null>(null)
  useEffect(() => { setView('office'); setSelected(''); setWorkId(''); setMessageId(''); setNotices(false); setUserTaskId(''); setCurrentMemberId('') }, [snapshot.sessionId])
  const members = snapshot.members ?? [], member = members.find(item => item.id === selected)
  if (appearanceSession.current !== snapshot.sessionId) { appearance.current = { roles: new Map(), tones: new Map() }; appearanceSession.current = snapshot.sessionId }
  appearance.current = assignAgentSymbols(members, appearance.current)
  const item = workItems(snapshot).find(item => item.id === workId)
  const message = snapshot.messages?.find(item => item.id === messageId)
  const selectMember = useCallback((member: Member) => { if (document.activeElement instanceof HTMLButtonElement) lastTrigger.current = document.activeElement; setSelected(member.id); setCurrentMemberId(member.id); setWorkId(''); setMessageId(''); setView(current => current === 'tasks' ? 'tasks' : 'office') }, [])
  const openWork = (id: string, trigger: HTMLButtonElement) => { lastTrigger.current = trigger; setWorkId(id); setMessageId(''); setSelected('') }
  const readMessage = (id: string, trigger: HTMLButtonElement) => { lastTrigger.current = trigger; setMessageId(id); setWorkId(''); setSelected('') }
  const closeDetail = () => { setSelected(''); setWorkId(''); setMessageId(''); requestAnimationFrame(() => lastTrigger.current?.isConnected && lastTrigger.current.focus({ preventScroll: true })) }
  const navigate = (next: View) => { closeDetail(); setView(next === 'messages' ? 'tasks' : next); setNotices(false) }
  const warningCount = (snapshot.warnings?.length ?? 0) + (error ? 1 : 0)
  if (lifecycle.disposed) return <main ref={container} data-workbench-state="disposed"/>
  return <Tooltip.Provider delayDuration={300}><DraftProvider host={connected ? app : null}>
    <main ref={container} data-workbench-state={lifecycle.visible ? 'visible' : lifecycle.retained ? 'paused' : 'released'} className="office-workbench" data-team-panel onKeyDown={event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (member || item || message) closeDetail(); else if (notices) setNotices(false); else if (view === 'tasks' && userTaskId) setUserTaskId(''); else setView('office')
      event.preventDefault()
    }}>
      <TeamOffice key={snapshot.sessionId} snapshot={snapshot} appearance={appearance.current} active={lifecycle.visible && fresh} retained={lifecycle.retained && (!!snapshot.members || fresh)} selected={selected} onMember={selectMember} onNavigate={target => navigate(target)}/>
      <header className="office-hud">
        <Network size={24} aria-hidden="true"/><strong>Agent Teams</strong>
        <span className="office-connection" data-ready={connected} role="status" aria-label={connected ? '已连接' : '连接中'}/>
        <Tip label="刷新"><Button variant="ghost" aria-label="刷新" disabled={!connected || busy} onClick={() => void refresh()}><RefreshCw size={15} className={busy ? 'spin' : ''}/></Button></Tip>
        <Tip label="团队成员"><Button variant="ghost" aria-label="团队成员" aria-pressed={view === 'activity'} onClick={() => navigate(view === 'activity' ? 'office' : 'activity')}><Users size={16}/></Button></Tip>
        {warningCount > 0 && <Tip label={`${warningCount} 项观测提示`}><Button className="office-warning-button" variant="ghost" aria-label={`${warningCount} 项观测提示`} aria-expanded={notices} onClick={() => setNotices(value => !value)}><AlertCircle size={16}/></Button></Tip>}
      </header>
      <nav className="office-tabs" aria-label="工作台视图">{([['office', '办公室'], ['tasks', '任务']] as const).map(([id, label]) => <button key={id} aria-pressed={view === id} onClick={() => navigate(view === id ? 'office' : id)}>{label}</button>)}<Tip label="展开工作台"><Button variant="ghost" aria-label="展开工作台" disabled={!connected} onClick={() => void app.requestDisplayMode({ mode: 'fullscreen' }).catch(error => setError(error.message))}><Maximize2 size={15}/></Button></Tip></nav>
      {notices && <aside className="office-notices" aria-label="观测提示"><div className="office-panel-heading"><strong>观测提示</strong><Button variant="ghost" aria-label="关闭观测提示" onClick={() => setNotices(false)}><X size={16}/></Button></div>{error && <p role="alert">{error}</p>}{snapshot.warnings?.map(warning => <p key={warning}>{warning}</p>)}</aside>}
      {!snapshot.sessionId && <div className="office-binding" role="status">{connected ? '等待当前对话绑定' : '连接工作台'}</div>}
      {lifecycle.retained && <aside className="office-drawer" hidden={view === 'office'} aria-label={view === 'activity' ? '团队成员' : '任务'}>
        <div className="office-panel-heading"><strong>{view === 'activity' ? '团队成员' : '任务'}</strong><Button variant="ghost" aria-label="关闭面板" onClick={() => navigate('office')}><X size={16}/></Button></div>
        <div className="office-drawer-body">{view === 'activity' ? <div className="office-member-list">{members.map(m => <button key={m.id} onClick={() => selectMember(m)}><MemberStatus member={m}/><MemberIdentity member={m} appearance={appearance.current}/><span>{status(m)}</span></button>)}</div> : <UserTasks snapshot={snapshot} selectedId={userTaskId} onSelect={setUserTaskId} appearance={appearance.current} onMember={selectMember} onOpen={openWork} onRead={readMessage} onOpenLink={url => app.openLink({ url })}/>}</div>
      </aside>}
      {lifecycle.visible && lifecycle.retained && <MemberSwitcher members={members} currentId={currentMemberId} appearance={appearance.current} onSelect={selectMember}/>}
      <div className="office-detail-layer">
        {member && <MemberActivity key={member.id} member={member} snapshot={snapshot} onClose={closeDetail} onOpenLink={url => app.openLink({ url })}/>}
        {item && <WorkDetails item={item} snapshot={snapshot} onClose={closeDetail} onRead={readMessage} onOpenLink={url => app.openLink({ url })}/>}
        {message && <MessageReader message={message} members={members} onClose={closeDetail} onSelectMember={id => { const m = members.find(member => member.id === id); if (m) selectMember(m) }} onOpenLink={url => app.openLink({ url })}/>}
      </div>
    </main>
  </DraftProvider></Tooltip.Provider>
}
createRoot(document.getElementById('root')!).render(<Workbench/> )
