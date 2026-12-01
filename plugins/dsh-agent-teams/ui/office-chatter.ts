import type { AgentVisualState } from './AgentSymbol'

export const officeSpeechHoldMs = 7000
export type OfficeChatterPhase = 'working' | 'idle'
type Speaker = { id: string; slot: number; phase: OfficeChatterPhase }
export type OfficeChatterRotation = { previous?: OfficeChatterPhase; slots: Record<OfficeChatterPhase, number>; nextLines: Map<string, 0 | 1> }

export function officeChatterPhase(state: AgentVisualState): OfficeChatterPhase | undefined {
  if (state === 'running') return 'working'
  if (state === 'inactive' || state === 'idle' || state === 'completed') return 'idle'
  return undefined
}

export function nextOfficeChatter(speakers: readonly Speaker[], rotation: OfficeChatterRotation) {
  const preferred = rotation.previous === 'working' ? 'idle' : 'working'
  const phase: OfficeChatterPhase = speakers.some(speaker => speaker.phase === preferred) ? preferred : preferred === 'working' ? 'idle' : 'working'
  const pool = speakers.filter(speaker => speaker.phase === phase).sort((left, right) => left.slot - right.slot)
  const speaker = pool.find(entry => entry.slot > rotation.slots[phase]) ?? pool[0]
  if (!speaker) return undefined
  const key = `${speaker.id}:${phase}`
  const line = rotation.nextLines.get(key) ?? 0
  rotation.nextLines.set(key, line === 0 ? 1 : 0)
  rotation.previous = phase
  rotation.slots[phase] = speaker.slot
  return { id: speaker.id, phase, line }
}
