import { mkdir, readFile, rename, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { dataDirectory } from './store.mjs'
import { key } from './events.mjs'

export const requestLabels = { create: '新增任务', transfer: '转交任务', amend: '修改要求', verify: '请求验证' }

/** 请求接入只返回决策所需事实，避免每次把全部通讯、执行输出和已结束报告交给模型。 */
export function planRequestContext(snapshot, requestId) {
  const request = snapshot.requests.find(row => row.id === requestId)
  if (!request) throw new Error('请求不存在或不属于当前团队')
  return dispatchContext(snapshot, request)
}

/** 普通聊天追加任务同样可精简读取；不把未发送草稿带入接单上下文。 */
export function dispatchContext(snapshot, request) {
  const select = (value, fields) => Object.fromEntries(fields.filter(field => value[field] !== undefined).map(field => [field, value[field]]))
  return {
    sessionId: snapshot.sessionId, observedAt: snapshot.observedAt,
    contextKind: request ? 'plan-request' : 'dispatch', requests: request ? [request] : [],
    members: snapshot.members.map(member => select(member, ['id','parentId','name','path','role','state','stale','lastAt'])),
    tasks: snapshot.tasks.map(task => task.id === request?.input.taskId ? task : {
      ...select(task, ['id','revision','requirementsRevision','ownerId','title','status','blockers','coordination','orchestration','acceptanceStatus','reviewRequired']),
      ...(task.executionClaim ? { executionClaim: select(task.executionClaim, ['ownerId','requirementsRevision','resources','at']) } : {}),
    }),
    warnings: snapshot.warnings,
    omitted: { messages: snapshot.messages?.length ?? 0, plans: snapshot.plans?.length ?? 0, history: snapshot.history?.length ?? 0 },
  }
}

/** 草稿和主控回执单独保存；存储草稿不授予执行权限，不改变任务。 */
export class RequestStore {
  constructor(directory = dataDirectory()) { this.directory = join(directory, 'requests') }
  path(sessionId) { return join(this.directory, `${key(sessionId)}.json`) }
  async read(sessionId) {
    try {
      const data = JSON.parse(await readFile(this.path(sessionId), 'utf8'))
      if (data.sessionId !== sessionId || !Array.isArray(data.requests)) throw new Error('请求记录身份或格式不一致')
      return data.requests
    } catch (error) { if (error.code === 'ENOENT') return []; throw error }
  }
  async mutate(sessionId, change) {
    await mkdir(this.directory, { recursive: true, mode: 0o700 })
    const path = this.path(sessionId), lock = `${path}.lock`, temporary = `${path}.${randomUUID()}.tmp`
    try { await mkdir(lock, { mode: 0o700 }) }
    catch (error) { if (error.code === 'EEXIST') throw new Error('请求记录正在写入，请稍后重试'); throw error }
    try {
      const rows = await this.read(sessionId), value = change(rows)
      await writeFile(temporary, JSON.stringify({ sessionId, requests: rows }), { mode: 0o600 })
      await rename(temporary, path)
      return value
    } finally { await rm(temporary, { force: true }); await rm(lock, { recursive: true, force: true }) }
  }
  async prepare(sessionId, input, snapshot) {
    return this.mutate(sessionId, rows => {
      const old = rows.find(row => row.id === input.id)
      if (old) {
        if (JSON.stringify(old.input) !== JSON.stringify(input)) throw new Error('同一请求 ID 的内容不允许改变，请创建新请求')
        return old
      }
      if (rows.length >= 200) throw new Error('本团队已达到 200 条请求记录上限，本次未写入')
      if (!requestLabels[input.kind]) throw new Error('请求类型无效')
      if (input.ownerId && !snapshot.members.some(member => member.id === input.ownerId)) throw new Error('指定负责人不在已观测团队中，请刷新后重试')
      let task
      if (input.kind === 'create') {
        if (!input.title?.trim() || !input.instructions?.trim()) throw new Error('请填写任务名称和任务要求')
        if (input.taskId || input.expectedRevision !== undefined) throw new Error('新增请求不能引用已有任务版本')
      } else {
        task = snapshot.tasks.find(task => task.id === input.taskId)
        if (!task) throw new Error('任务已不存在，请刷新后重试')
        if (task.revision !== input.expectedRevision) throw new Error(`任务已更新到版本 ${task.revision}，请关闭表单后重新打开`)
        if (input.kind === 'transfer' && (!input.ownerId || input.ownerId === task.ownerId)) throw new Error('请选择不同的接手负责人')
        if (input.kind === 'amend' && !input.instructions?.trim()) throw new Error('请填写需要修改的要求')
      }
      const row = { id: input.id, sessionId, input, title: task?.title || input.title, ...(task ? { fromOwnerId: task.ownerId } : { existingTaskIds: snapshot.tasks.map(task => task.id) }), state: 'prepared', createdAt: Date.now(), updatedAt: Date.now() }
      rows.push(row)
      return row
    })
  }
  async acknowledge(sessionId, input, snapshot) {
    return this.mutate(sessionId, rows => {
      const row = rows.find(row => row.id === input.requestId)
      if (!row) throw new Error('请求不存在或不属于当前团队')
      if (row.state === input.state && row.note === input.note && row.taskId === input.taskId && row.taskRevision === input.taskRevision) return row
      if (['applied', 'rejected'].includes(row.state)) throw new Error('该请求已有最终回执，不能覆盖；后续调整请创建新请求')
      if (input.state === 'applied') {
        const task = snapshot.tasks.find(task => task.id === input.taskId)
        if (!task || task.revision !== input.taskRevision) throw new Error('回执必须关联当前真实任务和最新版本')
        const request = row.input
        if (request.kind !== 'create' && (task.id !== request.taskId || task.revision <= request.expectedRevision)) throw new Error('任务尚未产生请求之后的新版本，不能登记已更新')
        if (task.updatedAt < row.createdAt) throw new Error('不能关联请求之前的任务记录')
        if (request.kind === 'create' && row.existingTaskIds?.includes(task.id)) throw new Error('新增请求不能关联已有任务的更新版本')
        if (request.kind === 'create' && task.title !== request.title) throw new Error('新增任务名称与请求不一致')
        if (request.ownerId && ['create', 'transfer'].includes(request.kind) && task.ownerId !== request.ownerId) throw new Error('任务负责人尚未符合用户指定安排')
        if (request.kind === 'verify' && (task.acceptanceRevision !== task.revision || !['passed', 'failed', 'not_applicable'].includes(task.acceptanceStatus))) throw new Error('任务尚未登记当前版本的独立验收结论')
      } else if (input.taskId || input.taskRevision !== undefined) throw new Error('接手或未采纳回执不能冒充任务更新')
      Object.assign(row, { state: input.state, note: input.note, taskId: input.taskId, taskRevision: input.taskRevision, updatedAt: Date.now(), acknowledgedBy: sessionId })
      return row
    })
  }
}

/** 原生草稿中保留全部请求内容；主控必须以用户实际发送的消息作为授权来源。 */
export function requestDraft(request) {
  return `\n请处理本对话的计划请求「${requestLabels[request.input.kind]}」。\n团队 ID：${request.sessionId}\n请求 ID：${request.id}\n请求内容（按字段理解）：\n${JSON.stringify(request.input, null, 2)}\n先用 get_team_snapshot({sessionId,requestId}) 读取该请求的精简资料，并按宿主原生列表核对接手成员；在深入调查或读业务源码前完成负责人选择、必要登记与实际派发。耗时审查、实现和验证交给合适成员；只有一句解释或极小纠正等可立即答复的工作由主控处理，用户明确要求主控独立时遵从。快速安排无需单独登记 started，落实后用 acknowledge_plan_request 的 applied 关联真实任务和最新 revision；受阻且需要持续处理时可用 started，无法采纳用 rejected 说明原因。转交须核对原负责人交接和接手方，修改记录不代表已派发或已承接。指定负责人不可用时报告原因，不静默换人。\n`
}
