import { createHash, randomUUID } from 'node:crypto'

export const VERSION = '1.0.0'
export const TRANSCRIPT_VERSION = '0.162.0-alpha.17.2'
// 执行事件只接纳已核对版本；身份元信息独立读取，未知版本状态仍以 Hooks 为准。
export const TRANSCRIPT_VERSIONS = Object.freeze([TRANSCRIPT_VERSION, '0.163.0-alpha.11.2', '0.171.0-alpha.13.2'])
export const clip = (value, max = 12000) => typeof value === 'string' ? value.slice(0, max) : ''
/** 当前限定转录版本的协作参数可能是 Fernet 密文；不解密或冒充可读原文。 */
export function communicationText(value) {
  if (typeof value === 'string' && /^gAAAA[A-Za-z0-9_-]{75,}={0,2}$/u.test(value)) return { text: '', unavailableReason: 'encrypted', truncated: false }
  return { text: clip(value), truncated: typeof value === 'string' && value.length > 12000 }
}
export const key = value => createHash('sha256').update(value).digest('hex').slice(0, 32)
const names = new Set(['spawn_agent', 'send_message', 'followup_task', 'interrupt_agent', 'list_agents', 'send_input', 'resume_agent', 'close_agent', 'wait', 'wait_agent', 'update_plan', 'request_user_input', 'request_user_input_async'])
export const toolName = value => {
  const raw = String(value ?? '').replace(/^collaboration[./]/u, '')
  // 当前公开 Hook 的原生协作名称也可能无分隔符；仅识别明确的工具集合。
  return raw.startsWith('collaboration') && names.has(raw.slice('collaboration'.length)) ? raw.slice('collaboration'.length) : raw
}
export const isTeamTool = name => names.has(toolName(name))
export function object(value) {
  if (typeof value === 'string') { try { return object(JSON.parse(value)) } catch { return {} } }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}
export function toolOutput(value) {
  const result = object(value)
  if (Array.isArray(result.content)) {
    const text = result.content.filter(item => item.type === 'text').map(item => item.text).join('\n')
    const parsed = object(text)
    return Object.keys(parsed).length ? parsed : { text: clip(text) }
  }
  return typeof value === 'string' && !Object.keys(result).length ? { text: clip(value) } : result
}

const activityTools = new Set(['exec_command', 'write_stdin', 'shell', 'read_file', 'write_file', 'apply_patch', 'read_mcp_resource'])
export const isActivityTool = name => activityTools.has(toolName(name).replace(/^functions\./u, ''))
/** 只保留允许工具的有界摘要；未知工具、文件正文与隐藏推理不进入缓存。 */
export function activityData(name, input, output) {
  const data = {}, redact = value => value.replace(/(["']?(?:token|secret|password|api[_-]?key|authorization)["']?\s*[:=]\s*)(?:"[^"\n]*"|'[^'\n]*'|[^\s,;]+)/giu, '$1[已隐藏]').replace(/\bBearer\s+[^\s"']+/giu, 'Bearer [已隐藏]')
  const bounded = (value, max) => {
    const body = communicationText(value)
    if (body.unavailableReason) { data.unavailableReason = body.unavailableReason; return '' }
    const safe = redact(typeof value === 'string' ? value : '')
    if (safe.length > max) data.truncated = true
    return safe.slice(0, max)
  }
  if (input !== undefined && isActivityTool(name)) {
    const args = object(input), tool = toolName(name).replace(/^functions\./u, '')
    const field = ['exec_command', 'shell'].includes(tool) ? 'cmd' : ['read_file', 'write_file', 'apply_patch'].includes(tool) ? 'path' : tool === 'read_mcp_resource' ? 'uri' : ''
    const value = field === 'cmd' ? args.cmd ?? args.command : field === 'path' ? args.path ?? args.file_path : args[field]
    if (typeof value === 'string') data.input = { [field]: bounded(value, 2000) }
    if (typeof input === 'string' && communicationText(input).unavailableReason) data.unavailableReason = 'encrypted'
  }
  if (output !== undefined) {
    const result = toolOutput(output), safe = {}
    if (typeof result.isError === 'boolean') safe.isError = result.isError
    if (typeof result.exit_code === 'number') safe.exit_code = result.exit_code
    if (result.error) safe.isError = true
    if (isActivityTool(name)) {
      const raw = object(output)
      const value = raw.output ?? raw.text ?? (Array.isArray(raw.content) ? raw.content.filter(item => item.type === 'text').map(item => item.text).join('\n') : typeof output === 'string' && !Object.keys(raw).length ? output : undefined)
      if (typeof value === 'string') safe.text = bounded(value, 12000)
    }
    data.output = safe
  }
  return data
}

/** 协作参数沿用通信契约；其他工具仅保存允许名单的脱敏有界摘要。 */
export function hookEvent(input) {
  if (!input.session_id || !input.hook_event_name) throw new Error('Hook 缺少 session_id 或 hook_event_name')
  const name = toolName(input.tool_name)
  const type = input.hook_event_name
  const id = input.tool_use_id ? key(`${input.session_id}:${input.turn_id}:${type}:${input.tool_use_id}`) : randomUUID()
  return {
    id: `hook:${id}`, at: Date.now(), source: 'hook', sessionId: clip(input.session_id, 160),
    turnId: clip(input.turn_id, 160), type,
    data: {
      cwd: clip(input.cwd, 2000), model: clip(input.model, 160),
      transcriptPath: clip(input.transcript_path, 3000),
      agentTranscriptPath: clip(input.agent_transcript_path, 3000),
      agentId: clip(input.agent_id, 160), agentType: clip(input.agent_type, 160),
      source: clip(input.source, 100), ...communicationText(input.last_assistant_message),
      tool: name, callId: clip(input.tool_use_id, 160),
      ...(isTeamTool(name) ? { input: object(input.tool_input), output: toolOutput(input.tool_response) } : activityData(name, input.tool_input, input.tool_response)),
    },
  }
}

/** 已核对版本的只读转录适配；未知记录不推导状态。 */
export function transcriptEvents(row, sessionId, outputTool) {
  const p = row.payload ?? {}
  const at = Date.parse(row.timestamp) || 0
  const base = { id: `log:${sessionId}:${row.ordinal ?? key(JSON.stringify(row))}`, at, source: 'transcript', sessionId, turnId: p.turn_id ?? '' }
  const event = (type, data = {}) => [{ ...base, type, data }]
  if (row.type === 'session_meta') return event('metadata', {
    id: p.id, version: clip(p.cli_version, 160), cwd: clip(p.cwd, 2000), name: clip(p.agent_nickname, 160),
    role: clip(p.agent_role, 160), parentId: clip(p.source?.subagent?.thread_spawn?.parent_thread_id, 160),
    path: typeof p.agent_path === 'string' && p.agent_path.length <= 1000 && /^\/root(?:\/[a-z0-9_]+)*$/u.test(p.agent_path) ? p.agent_path : '',
  })
  if (row.type === 'event_msg') {
    if (p.type === 'user_message' && typeof p.message === 'string') return event('user.message', { messageId: p.id || base.id, ...communicationText(p.message), attachments: (p.images?.length || 0) + (p.local_images?.length || 0) })
    if (p.type === 'task_started') return event('turn.started')
    if (p.type === 'task_complete') return event('turn.completed', communicationText(p.last_agent_message))
    if (p.type === 'turn_aborted') return event('turn.interrupted')
    if (p.type === 'error') return event('turn.error', { text: clip(p.message) })
    if (p.type === 'item_completed' && p.item?.type === 'SubAgentActivity') {
      return event('agent.activity', { kind: p.item.kind, agentId: p.item.agent_thread_id, path: p.item.agent_path, callId: p.item.id })
    }
    if (p.type === 'item_completed' && p.item?.type === 'UserMessage') {
      const item = p.item, content = Array.isArray(item.content) ? item.content : []
      return event('user.message', { messageId: item.id || base.id, ...communicationText(content.filter(part => part.type === 'text').map(part => part.text).join('\n')), attachments: content.filter(part => ['image', 'local_image', 'file'].includes(part.type)).length })
    }
    if (p.type === 'item_completed' && p.item?.type === 'CollabAgentToolCall') return event('collab.item', p.item)
    if (p.type === 'item_completed' && p.item?.type === 'AgentMessage') {
      const item = p.item, text = (Array.isArray(item.content) ? item.content : []).filter(part => part.type === 'Text').map(part => part.text).join('\n')
      if (text) return event(item.phase === 'final_answer' ? 'assistant.final' : 'assistant.commentary', communicationText(text))
    }
    if (p.type === 'item_completed' && p.item?.type === 'CommandExecution') {
      const item = p.item, common = {tool:'exec_command',callId:item.id}
      const command = Array.isArray(item.command) && item.command.every(part => typeof part === 'string') ? JSON.stringify(item.command) : item.command
      return [{...base,id:base.id+':0',at:p.started_at_ms ?? at,type:'tool.activity',data:{...common,...activityData('exec_command',{cmd:command})}}, {...base,id:base.id+':1',at:p.completed_at_ms ?? at,type:'tool.output',data:{...common,...activityData('exec_command',undefined,{output:item.aggregated_output,exit_code:item.exit_code,isError:item.status==='failed'})}}]
    }
    if (p.type === 'item_completed' && p.item?.type === 'FileChange') {
      const item = p.item, common = {tool:'apply_patch',callId:item.id}
      const allPaths = Object.keys(object(item.changes)), paths = allPaths.slice(0, 50).join('\n')
      return [{...base,id:base.id+':0',type:'tool.activity',data:{...common,...activityData('apply_patch',{path:paths}),...(allPaths.length>50?{truncated:true}:{})}}, {...base,id:base.id+':1',type:'tool.output',data:{...common,...activityData('apply_patch',undefined,{isError:item.status==='failed'})}}]
    }
  }
  if (row.type === 'response_item' && ['function_call', 'custom_tool_call'].includes(p.type)) {
    return isTeamTool(p.name)
      ? event('tool.started', { tool: toolName(p.name), callId: p.call_id, input: object(p.arguments) })
      : event('tool.activity', { tool: toolName(p.name), callId: p.call_id, ...activityData(p.name, p.arguments ?? p.input) })
  }
  if (row.type === 'response_item' && ['function_call_output', 'custom_tool_call_output'].includes(p.type)) {
    return event('tool.output', { callId: p.call_id, ...(outputTool && !isTeamTool(outputTool) ? activityData(outputTool, undefined, p.output) : { output: toolOutput(p.output) }) })
  }
  if (row.type === 'response_item' && p.type === 'message' && p.role === 'assistant') {
    const content = Array.isArray(p.content) ? p.content.filter(item => item?.type === 'output_text' || item?.type === 'text').map(item => item.text).filter(Boolean).join('\n') : ''
    if (!content) return []
    const phase = p.phase === 'final_answer' || p.phase === 'final' ? 'final' : 'commentary'
    return event(`assistant.${phase}`, { ...communicationText(content) })
  }
  return []
}
