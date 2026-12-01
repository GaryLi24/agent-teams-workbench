import { HarnessError } from '@deepseek-ai/dsh-llm'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { currentTeam } from './context.mjs'

// 保留旧工具名，让已有会话中的等待调用直接转为让轮。
export const WAIT_TOOL = 'gary_team_wait'

const COORDINATION_TOOLS = new Set([
  WAIT_TOOL, 'subagent', 'subagent_fork', 'subagent_oar', 'send_message', 'list_agents', 'list_subagent_models', 'interrupt_agent',
  'team_task_create', 'team_task_get', 'team_task_list', 'team_task_update',
  'ask_user_question', 'todo_write', 'read', 'glob', 'grep', 'skill', 'gary_ui_retitle', 'present',
  // 官方 PTC 传输仍由原运行时处理；嵌套工具同样经过下方 guard。
  'run_code',
])

function leadTeam(ctx, agent) {
  const team = currentTeam(ctx, agent)
  if (team?.membership.role === 'lead' && team.members.some(member => member.role === 'teammate')) return team
}

/** 官方成员独立执行、回报唤醒 Lead；这里只结束当前轮，不改写收件箱和任务。 */
export function registerResponsiveWait(ctx) {
  ctx.effect(() => ctx.tools.guard(exec => {
    if (!leadTeam(ctx, exec.agent)) return
    if (exec.name === 'wait_agent') return `主 Agent 不等待成员，请简短回复后结束当前轮，或调用 ${WAIT_TOOL} 立即让轮；成员回报会由官方机制唤醒。`
    if (!COORDINATION_TOOLS.has(exec.name)) return `主 Agent 专注理解指令、派发与协调。请把 ${exec.name} 对应的具体执行派发给子 Agent；派发后结束当前轮，不换工具自行执行。`
  }), 'Gary 团队：Lead 协调职责')
  ctx.effect(() => ctx.tools.register(defineTool({
    name: WAIT_TOOL,
    description: '主 Agent 完成当前派发与协调后立即结束当前轮，让成员在后台继续执行。保留旧等待工具名但不计时、不轮询；成员消息与完成通知由官方机制唤醒 Lead。调用前先简短告知实际进度；不代表业务完成，不停止成员，不消费或改写输入。',
    parameters: { timeout_ms: { type: 'integer', description: '兼容旧调用的 10000–30000 毫秒参数；仅校验，不实际等待。' } },
    output: {
      schema: { type: 'object', additionalProperties: false, properties: {
        reason: { type: 'string', required: true, enum: ['yielded', 'steering', 'queued', 'no-active-peer'] },
      } },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    async execute(args, exec) {
      const service = leadTeam(ctx, exec.agent)
      if (!service) throw new HarnessError('团队让轮仅用于已有团队的主 Agent', 'TEAM_LEAD_REQUIRED')
      if (args.timeout_ms !== undefined && (!Number.isSafeInteger(args.timeout_ms) || args.timeout_ms < 10000 || args.timeout_ms > 30000)) throw new HarnessError('兼容参数 timeout_ms 必须为 10000–30000 的整数', 'TEAM_INVALID_TIMEOUT')
      exec.signal.throwIfAborted()
      const agent = exec.agent
      const reason = agent.inbox.nextTurn.length ? 'queued' : agent.inbox.nextStep.length ? 'steering'
        : service.members.some(member => member.id !== agent.id && ['running', 'provisioning'].includes(member.status)) ? 'yielded' : 'no-active-peer'
      // 官方结轮标记仍会先处理已提交及并发到达的 next-step，不能丢失人的纠正或成员回报。
      exec.concludeTurn()
      return { reason }
    },
  }), { when: ({ agent }) => Boolean(currentTeam(ctx, agent)) }), 'Gary 团队：立即让轮工具')
}
