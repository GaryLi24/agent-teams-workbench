/** 有容量和空闲期限的进程内缓存；回收不删除磁盘上的观测记录。 */
export class BoundedCache {
  constructor({ maxEntries, maxBytes, idleMs = 300_000 }) {
    this.maxEntries = maxEntries; this.maxBytes = maxBytes; this.idleMs = idleMs
    this.entries = new Map(); this.bytes = 0; this.timer = undefined
  }
  get size() { return this.entries.size }
  get(key) {
    const entry = this.entries.get(key)
    if (!entry) return undefined
    if (Date.now() - entry.at >= this.idleMs) { this.delete(key); return undefined }
    entry.at = Date.now(); this.entries.delete(key); this.entries.set(key, entry)
    return entry.value
  }
  set(key, value, bytes) {
    this.delete(key)
    if (bytes > this.maxBytes) return
    this.entries.set(key, { value, bytes, at: Date.now() }); this.bytes += bytes
    while (this.size > this.maxEntries || this.bytes > this.maxBytes) this.delete(this.entries.keys().next().value)
    if (!this.timer && this.size) {
      this.timer = setTimeout(() => { this.timer = undefined; this.prune() }, this.idleMs)
      this.timer.unref?.()
    }
  }
  delete(key) { const entry = this.entries.get(key); if (entry) this.bytes -= entry.bytes; this.entries.delete(key) }
  prune() {
    const now = Date.now()
    for (const [key, entry] of this.entries) if (now - entry.at >= this.idleMs) this.delete(key)
    if (this.size && !this.timer) {
      const delay = Math.max(1, Math.min(...[...this.entries.values()].map(entry => entry.at + this.idleMs - now)))
      this.timer = setTimeout(() => { this.timer = undefined; this.prune() }, delay); this.timer.unref?.()
    }
  }
  clear() { clearTimeout(this.timer); this.timer = undefined; this.entries.clear(); this.bytes = 0 }
}
