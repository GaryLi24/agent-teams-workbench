/** 只存入口引导状态，不保存消息内容或改变官方团队开关。 */
export function createOnboarding(storage: Storage, events: Window) {
  const prefix = '@gary/dsh-agent-teams:onboarding:v1:'
  const memory = new Map<string, string>()
  const listeners = new Set<() => void>()
  let revision = 0
  let blocked = true
  let pendingSession: string | null = null
  const notify = () => { revision++; for (const listener of listeners) listener() }
  const read = (key: string) => {
    if (memory.has(key)) return memory.get(key)
    try { return storage.getItem(prefix + key) ?? undefined }
    catch { return memory.get(key) }
  }
  const write = (key: string, value: string) => {
    memory.set(key, value)
    try { storage.setItem(prefix + key, value) }
    catch (error) { console.warn('Agent Teams 入口引导无法持久化，本次客户端内仍保留状态。', error) }
  }
  const onStorage = (event: StorageEvent) => {
    if (event.storageArea === storage && (event.key === null || event.key.startsWith(prefix))) {
      memory.clear()
      notify()
    }
  }
  events.addEventListener('storage', onStorage)
  return {
    startedAt: Date.now(),
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
    getSnapshot: () => revision,
    kind(id: string): 'session' | null {
      return !blocked && read('intro') !== 'done' && pendingSession === id ? 'session' : null
    },
    setBlocked(value: boolean) { if (blocked !== value) { blocked = value; notify() } },
    activate(id: string) {
      if (read('intro') === 'done' || pendingSession !== null) return
      pendingSession = id
      notify()
    },
    dismiss() {
      // 沿用旧版全局已了解标记，升级后不重复引导。
      write('intro', 'done')
      pendingSession = null
      notify()
    },
    opened() { write('intro', 'done'); pendingSession = null; notify() },
    dispose() { events.removeEventListener('storage', onStorage); listeners.clear() },
  }
}
export type Onboarding = ReturnType<typeof createOnboarding>
