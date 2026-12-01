import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { key } from './events.mjs'
import { BoundedCache } from './cache.mjs'

export const dataDirectory = () => process.env.CODEX_AGENT_TEAMS_DATA || join(homedir(), '.local', 'share', 'codex-agent-teams')

/** 每条事件独立原子写入，多个 Agent 并发结束不会覆盖彼此。 */
export async function appendEvent(event, directory = dataDirectory()) {
  const folder = join(directory, 'events')
  await mkdir(folder, { recursive: true, mode: 0o700 })
  const filename = `${String(event.at).padStart(13, '0')}-${key(event.id)}.json`
  const temporary = join(folder, `${filename}.${randomUUID()}.tmp`)
  await writeFile(temporary, JSON.stringify(event), { mode: 0o600 })
  await rename(temporary, join(folder, filename))
}

export class EventStore {
  constructor(directory = dataDirectory()) { this.directory = directory; this.cache = new BoundedCache({ maxEntries: 12000, maxBytes: 16 * 1024 * 1024 }) }
  async read() {
    let files
    try { files = await readdir(join(this.directory, 'events')) }
    catch (error) { if (error.code === 'ENOENT') return { events: [], truncated: false }; throw error }
    const names = files.filter(name => /^\d{13}-[a-f0-9]{32}\.json$/u.test(name)).sort()
    const bounded = names.slice(-12000)
    const events = []
    let bytes = 0, capped = false
    // 新事件优先；每批最多64个文件，避免同时读取12000个文件的峰值。
    const newest = bounded.reverse()
    for (let offset = 0; offset < newest.length && !capped; offset += 64) {
      const batch = await Promise.all(newest.slice(offset, offset + 64).map(async name => {
        const cached = this.cache.get(name)
        if (cached) return cached
        const raw = await readFile(join(this.directory, 'events', name), 'utf8')
        const item = { event: JSON.parse(raw), bytes: Buffer.byteLength(raw) }
        this.cache.set(name, item, item.bytes); return item
      }))
      for (const item of batch) {
        if (bytes + item.bytes > this.cache.maxBytes) { capped = true; break }
        bytes += item.bytes; events.push(item.event)
      }
    }
    return { events: events.reverse(), truncated: names.length > events.length }
  }
}
