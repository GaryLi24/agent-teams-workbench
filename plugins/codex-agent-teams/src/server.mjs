import { readFile } from 'node:fs/promises'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { registerAppTool, registerAppResource, RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server'
import { z } from 'zod'
import { EventStore } from './store.mjs'
import { WorkStore } from './work.mjs'
import { CommunicationStore } from './communications.mjs'
import { TranscriptReader } from './transcripts.mjs'
import { project } from './project.mjs'
import { VERSION } from './events.mjs'
import { modelSnapshot } from './summary.mjs'

const server = new McpServer({ name: 'codex-agent-teams', version: VERSION })
const store = new EventStore(), reader = new TranscriptReader()
const work = new WorkStore()
const communications = new CommunicationStore()
const uri = 'ui://codex-agent-teams/workbench.html'
const annotations = { readOnlyHint: true, destructiveHint: false, openWorldHint: false }
const result = value => ({ content: [{ type: 'text', text: '已读取团队观测；未执行 Agent 操作。' }], structuredContent: value })
const fail = error => ({ isError: true, content: [{ type: 'text', text: `Agent Teams 操作失败：${error.message}` }] })
const currentId = (extra, allowPanel = false) => {
  // 模型调用与桌面面板工具调用携带身份的位置不同；只读取宿主明确传入的线程。
  const model = extra._meta?.['x-codex-turn-metadata']?.thread_id
  const panel = extra._meta?.thread_id
  if (model != null && panel != null && model !== panel) throw new Error('宿主对话身份冲突，请从当前对话重新打开工作台')
  const id = model ?? (allowPanel ? panel : null)
  return typeof id === 'string' && id.length > 0 && id.length <= 160 ? id : null
}
function observedRoot(events,id) {
  const parents=new Map(events.filter(e=>e.source==='hook'&&e.type==='SubagentStart'&&e.data.agentId).sort((a,b)=>a.at-b.at).map(e=>[e.data.agentId,e.sessionId]))
  const seen=new Set()
  while(parents.has(id)&&!seen.has(id)){seen.add(id);id=parents.get(id)}
  return seen.has(id)?null:id
}
async function sessions() {
  const { events, truncated } = await store.read()
  const map = new Map(), children = new Set(events.filter(e => e.type === 'SubagentStart' || e.type === 'SubagentStop').map(e => e.data.agentId))
  for (const e of events) {
    if (children.has(e.sessionId)) continue
    const old = map.get(e.sessionId)
    if (!old || e.at > old.lastAt) map.set(e.sessionId, { id: e.sessionId, cwd: e.data.cwd || old?.cwd || '', lastAt: e.at })
  }
  return { events, truncated, sessions: [...map.values()].sort((a,b) => b.lastAt - a.lastAt).slice(0, 100) }
}
async function readSnapshot(sessionId) {
  const all = await sessions()
  // 只追踪选中会话及 Hook 已明确关联的后代。
  const ids = new Set([sessionId])
  for (let i = 0; i < 8; i++) for (const e of all.events) if (ids.has(e.sessionId) && e.data.agentId) ids.add(e.data.agentId)
  const hooks = all.events.filter(e => ids.has(e.sessionId))
  const logs = await reader.collect(hooks, sessionId)
  const projected = await communications.enrich(project([...hooks, ...logs.events], sessionId)), tasks = await work.read(sessionId)
  return { ...projected, tasks, warnings: [...logs.warnings, ...(all.truncated ? ['Hook 事件超过条数或读取预算，仅展示最近事件；较早父子关联可能缺失'] : []), ...(!hooks.length ? [logs.events.some(event => event.sessionId === sessionId) ? '当前会话未收到 Hook，已使用核对身份后的只读转录；Hook 专有事件仍不可用，请检查 Hooks 信任状态。' : '该会话尚无 Hook 事件且未读到转录；请检查插件启用与 Hooks 信任状态。'] : [])] }
}
// 并发刷新串行读取增量游标，避免重复消费分块。
let queue = Promise.resolve()
function snapshot(sessionId) {
  const next = queue.then(() => readSnapshot(sessionId))
  queue = next.catch(() => {})
  return next
}
registerAppTool(server, 'open_team_workbench', {
  title: 'Agent Teams 工作台', description: '在当前对话中显示可放大的团队工作台预览，也提供右侧面板的手动入口。仅绑定当前对话的根团队；模型调用传入已核对的 sessionId，不创建或控制 Agent，不切换其他会话。',
  inputSchema: { sessionId: z.string().max(160).optional() }, annotations,
  _meta: { ui: { resourceUri: uri }, 'openai/ui': { entrypoints: [{ type: 'thread' }] } },
}, async (args, extra) => {
  try {
    const currentSessionId = currentId(extra, true)
    const root = currentSessionId ? observedRoot((await store.read()).events, currentSessionId) : null
    const id = args.sessionId || root
    if (!id) throw new Error('宿主未提供当前对话身份，请在本对话核对 sessionId 后重新打开工作台')
    if (root && root !== id) throw new Error('工作台只能绑定当前对话的根团队，不能打开其他会话')
    // 打开入口只绑定身份；执行正文由 App 另行读取，不进入模型上下文。
    return { content: [{ type: 'text', text: '工作台已绑定当前团队。' }], structuredContent: { sessionId: id, currentSessionId } }
  } catch (error) { return fail(error) }
})
server.registerTool('get_team_snapshot', {
  title: '读取团队摘要', description: '只读、有界的团队摘要；默认省略执行正文与历史。workId 只取该历史任务，messageId 只取该条通信。工作台自行加载明细，模型不必为展示调用此工具。',
  inputSchema: { sessionId: z.string().min(1).max(160), workId: z.string().min(1).max(160).optional(), messageId: z.string().min(1).max(400).optional() }, annotations,
  _meta: { ui: { visibility: ['model'] } },
}, async ({ sessionId, workId, messageId }) => { try {
  if (workId && messageId) throw new Error('workId 与 messageId 不能同时筛选')
  return result(modelSnapshot(await snapshot(sessionId), { workId, messageId }))
} catch (error) { return fail(error) } })
server.registerTool('get_workbench_snapshot', {
  title: '加载工作台观测', description: '仅供工作台读取执行明细，不向模型返回全量日志。',
  inputSchema: { sessionId: z.string().min(1).max(160) }, annotations,
  _meta: { ui: { visibility: ['app'] } },
}, async ({ sessionId }, extra) => { try {
  const id = currentId(extra, true)
  if (!id || observedRoot((await store.read()).events, id) !== sessionId) throw new Error('工作台只能读取当前对话所属团队')
  return result(await snapshot(sessionId))
} catch (error) { return fail(error) } })
server.registerTool('get_current_team_context', { title: '核对当前团队', description: '读取宿主实际提供的当前线程 ID，附原生 Hook 关联得到的候选根团队 ID。候选不是实时成员证明；无法获取当前身份时返回 null。', inputSchema: {}, annotations }, async (_args, extra) => {
  try {
    const id = currentId(extra, true)
    const root=id?observedRoot((await store.read()).events,id):null
    return { content: [{ type: 'text', text: id ? `当前线程 ID: ${id}；候选根团队: ${root||'未知'}` : '宿主没有提供当前线程 ID，无法自动核对团队。' }], structuredContent: { currentSessionId: id, observedTeamSessionId:root } }
  } catch(error){return fail(error)}
})
registerAppResource(server, 'Agent Teams 工作台', uri, { description: '团队画布、工作详情、真实计划和通讯历史' }, async () => ({ contents: [{ uri, mimeType: RESOURCE_MIME_TYPE, text: await readFile(new URL('./workbench.html', import.meta.url), 'utf8'), _meta: { ui: { csp: { connectDomains: [], resourceDomains: [] }, prefersBorder: true }, 'openai/ui': { availableDisplayModes: ['inline', 'fullscreen'], preferredDisplayMode: 'fullscreen' } } }] }))
await server.connect(new StdioServerTransport())
