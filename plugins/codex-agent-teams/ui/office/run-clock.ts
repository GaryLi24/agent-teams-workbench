/** 计时牌纹理解析度与文字组合的唯一来源；3D 纹理与无 WebGL 回退共用，避免分叉。 */
export const RUN_CLOCK_TEXTURE = { width: 2048, height: 768 } as const
export const RUN_CLOCK_PLACEHOLDER = '– –:– –:– –'

export interface ClockLines { main: string; sub?: string }

/** 毫秒 → HH:MM:SS；与计时牌的 1 秒对齐一致。 */
export function formatRunDuration(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(value => String(value).padStart(2, '0')).join(':')
}

/**
 * 运行/空闲 × 有/无起点 的唯一文本组合：
 * - 忙碌有起点：主行计时，不显示状态小字；
 * - 忙碌无起点：占位，且绝不显示「团队待命」；
 * - 空闲有可信上一轮时长：主行上一轮总用时 + 状态小字（团队待命）；
 * - 空闲无时长：占位 + 状态小字，不伪造 00:00:00。
 */
export function formatClockLines(input: { running: boolean; elapsedMs?: number; lastDurationMs?: number; state: string }): ClockLines {
  if (input.running) {
    const elapsed = input.elapsedMs
    return { main: Number.isFinite(elapsed) && elapsed! >= 0 ? formatRunDuration(elapsed!) : RUN_CLOCK_PLACEHOLDER }
  }
  const last = input.lastDurationMs
  return {
    main: Number.isFinite(last) && last! > 0 ? formatRunDuration(last!) : RUN_CLOCK_PLACEHOLDER,
    sub: input.state,
  }
}

/** 3D 计时牌纹理所需的 2D 上下文子集；测试可用 spy 捕获真实绘制文本。 */
export interface ClockPaintContext {
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void
  fillRect(x: number, y: number, w: number, h: number): void
  beginPath(): void
  arc(x: number, y: number, r: number, start: number, end: number): void
  fill(): void
  fillText(text: string, x: number, y: number, maxWidth?: number): void
  set fillStyle(value: string)
  set font(value: string)
  set textAlign(value: 'start' | 'center' | 'end')
}

/** 真正的 3D 纹理绘制（WallRunClock 调用）；排版保持原 512×192 逻辑坐标。 */
export function paintRunClock(context: ClockPaintContext, lines: ClockLines, label: string, running: boolean): void {
  context.setTransform(4, 0, 0, 4, 0, 0)
  context.fillStyle = '#26342d'; context.fillRect(0, 0, 512, 192)
  context.fillStyle = running ? '#9fd397' : '#a99e7d'
  context.beginPath(); context.arc(40, 46, 8, 0, Math.PI * 2); context.fill()
  context.font = '600 36px system-ui, sans-serif'
  context.fillStyle = '#e2ddc8'; context.fillText(label, 64, 58, 412)
  context.textAlign = 'center'
  context.font = '700 80px monospace'
  context.fillStyle = running ? '#f8d99b' : '#d5c8a7'; context.fillText(lines.main, 256, 151, 454)
  if (lines.sub !== undefined) {
    context.font = '600 28px system-ui, sans-serif'
    context.fillStyle = '#c9bd9c'; context.fillText(lines.sub, 256, 180, 454)
  }
  context.textAlign = 'start'
}
