import type { AgentVisualState } from './AgentSymbol.tsx'

/** 地垫光环只跟随真实运行态；空闲/等待/完成/失败都不显示。 */
export function showRunHalo(state: AgentVisualState): boolean {
  return state === 'running'
}

export type SmokeMode = 'hidden' | 'animated' | 'static'

/** 失败冒烟只由官方失败态触发；减少动态效果时静态降级。 */
export function failureSmokeMode(state: AgentVisualState, animated: boolean): SmokeMode {
  if (state !== 'failed') return 'hidden'
  return animated ? 'animated' : 'static'
}

export const SMOKE_PARTICLES = 5
/** 失败冒烟 2–4 秒渐隐；失败持续时只留一缕轻微余烟。 */
export const SMOKE_DURATION_MS = 3200

export interface SmokeParticle { x: number; y: number; scale: number; visible: boolean }

/**
 * 冒烟的确定性采样：不依赖帧率，测试可直接断言任意时刻的粒子状态。
 * animated=false（减少动态效果）时粒子固定、不播动画，只保留静态灰烟。
 */
export function sampleFailureSmoke(ageMs: number, animated: boolean): { particles: SmokeParticle[]; opacity: number } {
  const age = Math.max(0, ageMs)
  if (!animated) {
    return {
      opacity: .26,
      particles: Array.from({ length: SMOKE_PARTICLES }, (_, index) => ({
        x: Math.sin(index * 1.7) * .035, y: .24 + index * .055, scale: .05 + index * .012, visible: true,
      })),
    }
  }
  const particles = Array.from({ length: SMOKE_PARTICLES }, (_, index) => {
    const phase = index / SMOKE_PARTICLES
    const local = Math.max(0, age - phase * 220)
    const life = 1500 + phase * 700
    const k = Math.min(1, local / life)
    const fade = local < life + 500
    return {
      x: Math.sin(phase * 6.2 + age / 420) * .055 * (1 - phase * .45),
      y: .2 + k * .42,
      scale: .045 + k * .085,
      visible: fade,
    }
  })
  if (age >= SMOKE_DURATION_MS) {
    // 失败持续期间只保留一缕余烟，常驻浓烟会挡住名牌与气泡。
    return { opacity: .1, particles: particles.map((particle, index) => index === 0 ? { ...particle, y: .34, scale: .055, visible: true } : { ...particle, visible: false }) }
  }
  return { opacity: Math.max(.12, .5 - age / 2800), particles }
}

/** 地垫光环的轻微呼吸；只在运行中调用，减少动态效果时不调用。 */
export function sampleHaloPulse(seconds: number): number {
  return .5 + Math.sin(seconds * 1.6) * .5
}
