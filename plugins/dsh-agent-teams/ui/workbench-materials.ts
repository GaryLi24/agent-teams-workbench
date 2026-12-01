/** 只为本工作台控件实际控制的原生 portal 菜单延续材质，不修改宿主菜单行为。 */
export function observeWorkbenchMaterials(root: HTMLElement, palette: string) {
  const document = root.ownerDocument
  const tagged = new Set<Element>()
  const sync = () => {
    const owned = new Set<Element>()
    const anchors = new Set<string>()
    const collect = (container: Element) => {
      for (const element of [container, ...Array.from(container.querySelectorAll('[aria-controls], [style]'))]) {
        for (const id of (element.getAttribute('aria-controls') ?? '').split(/\s+/)) {
          const menu = document.getElementById(id)
          if (menu?.matches('[data-menu-material]')) owned.add(menu)
        }
        const name = (element as HTMLElement).style?.getPropertyValue('anchor-name').trim()
        if (name) anchors.add(name)
      }
    }
    collect(root)
    // 子菜单沿真实 CSS anchor／aria-controls 继续归属；不按显示文字或全局菜单数量猜测。
    let previous = -1
    while (previous !== owned.size) {
      previous = owned.size
      for (const menu of Array.from(document.querySelectorAll<HTMLElement>('[data-menu-material]'))) {
        if (anchors.has(menu.style.getPropertyValue('position-anchor').trim())) owned.add(menu)
      }
      for (const menu of owned) collect(menu)
    }
    for (const menu of tagged) {
      if (owned.has(menu)) continue
      menu.classList.remove(palette)
      tagged.delete(menu)
    }
    for (const menu of owned) {
      if (menu.classList.contains(palette)) continue
      menu.classList.add(palette)
      tagged.add(menu)
    }
  }
  const observer = new root.ownerDocument.defaultView!.MutationObserver(sync)
  observer.observe(document.body, { childList: true, subtree: true })
  observer.observe(root, { attributes: true, subtree: true, attributeFilter: ['aria-controls'] })
  sync()
  return () => { observer.disconnect(); for (const menu of tagged) menu.classList.remove(palette); tagged.clear() }
}
