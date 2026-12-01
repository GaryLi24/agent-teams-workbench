import { useLayoutEffect, useRef } from 'react'
import type { Context } from '@deepseek-ai/cordis'

const frames = new WeakMap<HTMLElement, { users: number; release: () => void }>()

/** rc.5 的右栏没有保留导航的独占模式，只调整当前工作台所在的三列容器。 */
function occupyFrame(frame: HTMLElement) {
  let lease = frames.get(frame)
  if (!lease) {
    const syncSidebar = () => {
      // 官方 inline 第一轨始终为导航的 px 宽度；不改写官方列宽或用户偏好。
      const width = frame.style.gridTemplateColumns.match(/^\s*([\d.]+px)\s/)?.[1]
      if (width && frame.style.getPropertyValue('--gary-team-sidebar-width') !== width) {
        frame.style.setProperty('--gary-team-sidebar-width', width)
      }
    }
    syncSidebar()
    const center = frame.querySelector(':scope > [data-rightbar-col]')?.previousElementSibling
    center?.setAttribute('data-gary-team-center', '')
    frame.setAttribute('data-gary-team-workspace', '')
    const observer = new MutationObserver(syncSidebar)
    observer.observe(frame, { attributes: true, attributeFilter: ['style'] })
    lease = { users: 0, release: () => {
      observer.disconnect()
      frame.removeAttribute('data-gary-team-workspace')
      frame.style.removeProperty('--gary-team-sidebar-width')
      center?.removeAttribute('data-gary-team-center')
      frames.delete(frame)
    } }
    frames.set(frame, lease)
  }
  lease.users++
  return () => { if (--lease.users === 0) lease.release() }
}

const EmptyConversation = () => null
const seats = new WeakMap<Context, { users: number; release: () => void }>()

/** 多个停靠／浮动成员共享一次官方 single 槽位覆盖，最后一个离开时恢复。 */
export function acquireConversationSeat(ctx: Context) {
  let seat = seats.get(ctx)
  if (!seat) {
    seat = { users: 0, release: ctx.slots.register({ name: 'main.conversation', priority: -100 }, EmptyConversation) }
    seats.set(ctx, seat)
  }
  seat.users++
  return () => { if (--seat.users === 0) { seat.release(); seats.delete(ctx) } }
}

/** 展示生命周期不发送消息、不停止 Agent，也不修改官方持久化布局。 */
export function useWorkbenchLayout(ctx: Context, visible: boolean, paneId: string) {
  const container = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = container.current
    const panel = element?.closest<HTMLElement>('[data-sidebar-right-panel]')
    const column = panel?.closest<HTMLElement>('[data-rightbar-col]')
    const frame = column?.parentElement
    // 浮动面板保留官方浮动语义；仅停靠且可见的工作台占据内容区。
    if (!visible || !panel || !frame || element?.closest('[data-dockkit-host="float"]')) return
    const releaseFrame = occupyFrame(frame)
    // 仅隐藏 DOM 不会释放 Lexical；由官方槽位卸载正常会话，先让出唯一编辑席位。
    const releaseConversation = acquireConversationSeat(ctx)
    return () => {
      releaseConversation()
      releaseFrame()
    }
  }, [ctx, visible, paneId])
  return container
}
