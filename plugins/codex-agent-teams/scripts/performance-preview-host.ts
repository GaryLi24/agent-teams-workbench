import { AppBridge, PostMessageTransport } from '@modelcontextprotocol/ext-apps/app-bridge'

// 隔离性能宿主：模拟多个被缓存的工作台，仅使用只读预览快照，不接入真实Agent操作。
const first = document.getElementById('workbench') as HTMLIFrameElement
const toolbar = document.createElement('section'), metrics = document.createElement('output')
toolbar.style.cssText = 'height:42px;display:flex;align-items:center;gap:8px;padding:0 12px;background:#202720;color:#eee;font:12px sans-serif'
document.body.prepend(toolbar)
const frames: HTMLIFrameElement[] = [], bridges: AppBridge[] = [], reads = [0, 0, 0], lost = [0, 0, 0]
const update = () => {
  metrics.textContent = JSON.stringify({ reads, canvases: frames.map(frame => frame.contentDocument?.querySelectorAll('canvas[data-engine]').length ?? 0), lost,
    phases: frames.map(frame => frame.contentDocument?.querySelector('[data-workbench-state]')?.getAttribute('data-workbench-state')) })
}
for (let index = 0; index < 3; index++) {
  const frame = index ? document.createElement('iframe') : first
  if (index) { frame.title = `性能工作台${index + 1}`; document.body.append(frame) }
  frame.style.height = 'calc(100vh - 42px)'; frame.style.display = index ? 'none' : 'block'; frames.push(frame)
  const bridge = new AppBridge(null, { name: '隔离性能宿主', version: '1' }, { serverTools: {} }); bridges.push(bridge)
  const snapshot = async () => ({ content: [], structuredContent: await fetch('/snapshot.json').then(response => response.json()) })
  bridge.oncalltool = async ({ name }) => {
    if (name !== 'get_workbench_snapshot' && name !== 'get_current_team_context') return { isError: true, content: [{ type: 'text', text: '隔离宿主不执行Agent操作' }] }
    reads[index]++; const result = await snapshot(); update()
    return name === 'get_workbench_snapshot' ? result : { content: [], structuredContent: { currentSessionId: result.structuredContent.sessionId } }
  }
  bridge.onrequestdisplaymode = async ({ mode }) => ({ mode })
  bridge.oninitialized = async () => {
    bridge.setHostContext({ theme: 'dark', displayMode: 'inline' })
    const result = await snapshot(); await bridge.sendToolInput({ arguments: { sessionId: result.structuredContent.sessionId } }); await bridge.sendToolResult(result)
    const seen = new WeakSet<HTMLCanvasElement>()
    new MutationObserver(() => {
      for (const canvas of frame.contentDocument?.querySelectorAll('canvas') ?? []) if (!seen.has(canvas)) {
        seen.add(canvas); canvas.addEventListener('webglcontextlost', () => { lost[index]++; update() })
      }
    }).observe(frame.contentDocument!.body, { childList: true, subtree: true })
  }
  await bridge.connect(new PostMessageTransport(frame.contentWindow!, frame.contentWindow!))
  frame.src = '/workbench.html'
  const button = document.createElement('button'); button.textContent = `工作台${index + 1}`
  button.onclick = () => { frames.forEach((frame, target) => { frame.style.display = target === index ? 'block' : 'none' }); update() }
  toolbar.append(button)
}
const close = document.createElement('button'); close.textContent = '全部关闭'
close.onclick = async () => { await Promise.all(bridges.map(bridge => bridge.teardownResource({}))); update() }
metrics.setAttribute('aria-label', '性能观测'); toolbar.append(close, metrics)
setInterval(update, 500)
