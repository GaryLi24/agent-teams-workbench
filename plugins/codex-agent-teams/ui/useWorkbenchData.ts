import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { App } from '@modelcontextprotocol/ext-apps'
import { syncHostTheme } from './theme'
import { syncReferenceContext } from './referenceContext'
import type { Snapshot } from './types'

const sessionId = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 160
const toolError = (r: Awaited<ReturnType<App['callServerTool']>>) => {
  if (r.isError) throw new Error(r.content?.filter(c => c.type === 'text').map(c => 'text' in c ? c.text : '').join('\n') || '读取失败')
}

/** 每个工作台实例只绑定一次；输入、结果或宿主身份必须明确，不猜最近会话。 */
export function useWorkbenchData(app: App, lifecycle: { visible: boolean; retained: boolean; disposed: boolean; dispose: () => void } = { visible: true, retained: true, disposed: false, dispose: () => {} }) {
  const lifecycleRef = useRef(lifecycle); lifecycleRef.current = lifecycle
  const request = useRef<AbortController>()
  const [fresh, setFresh] = useState(false)
  const [snapshot, setSnapshot] = useState<Snapshot>({})
  const [connected, setConnected] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const state = useRef({ bound: '', request: 0, fetching: 0, ready: false, active: false, revision: 0, closed: false })
  const bind = useCallback((id: unknown) => {
    const s = state.current
    if (!sessionId(id) || (s.bound && s.bound !== id)) return false
    if (!s.bound) { s.bound = id; setSnapshot({ sessionId: id }) }
    return true
  }, [])
  const accept = useCallback((value: unknown) => {
    const v = value as Snapshot, s = state.current
    if (!s.active || s.closed || !lifecycleRef.current.visible || !v || typeof v !== 'object' || !Array.isArray(v.members) || !bind(v.sessionId)) return
    // 不消费跨会话列表，无身份结果也不能清空已绑定团队。
    const { sessions: _sessions, ...team } = v
    setSnapshot(team); s.revision++; setFresh(true); setError('')
  }, [bind])
  const refresh = useCallback(async () => {
    const s = state.current, id = s.bound
    if (!s.active || s.closed || !lifecycleRef.current.visible || !s.ready || !id || s.fetching) return
    const revision = s.revision, ticket = ++s.request
    s.fetching = ticket; setBusy(true)
    const controller = new AbortController(); request.current = controller
    try {
      const r = await app.callServerTool({ name: 'get_workbench_snapshot', arguments: { sessionId: id } }, { signal: controller.signal })
      if (!s.active || s.closed || !lifecycleRef.current.visible || revision !== s.revision || id !== s.bound) return
      toolError(r); accept(r.structuredContent)
    } catch (e) { if (s.active && !s.closed && !controller.signal.aborted && revision === s.revision) setError(e instanceof Error ? e.message : String(e)) }
    finally { if (s.fetching === ticket) { s.fetching = 0; if (s.active) setBusy(false) } }
  }, [app, accept])
  useEffect(() => {
    const s = state.current
    s.active = true; s.closed = false
    app.onteardown = async () => {
      s.closed = true; s.ready = false; s.revision++; request.current?.abort(); s.fetching = 0
      app.ontoolinput = undefined; app.ontoolresult = undefined; app.onhostcontextchanged = undefined
      flushSync(() => { setFresh(false); setBusy(false); setSnapshot({ sessionId: s.bound }); lifecycleRef.current.dispose() })
      return {}
    }
    app.ontoolinput = ({ arguments: args }) => { if (!s.closed && bind(args?.sessionId) && s.ready) void refresh() }
    app.ontoolresult = r => {
      if (s.closed) return
      if (r.isError) { if (!s.bound) setError(r.content?.filter(c => c.type === 'text').map(c => 'text' in c ? c.text : '').join('\n') || '读取失败') }
      else {
        const value = r.structuredContent as Snapshot | undefined
        if (value && bind(value.sessionId)) {
          if (Array.isArray(value.members)) accept(value)
          else if (s.ready) void refresh()
        }
      }
    }
    app.onhostcontextchanged = context => { syncHostTheme(context); syncReferenceContext(app,context) }
    void app.connect().then(async () => {
      if (!s.active || s.closed) return
      s.ready = true; setConnected(true); syncHostTheme(app.getHostContext() || {}); syncReferenceContext(app,app.getHostContext() || {})
      // 仅在宿主明确支持时请求全屏；拒绝不妨碍侧栏内继续观测。
      const context = app.getHostContext()
      if (context?.availableDisplayModes?.includes('fullscreen') && context.displayMode !== 'fullscreen') {
        void app.requestDisplayMode({ mode: 'fullscreen' }).catch(() => {})
      }
      if (s.bound) { await refresh(); return }
      try {
        const r = await app.callServerTool({ name: 'get_current_team_context', arguments: {} })
        if (!s.active || s.closed || s.bound) return
        toolError(r)
        const context = r.structuredContent as { currentSessionId?: unknown; observedTeamSessionId?: unknown } | undefined
        if (bind(context?.observedTeamSessionId ?? context?.currentSessionId)) { await refresh(); return }
        setError('未收到当前对话身份，请回到本对话重新打开 Agent Teams 工作台。')
      } catch (e) { if (s.active && !s.closed && !s.bound) setError(e instanceof Error ? e.message : String(e)) }
    }).catch(e => { if (s.active && !s.closed) setError(`无法连接 Codex 面板：${e.message}`) })
    return () => { s.active = false; s.ready = false; s.closed = true; s.revision++; request.current?.abort(); app.onteardown = undefined; app.ontoolinput = undefined; app.ontoolresult = undefined; app.onhostcontextchanged = undefined; void app.close() }
  }, [app, accept, bind, refresh])
  useEffect(() => {
    if (lifecycle.visible && !lifecycle.disposed) { void refresh(); return }
    const s = state.current
    s.revision++; request.current?.abort(); s.fetching = 0; setBusy(false); setFresh(false)
  }, [lifecycle.visible, lifecycle.disposed, refresh])
  useEffect(() => {
    if (!lifecycle.retained) setSnapshot({ sessionId: state.current.bound })
  }, [lifecycle.retained])
  useEffect(() => {
    if (!connected || !lifecycle.visible || lifecycle.disposed) return
    let cancelled = false, timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      await refresh()
      if (!cancelled && !state.current.closed) timer = setTimeout(tick, 2500)
    }
    timer = setTimeout(tick, 2500)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [connected, lifecycle.visible, lifecycle.disposed, refresh])
  return { snapshot, connected, busy, error, setError, refresh, fresh }
}
