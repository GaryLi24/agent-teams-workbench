import { presentTeam } from './view.mjs'
import { directoryMembers } from './members.mjs'
import { TeamBrief } from './brief.mjs'

export const BASE = '/gary-agent-teams'
export const failure = error => ({ ok: false, error: { code: error.code ?? 'GARY_TEAM_BRIDGE', message: error.message ?? String(error) } })
const reject = (code, message) => { throw Object.assign(new Error(message), { code }) }
const idPattern = /^[A-Za-z0-9_-]{1,160}$/u

/** 读展示数据不激活 Agent；写任务只调用官方公开服务，保留 CAS 和原始业务错误。 */
export class TeamBridge {
  constructor(ctx) { this.ctx = ctx; this.brief = new TeamBrief(ctx) }
  // 官方团队是可选服务，不能强制 inject；仅读取当前处于 active 的实现。
  enabled() { return Boolean(this.ctx.get('agentTeams')) }
  async root(id, signal, requireTeam = true) {
    if (!idPattern.test(id ?? '')) reject('GARY_TEAM_ARGUMENT', '无效会话 ID')
    if (requireTeam && !this.enabled()) reject('GARY_TEAM_DISABLED', '当前官方团队服务不可用，请检查客户端插件运行状态。')
    using observation = await this.ctx.sessionQuery.observeSession(id, { signal, projectionMode: 'none' })
    const inspection = { meta: observation.header, events: observation.events, inheritedEventCount: observation.inheritedEventCount }
    // fork 的 parentSession 不是 ownership；origin 和 subagent/create 才是子会话事实。
    if (inspection.meta.origin === 'subagent' || inspection.events.slice(inspection.inheritedEventCount).some(event => event.type === 'subagent/descriptor')) {
      reject('TEAM_LEAD_REQUIRED', '团队操作必须使用根 Lead 会话')
    }
    return inspection
  }
  async view(id, signal) {
    const inspection = await this.root(id, signal, false)
    const baseline = await this.ctx.sessionController.projections({ sessionId: id }, signal)
    const official = this.enabled() ? baseline?.values.agentTeam : undefined
    const descendants = await this.ctx.subagents.listDescendants(id, signal)
    const members = directoryMembers(id, descendants, this.ctx.agents)
    const projection = { ...official, tasks: (official?.tasks ?? []).map(task => ({ ...task, ...(task.ownerId && !task.ownerName ? { ownerName: task.ownerId } : {}) })), members }
    const readOnly = official?.enabled !== true
    const observations = [], warnings = []
    // 每个目标只读最近 100 条消息及完整 inbox；四个一批，不启动或恢复 Agent。
    for (let offset = 0; offset < projection.members.length; offset += 4) {
      const members = projection.members.slice(offset, offset + 4).filter(member => member.phase !== 'failed' && member.subagentMode !== 'external')
      const results = await Promise.allSettled(members.map(async member => {
        const address = member.id === id ? { kind: 'session', sessionId: id }
          : { kind: 'subagent', parentSessionId: member.parentSessionId, childSessionId: member.id, mode: member.subagentMode ?? 'continuable' }
        for await (const frame of this.ctx.sessionController.follow({ address, maxMessages: 100 }, signal)) {
          if (frame.type !== 'snapshot') throw new Error('目标会话缺少消息快照')
          const ownFrom = member.id === id ? inspection.inheritedEventCount : frame.projections.values.subagent?.seq
          if (!Number.isSafeInteger(ownFrom)) throw new Error('目标会话缺少自身日志边界')
          return { sessionId: member.id, ...frame, ownFrom }
        }
        throw new Error('目标会话未返回消息快照')
      }))
      for (let i = 0; i < results.length; i++) {
        const result = results[i]
        if (result.status === 'fulfilled') observations.push(result.value)
        else { signal.throwIfAborted(); warnings.push(`${members[i].name}: ${result.reason.message}`) }
      }
    }
    return { ...presentTeam(id, projection, inspection.events.slice(inspection.inheritedEventCount), this.ctx.agents, observations),
      ...(readOnly ? { readOnly: 'automatic-subagents' } : {}),
      messagesTruncated: observations.some(value => value.hasMore), messageWarnings: warnings }
  }
  async mutate(id, operation, input, signal) {
    if (!['create', 'update', 'assign'].includes(operation)) reject('GARY_TEAM_ARGUMENT', '无效任务操作')
    await this.root(id, signal)
    if (operation === 'assign') {
      if (!input || typeof input !== 'object' || Array.isArray(input)
        || Object.keys(input).some(key => !['taskId', 'expectedRevision', 'owner'].includes(key))
        || typeof input.owner !== 'string' || !input.owner.trim()) reject('GARY_TEAM_ARGUMENT', '无效任务分配参数')
      validateTaskInput('update', { ...input, action: 'reassign' })
    } else validateTaskInput(operation, input)
    signal.throwIfAborted()
    const resolved = await this.ctx.sessionController.resolveAgent(id)
    if (resolved.error) throw Object.assign(new Error(resolved.error.message), { code: resolved.error.code })
    signal.throwIfAborted()
    const service = this.ctx.get('agentTeams')
    if (!service) reject('GARY_TEAM_DISABLED', '官方智能体团队已停用')
    if (this.ctx.subagents.rootOf(resolved.agent).id !== id) reject('TEAM_LEAD_REQUIRED', '团队写入必须由根 Lead 发起')
    // 同负责人重试不会进入官方 updateTask，也必须遵守当前会话模式。
    if (!service.isEnabled(resolved.agent)) reject('TEAM_DISABLED', '请先开启当前会话的智能体团队协作。')
    if (operation === 'assign') {
      const current = service.getTask(resolved.agent, input.taskId)
      if (current.revision !== input.expectedRevision) reject('TEAM_TASK_STALE_REVISION', '任务已变化，请刷新后重新安排。')
      if (!['pending', 'in_progress'].includes(current.status)) reject('TEAM_TASK_INVALID_TRANSITION', '仅待处理或进行中的任务可以分配。')
      const members = directoryMembers(id, await this.ctx.subagents.listDescendants(id, signal), this.ctx.agents)
      const member = members.find(member => member.name === input.owner)
      if (!member || member.phase === 'failed' || (member.role !== 'lead' && member.subagentMode !== 'continuable')) reject('TEAM_MEMBER_UNAVAILABLE', '所选 Agent 当前不可分配，请刷新后重试。')
      if (current.ownerId && current.ownerId !== member.id && this.ctx.agents.get(current.ownerId)?.status === 'running') {
        reject('TEAM_TASK_HANDOFF_REQUIRED', '原负责人仍在运行，请先在其会话完成任务交接后再转交。')
      }
      // 用户已指定负责人；直接调用官方登记，不让 Lead 模型重新调度或扩大任务范围。
      const task = current.ownerId === member.id && current.status === 'in_progress'
        ? current
        : await service.updateTask(resolved.agent, { ...input, owner: member.id, action: 'reassign' }, signal)
      return { task, member: { id: member.id, name: member.name, role: member.role, ...(member.parentSessionId ? { parentSessionId: member.parentSessionId } : {}) } }
    }
    return operation === 'create' ? await service.createTask(resolved.agent, input, signal) : await service.updateTask(resolved.agent, input, signal)
  }
}

export function validateTaskInput(operation, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) reject('GARY_TEAM_ARGUMENT', '任务参数必须是对象')
  const allowed = operation === 'create' ? ['subject', 'description', 'blockedBy', 'writeScopes']
    : ['taskId', 'expectedRevision', 'action', 'subject', 'description', 'blockedBy', 'writeScopes', 'owner']
  for (const key of Object.keys(input)) if (!allowed.includes(key)) reject('GARY_TEAM_ARGUMENT', '未知任务字段：' + key)
  for (const key of ['subject', 'description', 'owner', 'taskId']) {
    if (input[key] !== undefined && typeof input[key] !== 'string') reject('GARY_TEAM_ARGUMENT', key + ' 必须是字符串')
  }
  for (const key of ['blockedBy', 'writeScopes']) {
    if (input[key] !== undefined && (!Array.isArray(input[key]) || input[key].length > 256 || input[key].some(value => typeof value !== 'string'))) reject('GARY_TEAM_ARGUMENT', key + ' 必须是字符串数组')
  }
  if (operation === 'create' && (typeof input.subject !== 'string' || typeof input.description !== 'string')) reject('GARY_TEAM_ARGUMENT', '缺少任务标题或描述')
  if (operation === 'update' && (typeof input.taskId !== 'string' || !Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 1 || !['edit', 'set_dependencies', 'complete', 'reopen', 'reassign', 'delete'].includes(input.action))) reject('GARY_TEAM_ARGUMENT', '无效任务 ID、版本或动作')
}

export function registerBridge(ctx) {
  const bridge = new TeamBridge(ctx)
  const lifecycle = new AbortController()
  ctx.effect(() => () => lifecycle.abort(), 'Gary 团队：请求生命周期')
  ctx.effect(() => ctx.webServer.register({ kind: 'prefix', auth: 'required', path: BASE, async handler(req, res, peer) {
    const respond = (status, value) => {
      if (res.destroyed || res.writableEnded) return
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      res.end(JSON.stringify(value))
    }
    if (peer?.principal.kind !== 'owner') return respond(403, failure(Object.assign(new Error('请求需要宿主所有者权限'), { code: 'GARY_TEAM_AUTH' })))
    const url = new URL(req.url, 'http://localhost')
    const operation = url.pathname.slice(BASE.length + 1)
    if (!['status', 'view', 'create', 'update', 'assign', 'brief'].includes(operation)) return respond(404, failure(new Error('未知路由')))
    if (req.method !== (['status', 'view'].includes(operation) ? 'GET' : 'POST')) return respond(405, failure(new Error('不支持的请求方法')))
    const abort = new AbortController()
    const disconnected = () => abort.abort()
    res.once('close', disconnected)
    const signal = AbortSignal.any([abort.signal, lifecycle.signal])
    try {
      if (operation === 'status') return respond(200, { ok: true, value: { enabled: bridge.enabled() } })
      const id = url.searchParams.get('session')
      if (operation === 'view') return respond(200, { ok: true, value: await bridge.view(id, signal) })
      let size = 0
      const chunks = []
      for await (const chunk of req) {
        size += chunk.length
        if (size > 131072) return respond(413, failure(new Error('任务请求超过大小限制')))
        chunks.push(chunk)
      }
      const input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      if (operation === 'brief') {
        if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).length) reject('GARY_TEAM_ARGUMENT', '进展整理不接受客户端资料')
        const view = await bridge.view(id, signal)
        const projection = await ctx.sessionController.projections({ sessionId: id }, signal)
        return respond(200, { ok: true, value: await bridge.brief.read(id, view, projection, signal) })
      }
      const value = await bridge.mutate(id, operation, input, signal)
      respond(200, { ok: true, value })
    } catch (error) { respond(200, failure(error)) }
    finally { res.off('close', disconnected) }
  } }), 'Gary 团队：认证桥接路由')
}
