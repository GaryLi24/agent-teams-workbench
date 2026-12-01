/**
 * 关闭因隐藏/切换而收不到 pointerleave 的官方 hover 提示。
 *
 * 官方 Tooltip 只在锚点的 pointerleave／blur／click 时收起；本工作台切换视图、
 * 收起对话、滚动或隐藏官方子树时，锚点会在指针仍停留的情况下变为不可见，
 * 浏览器不会再派发 pointerleave，portal 里的气泡就留在场景上。
 * 这里只补发浏览器本该派发的 pointerout，不隐藏 Tooltip 挂载点、不改官方组件。
 */
export interface HoverDismisser {
  /** 立即关闭当前悬停目标对应的提示。 */
  close: () => void
  dispose: () => void
}

const release = (element: Element): void => {
  const view = element.ownerDocument.defaultView
  const Ctor = view?.PointerEvent ?? view?.MouseEvent
  if (!Ctor) return
  element.dispatchEvent(new Ctor('pointerout', {
    bubbles: true, cancelable: false, pointerType: 'mouse',
    relatedTarget: element.ownerDocument.documentElement,
  }))
}

export function createHoverDismisser(root: HTMLElement): HoverDismisser {
  const document = root.ownerDocument
  const view = document.defaultView
  // 用 ownerDocument 的构造器判断，避免跨 realm（如测试或内嵌文档）时找不到全局 Element。
  const ElementCtor = view?.Element ?? globalThis.Element
  const isElement = (value: unknown): value is Element => ElementCtor !== undefined && value instanceof ElementCtor
  let hovered: Element | undefined
  let hoveredPortal: Element | undefined
  // 界面增强会把原统计控件移到 body portal；通过真实 aria-controls 核对归属。
  const portalOf = (target: Element): Element | undefined => {
    for (const anchor of Array.from(root.querySelectorAll('[aria-controls]'))) {
      for (const id of (anchor.getAttribute('aria-controls') ?? '').split(/\s+/u)) {
        const portal = document.getElementById(id)
        if (portal && !root.contains(portal) && portal.contains(target)) return portal
      }
    }
    return undefined
  }
  const owns = (target: Element) => root.contains(target) || portalOf(target) !== undefined
  const observer = view?.MutationObserver ? new view.MutationObserver(() => {
    if (hoveredPortal && !hoveredPortal.isConnected) close()
  }) : undefined

  const track = (event: Event): void => {
    const target = event.target
    if (!isElement(target) || !owns(target)) return
    // 标题、状态点和进度是同一按钮的子元素；按控件跟踪，不能在行内移动时误发 pointerleave。
    const anchor = target.closest('button, a, [role="button"], [data-team-hover-anchor]') ?? target
    // 快速从 A 移到 B：浏览器正常会先派 pointerleave；补发一次保证同一时刻最多一个。
    if (hovered !== undefined && hovered !== anchor && !hovered.contains(anchor)) release(hovered)
    hovered = anchor
    hoveredPortal = portalOf(target)
    observer?.disconnect()
    if (hoveredPortal) observer?.observe(document.body, { childList: true, subtree: true })
  }
  const forget = (event: Event): void => {
    const related = (event as PointerEvent).relatedTarget
    if (isElement(related) && owns(related)) return
    hovered = undefined
    hoveredPortal = undefined
    observer?.disconnect()
  }
  const close = (): void => {
    const target = hovered
    hovered = undefined
    hoveredPortal = undefined
    observer?.disconnect()
    if (target !== undefined && target.isConnected) release(target)
  }
  const closeOnEscape = (event: KeyboardEvent): void => { if (event.key === 'Escape') close() }
  const closeOnHide = (): void => { if (document.visibilityState === 'hidden') close() }

  document.addEventListener('pointerover', track, true)
  document.addEventListener('pointermove', track, true)
  document.addEventListener('pointerout', forget, true)
  document.addEventListener('pointerdown', close, true)
  document.addEventListener('scroll', close, true)
  document.addEventListener('keydown', closeOnEscape, true)
  document.addEventListener('visibilitychange', closeOnHide)
  view?.addEventListener('blur', close)
  return {
    close,
    dispose: () => {
      close()
      document.removeEventListener('pointerover', track, true)
      document.removeEventListener('pointermove', track, true)
      document.removeEventListener('pointerout', forget, true)
      document.removeEventListener('pointerdown', close, true)
      document.removeEventListener('scroll', close, true)
      document.removeEventListener('keydown', closeOnEscape, true)
      document.removeEventListener('visibilitychange', closeOnHide)
      view?.removeEventListener('blur', close)
    },
  }
}
