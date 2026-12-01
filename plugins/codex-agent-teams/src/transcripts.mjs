import { open, realpath, readdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, relative, isAbsolute } from 'node:path'
import { BoundedCache } from './cache.mjs'
import { TRANSCRIPT_VERSIONS, transcriptEvents } from './events.mjs'

/** 只读当前已绑定线程及明确关联的子线程；不扫描其他聊天正文。 */
export class TranscriptReader {
  constructor(roots = [join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'sessions'), join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'archived_sessions')]) {
    this.roots = roots; this.cache = new BoundedCache({ maxEntries: 32, maxBytes: 32 * 1024 * 1024 }); this.warnings = new Set()
  }
  async locate(id, directories, preferred = []) {
    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/u.test(id ?? '')) return null
    const folders = [...preferred]
    // Codex 当前使用 UUIDv7；时间只用于缩小文件名查找范围，身份仍由 session_meta 核对。
    if (id[14] === '7') {
      const created = Number.parseInt(id.replaceAll('-', '').slice(0, 12), 16)
      for (const offset of [0, -1, 1]) {
        const day = new Date(created + offset * 86400000).toISOString().slice(0, 10).replaceAll('-', '/')
        for (const root of this.roots) folders.push(join(root, day))
      }
    }
    // archived_sessions 以及显式测试根目录可能直接包含文件。
    folders.push(...this.roots)
    for (const folder of new Set(folders)) {
      let files = directories.get(folder)
      if (!files) {
        try { files = await readdir(folder) }
        catch (error) { if (!['ENOENT', 'ENOTDIR'].includes(error.code)) this.warnings.add(`转录目录暂不可读：${error.code || '未知错误'}`); files = [] }
        directories.set(folder, files)
      }
      const matches = files.filter(file => file.startsWith('rollout-') && file.endsWith(`-${id}.jsonl`))
      if (matches.length > 1) { this.warnings.add('同一线程存在多个候选转录，未猜选文件'); return null }
      if (matches.length === 1) return join(folder, matches[0])
    }
    return null
  }
  async allowed(path) {
    const resolved = await realpath(path)
    const permitted = await Promise.all(this.roots.map(async root => { try { return await realpath(root) } catch { return root } }))
    if (!permitted.some(root => { const rest = relative(root, resolved); return rest && !rest.startsWith('..') && !isAbsolute(rest) }) || !resolved.endsWith('.jsonl')) {
      throw new Error('转录路径不在 Codex sessions 或 archived_sessions 内')
    }
    return resolved
  }
  async read(path, expectedId) {
    const expectedIds = new Set(Array.isArray(expectedId) ? expectedId : [expectedId])
    try {
      path = await this.allowed(path)
      const info = await stat(path)
      let state = this.cache.get(path)
      if (!state || info.size < state.offset || state.ino !== info.ino) state = { offset: 0, tail: '', events: [], version: '', id: '', blocked: false, ino: info.ino, calls: new Map(), turnId: '', tailBytes: 0, skipping: false, skipped: 0 }
      if (state.id && !expectedIds.has(state.id)) throw new Error('转录线程 ID 与已绑定身份不一致')
      if (state.blocked) { this.warnings.add(state.reason); return state.events }
      if (info.size > state.offset) {
        const fd = await open(path, 'r')
        try {
          // 有界分块读取，不把大聊天一次性装入内存；每次快照最多追赶 16 MiB。
          let budget = 16 * 1024 * 1024
          while (state.offset < info.size && budget > 0) {
            const size = Math.min(256 * 1024, info.size - state.offset, budget)
            const buffer = Buffer.alloc(size)
            const { bytesRead } = await fd.read(buffer, 0, size, state.offset)
            if (!bytesRead) break
            state.offset += bytesRead; budget -= bytesRead
            // Buffer 字节边界用 StringDecoder，避免中文在分块处损坏。
            state.decoder ??= new (await import('node:string_decoder')).StringDecoder('utf8')
            const fragments = state.decoder.write(buffer.subarray(0, bytesRead)).split('\n'), lines = []
            for (let index = 0; index < fragments.length; index++) {
              const fragment = fragments[index]
              if (!state.skipping) {
                const bytes = Buffer.byteLength(fragment)
                if (state.tailBytes + bytes > 4 * 1024 * 1024) {
                  // 仅丢弃该行正文，继续寻找换行；不扩大内存预算或让整个团队消失。
                  state.tail = ''; state.tailBytes = 0; state.skipping = true; state.skipped++
                  // 缺口可能包含轮次上下文，后续事件等待新的明确来源，不能沿用旧轮次猜配。
                  state.turnId = ''
                  if (!state.id) {
                    state.blocked = true; state.reason = '首条转录身份元信息超过读取上限，未读取执行记录'
                    this.warnings.add(state.reason); break
                  }
                } else { state.tail += fragment; state.tailBytes += bytes }
              }
              if (index < fragments.length - 1) {
                if (!state.skipping) lines.push(state.tail)
                state.tail = ''; state.tailBytes = 0; state.skipping = false
              }
            }
            for (const line of lines) {
              if (!line.trim()) continue
              let row
              try { row = JSON.parse(line) } catch { this.warnings.add('转录包含无法识别的记录'); continue }
              if (row.type === 'session_meta') {
                // v2 子转录包含继承的父会话元信息；首条才是文件所属线程。
                if (state.id) continue
                state.id = row.payload?.id; state.version = row.payload?.cli_version
                state.historyStart = Number.isInteger(row.payload?.subagent_history_start_ordinal) ? row.payload.subagent_history_start_ordinal : 0
                if (!expectedIds.has(state.id)) throw new Error('转录线程 ID 与已绑定身份不一致')
                // 文件身份核对后只读首条身份元信息；不因执行适配版本变化丢失昵称。
                state.events.push(...transcriptEvents(row, state.id))
                if (!TRANSCRIPT_VERSIONS.includes(state.version)) {
                  state.blocked = true; state.reason = `转录版本 ${state.version || '未知'} 的执行事件尚未适配；身份元信息已读取，执行状态仅使用 Hooks`; this.warnings.add(state.reason); break
                }
                continue
              }
              if (state.id && !state.blocked) {
                if (row.type !== 'session_meta' && Number.isInteger(row.ordinal) && row.ordinal < state.historyStart) continue
                const p = row.payload ?? {}
                if (row.type === 'turn_context' || row.type === 'event_msg' && p.type === 'task_started') state.turnId = p.turn_id ?? ''
                if (row.type === 'response_item' && ['function_call_output','custom_tool_call_output'].includes(p.type) && !state.calls.has(p.call_id)) continue
                const call = state.calls.get(p.call_id)
                const parsed = transcriptEvents(row, state.id, call?.tool)
                for (const event of parsed) {
                  event.turnId ||= call?.turnId ?? state.turnId
                  if (['tool.started', 'tool.activity'].includes(event.type)) state.calls.set(event.data.callId, {tool:event.data.tool,turnId:event.turnId})
                }
                if (['function_call_output','custom_tool_call_output'].includes(p.type)) state.calls.delete(p.call_id)
                if (state.calls.size > 512) { state.calls.delete(state.calls.keys().next().value); this.warnings.add('较早的未完成调用已超出缓存上限') }
                state.events.push(...parsed)
              }
            }
            if (state.blocked) break
          }
          if (state.offset < info.size && !state.blocked) this.warnings.add('大型会话转录仍在分批读取')
          let bytes = 0, keep = state.events.length
          for (let i = state.events.length - 1; i >= 0; i--) {
            bytes += Buffer.byteLength(JSON.stringify(state.events[i]))
            if (bytes > 4 * 1024 * 1024 || state.events.length - i > 12000) break
            keep = i
          }
          if (keep > 0) {
            // 缓存裁剪仍保留已确认身份和父子关联，不能把历史成员伪装成不存在。
            const identities = new Map()
            for (const event of state.events) if (event.type === 'metadata' || event.type === 'agent.activity') identities.set(`${event.type}:${event.data.agentId ?? event.sessionId}`, event)
            state.events = [...new Map([...identities.values()].slice(-256).concat(state.events.slice(keep)).map(event => [event.id, event])).values()]
            state.truncated = true
          }
        } finally { await fd.close() }
        this.cache.set(path, state, Buffer.byteLength(JSON.stringify(state.events)) + Buffer.byteLength(state.tail) + state.calls.size * 256)
      }
      if (state.skipped) this.warnings.add(`已跳过 ${state.skipped} 条超过 4 MiB 的转录记录；该部分正文未读取，其余事件继续展示`)
      if (state.truncated) this.warnings.add('较早的转录事件已超出展示上限')
      return state.events
    } catch (error) {
      // 失败读取可能已扩展增量尾部，立即回收，不能让异常记录绕过缓存预算。
      this.cache.delete(path)
      if (error.code !== 'ENOENT') this.warnings.add(`转录补充不可用：${error.message}`)
      return []
    }
  }
  async collect(hooks, sessionId) {
    this.warnings.clear()
    const paths = new Map(), located = new Set(), childrenByParent = new Map()
    const add = (path, ids) => {
      if (!path) return
      const permitted = paths.get(path) || new Set()
      for (const id of ids) if (id) permitted.add(id)
      paths.set(path, permitted)
    }
    for (const event of hooks) {
      // 子生命周期 Hook 的 session_id 是父线程，transcript_path 可能指向子线程。
      // 只允许 Hook 明确关联的双方，最终以文件内 session_meta.id 核对归属。
      const subagent = ['SubagentStart', 'SubagentStop'].includes(event.type)
      if (subagent && event.data.agentId) {
        const children = childrenByParent.get(event.sessionId) || new Set()
        children.add(event.data.agentId); childrenByParent.set(event.sessionId, children)
      }
      add(event.data.transcriptPath, [event.sessionId, ...(subagent ? [event.data.agentId] : [])])
      if (event.data.agentId) add(event.data.agentTranscriptPath, [event.data.agentId])
    }
    const events = [], visited = new Set(), directories = new Map()
    // 宿主已绑定的当前线程不依赖 Hook 首次发出；只按精确 ID 找文件名。
    if (sessionId) {
      const path = await this.locate(sessionId, directories)
      if (path) add(path, [sessionId])
      else if (!paths.size) this.warnings.add('当前线程转录尚未定位；等待宿主写入或可用的 Hook 路径')
    }
    let budget = 16 * 1024 * 1024
    for (let pass = 0; pass < 5; pass++) {
      const before = paths.size
      for (const [path, permitted] of [...paths].slice(0, 128)) {
        if (budget <= 0) { this.warnings.add('本次转录读取已达到缓存预算，部分记录暂未加载'); break }
        if (visited.has(path)) continue
        visited.add(path)
        const entries = await this.read(path, [...permitted])
        events.push(...entries)
        budget -= Buffer.byteLength(JSON.stringify(entries))
        for (const entry of entries) located.add(entry.sessionId)
        // 未适配版本没有执行活动时，仍可按 Hook 明确关联的子线程 ID 定位昵称。
        const parents = [...new Set(entries.map(entry => entry.sessionId))]
        const children = [...new Set([...entries.filter(entry => entry.type === 'agent.activity').map(entry => entry.data.agentId), ...parents.flatMap(id => [...(childrenByParent.get(id) || [])])])]
        const folder = dirname(path)
        if (children.some(child => !located.has(child))) {
          for (const child of children) {
            if (!/^[a-f0-9-]{36}$/u.test(child ?? '') || located.has(child)) continue
            const match = await this.locate(child, directories, [folder])
            if (match) add(match, [child])
            else this.warnings.add('部分子线程转录尚未定位，仅保留父线程与 Hooks 已观测的状态')
          }
        }
      }
      if (paths.size === before) break
    }
    return { events: [...new Map(events.map(event => [event.id, event])).values()], warnings: [...this.warnings] }
  }
}
