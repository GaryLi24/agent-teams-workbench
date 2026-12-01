import { createContext, useContext, useEffect, useState } from 'react'
import { officeTimeDelay } from './office-time'

// 仅独立预览提供覆盖值；时钟始终跟随系统时间。
export const OfficeDaylightPreview = createContext<number | undefined>(undefined)
export function useOfficeTime(active: boolean) {
  const [time, setTime] = useState(() => new Date())
  const previewHour = useContext(OfficeDaylightPreview)
  useEffect(() => {
    if (!active) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const sync = () => {
      clearTimeout(timer)
      if (document.hidden) return
      const now = Date.now()
      setTime(new Date(now))
      timer = setTimeout(sync, officeTimeDelay(now))
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('focus', sync)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', sync); window.removeEventListener('focus', sync) }
  }, [active])
  return { time, previewHour }
}

export function useRunTime(start: number | undefined, active: boolean): number | undefined {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!active || start === undefined) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const sync = () => {
      clearTimeout(timer)
      if (document.hidden) return
      const now = Date.now()
      setNow(now)
      timer = setTimeout(sync, 1000 - (Math.max(0, now - start) % 1000))
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', sync) }
  }, [active, start])
  if (start === undefined) return undefined
  return Math.max(0, now - start)
}
