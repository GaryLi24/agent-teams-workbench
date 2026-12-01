import { useLayoutEffect, useRef, useState } from 'react'
import type { Node } from '@xyflow/react'

type Point = { x: number; y: number }
/** 节点和路线共享同一帧坐标；只移动已观测对象，不延迟真实状态或伪造任务。 */
export function useGraphMotion(targets: Node[], enabled: boolean, sessionId: string) {
  const [positions, setPositions] = useState<Map<string, Point>>(new Map())
  const [moving, setMoving] = useState(false)
  const current = useRef<Node[]>([]), session = useRef(sessionId)
  const geometry = JSON.stringify(targets.map(node => [node.id, node.position.x, node.position.y]))
  useLayoutEffect(() => {
    const previous = new Map(current.current.map(node => [node.id, node.position]))
    const changedSession = session.current !== sessionId
    session.current = sessionId
    if (!enabled || !previous.size || changedSession) {
      setPositions(new Map(targets.map(node => [node.id, node.position]))); setMoving(false)
      return
    }
    const starts = new Map(targets.map(node => [node.id, previous.get(node.id)
      || previous.get((node.data.member as { parentId?: string } | undefined)?.parentId || '') || node.position]))
    if (targets.every(node => starts.get(node.id)!.x === node.position.x && starts.get(node.id)!.y === node.position.y)) {
      setPositions(new Map(targets.map(node => [node.id, node.position]))); setMoving(false)
      return
    }
    const start = performance.now()
    let frame = 0
    setMoving(true); setPositions(starts)
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 360), eased = 1 - (1 - progress) ** 3
      setPositions(new Map(targets.map(node => {
        const from = starts.get(node.id)!, to = node.position
        return [node.id, { x: from.x + (to.x - from.x) * eased, y: from.y + (to.y - from.y) * eased }]
      })))
      if (progress < 1) frame = requestAnimationFrame(tick)
      else setMoving(false)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [geometry, enabled, sessionId])
  const nodes = targets.map(node => ({ ...node, position: positions.get(node.id) || node.position }))
  useLayoutEffect(() => { current.current = nodes })
  return { nodes, moving }
}
