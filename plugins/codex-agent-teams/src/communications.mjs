import { mkdir, readFile, writeFile, link, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { communicationText, key } from './events.mjs'
import { dataDirectory } from './store.mjs'

const textTools = new Set(['spawn_agent', 'send_message', 'send_input', 'followup_task', 'resume_agent'])

/** 原文由实际发送线程登记；密文无法比对，明确保留发送者登记来源。 */
export class CommunicationStore {
  constructor(directory = dataDirectory()) { this.directory = join(directory, 'communications') }
  path(sessionId, messageId) { return join(this.directory, key(sessionId), `${key(messageId)}.json`) }
  async read(sessionId, messageId) {
    try { return JSON.parse(await readFile(this.path(sessionId, messageId), 'utf8')) }
    catch (error) { if (error.code === 'ENOENT') return null; throw error }
  }
  async record(snapshot, input, actorId) {
    const message = snapshot.messages.find(m => m.id === input.messageId)
    if (!message || !['hook', 'transcript'].includes(message.source) || !textTools.has(message.tool)) throw new Error('未找到可登记正文的原生通信调用；先读取最新快照中的精确消息 ID')
    if (message.sender !== actorId) throw new Error('只能登记当前线程自己发送的原文，不能替其他成员补录')
    if (!message.target || message.target !== input.targetId || message.tool !== input.tool) throw new Error('调用目标或工具不一致；本次未写入')
    if (typeof input.text !== 'string' || !input.text.trim() || input.text.length > 12000 || communicationText(input.text).unavailableReason) throw new Error('请提供不超过 12000 字符的真实明文，不能登记密文或空正文')
    if (!message.unavailableReason && (message.text !== input.text || message.truncated)) throw new Error('登记正文与已观测原文不一致或原文已截断；本次未写入')
    const record = { sessionId: snapshot.sessionId, messageId: message.id, sender: actorId, target: message.target, tool: message.tool, text: input.text, ...(input.workId ? { workId: input.workId } : {}), at: Date.now() }
    const path = this.path(record.sessionId, record.messageId), folder = join(this.directory, key(record.sessionId))
    await mkdir(folder, { recursive: true, mode: 0o700 })
    const temporary = `${path}.${randomUUID()}.tmp`
    try {
      await writeFile(temporary, JSON.stringify(record), { mode: 0o600 })
      // 完整文件原子创建；多进程对同一调用不能互相覆盖正文。
      try { await link(temporary, path) }
      catch (error) {
        if (error.code !== 'EEXIST') throw error
        const old = await this.read(record.sessionId, record.messageId)
        if (['sessionId', 'messageId', 'sender', 'target', 'tool', 'text', 'workId'].some(field => old?.[field] !== record[field])) throw new Error('该调用已有不同的登记原文，不能覆盖；请核对消息 ID')
        return old
      }
      return record
    } finally { await rm(temporary, { force: true }) }
  }
  async enrich(snapshot) {
    const messages = await Promise.all(snapshot.messages.map(async message => {
      const record = await this.read(snapshot.sessionId, message.id)
      if (!record || record.sessionId !== snapshot.sessionId || record.messageId !== message.id || record.sender !== message.sender || record.target !== message.target || record.tool !== message.tool || !textTools.has(message.tool)) return message
      if (typeof record.text !== 'string' || !record.text.trim() || record.text.length > 12000 || communicationText(record.text).unavailableReason) return message
      if (!message.unavailableReason) return record.text === message.text && !message.truncated ? { ...message, ...(record.workId ? { workId: record.workId } : {}) } : message // 直接观测的明文优先；只补充精确登记的任务关联。
      const { unavailableReason: _unavailable, ...rest } = message
      return { ...rest, text: record.text, ...(record.workId ? { workId: record.workId } : {}), truncated: false, bodySource: 'sender-record', bodyRecordedAt: record.at }
    }))
    return { ...snapshot, messages }
  }
}
