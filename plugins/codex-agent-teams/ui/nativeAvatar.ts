import type { CSSProperties } from 'react'
import avatars from './nativeAvatars.json'

/** 按线程 ID 稳定映射自有 MIT 几何图标；来源见 assets/native-agents/source.json。 */
export function nativeAvatarIndex(seed: string) {
  let hash = 0
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) % 2147483647
  return hash % avatars.length
}
export const nativeAvatar = (seed: string) => avatars[nativeAvatarIndex(seed)]
export function identityColor(seed: string, lead = false): CSSProperties {
  const { lightColor, darkColor } = nativeAvatar(seed)
  const light = lead ? '#B8891C' : lightColor, dark = lead ? '#F6C453' : darkColor
  return { '--agent-light': light, '--agent-dark': dark, '--agent-color': `light-dark(${light},${dark})` } as CSSProperties
}
