import type { TeamKey } from './locales.ts'

/** 已知内部错误码 → 中性中文文案；未知码一律通用文案，绝不把码展示给用户。 */
const CODE_KEYS: Record<string, TeamKey> = {
  GARY_TEAM_ASSIGN_DELIVERY_UNCONFIRMED: 'task.error.deliveryUnconfirmed',
  TEAM_TASK_HANDOFF_REQUIRED: 'task.error.handoffRequired',
  TEAM_TASK_BLOCKED: 'task.error.blocked',
  TEAM_TASK_STALE_REVISION: 'task.error.staleRevision',
  TEAM_DISABLED: 'task.error.disabled',
  TEAM_TASK_NOT_FOUND: 'task.error.notFound',
}

/**
 * 把任意任务写操作错误收敛成一个中性文案 key。
 * 服务端 message 里可能带内部码（例如 `team task "x" is blocked (TEAM_TASK_BLOCKED)`），
 * 所以既要看结构化 code，也要在文本里识别已知码；其余一律通用文案。
 */
export function taskErrorKey(input: unknown): TeamKey {
  const text = typeof input === 'string'
    ? input
    : input instanceof Error
      ? `${input.name} ${input.message}`
      : isRecord(input) ? `${String(input.code ?? '')}\n${String(input.message ?? '')}` : String(input ?? '')
  for (const [code, key] of Object.entries(CODE_KEYS)) if (text.includes(code)) return key
  return 'task.error.generic'
}

function isRecord(value: unknown): value is { code?: unknown; message?: unknown } {
  return typeof value === 'object' && value !== null
}
