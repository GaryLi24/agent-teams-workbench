import { useCallback, useLayoutEffect, useState, type RefObject } from 'react'

export const sceneReleaseDelay = 30_000

/** 页面与容器都可见才运行；失焦本身不会暂停仍可见的工作台。 */
export function useWorkbenchLifecycle(root: RefObject<HTMLElement>) {
  const [visible, setVisible] = useState(!document.hidden)
  const [retained, setRetained] = useState(true)
  const [disposed, setDisposed] = useState(false)
  const dispose = useCallback(() => { setDisposed(true); setVisible(false); setRetained(false) }, [])
  useLayoutEffect(() => {
    if (disposed) return
    const element = root.current
    let inViewport = true, hasSize = true, pageActive = true
    const update = () => setVisible(pageActive && !document.hidden && inViewport && hasSize)
    const pagehide = () => { pageActive = false; setRetained(false); update() }
    const pageshow = () => { pageActive = true; update() }
    // IntersectionObserver 能观测宿主将 iframe 隐藏、裁切或移出可见区域。
    const observer = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver(entries => {
      const entry = entries.find(entry => entry.target === element)
      if (entry) { inViewport = entry.isIntersecting && entry.intersectionRatio > 0; update() }
    })
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(entries => {
      const entry = entries.find(entry => entry.target === element)
      if (entry) { hasSize = entry.contentRect.width > 0 && entry.contentRect.height > 0; update() }
    })
    if (element) { observer?.observe(element); resize?.observe(element) }
    document.addEventListener('visibilitychange', update)
    window.addEventListener('pagehide', pagehide); window.addEventListener('pageshow', pageshow)
    update()
    return () => { observer?.disconnect(); resize?.disconnect(); document.removeEventListener('visibilitychange', update); window.removeEventListener('pagehide', pagehide); window.removeEventListener('pageshow', pageshow) }
  }, [root, disposed])
  useLayoutEffect(() => {
    if (disposed) return
    if (visible) { setRetained(true); return }
    const timer = setTimeout(() => setRetained(false), sceneReleaseDelay)
    return () => clearTimeout(timer)
  }, [visible, disposed])
  return { visible: visible && !disposed, retained: retained && !disposed, disposed, dispose }
}
