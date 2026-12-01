/** 只稳定组合输入期间的编辑区尺寸，不修改 Lexical 内容或拦截输入法按键。 */
export function observeCompositionLayout(root: HTMLElement) {
  let release: (() => void) | undefined
  let frame: number | undefined
  const restore = () => {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    release?.()
    release = undefined
  }
  const start = (event: Event) => {
    restore()
    if (!(event.target instanceof root.ownerDocument.defaultView!.Element)) return
    const editor = event.target.closest('[data-composer-input]')
    const viewport = editor?.closest<HTMLElement>('[data-input-scroll]')
    if (!viewport || !root.contains(viewport)) return
    const height = viewport.getBoundingClientRect().height
    if (height <= 0) return
    const properties = ['height', 'min-height', 'max-height']
    const original = properties.map(property => [property, viewport.style.getPropertyValue(property), viewport.style.getPropertyPriority(property)] as const)
    for (const property of properties) viewport.style.setProperty(property, `${height}px`, 'important')
    release = () => {
      for (const [property, value, priority] of original) {
        if (value) viewport.style.setProperty(property, value, priority)
        else viewport.style.removeProperty(property)
      }
    }
  }
  const end = () => {
    // 等官方编辑器提交候选文字后再恢复自然高度，只按最终正文重排一次。
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = requestAnimationFrame(restore)
  }
  root.addEventListener('compositionstart', start, true)
  root.addEventListener('compositionend', end, true)
  root.addEventListener('focusout', restore, true)
  return () => {
    restore()
    root.removeEventListener('compositionstart', start, true)
    root.removeEventListener('compositionend', end, true)
    root.removeEventListener('focusout', restore, true)
  }
}
