import { teamIntent } from './authorization.mjs'
import { SubagentError } from '@deepseek-ai/dsh-subagent'

/** 只消费实时领取的用户输入，不扫描历史或把成员转述当作授权。 */
export function registerTeamActivation(ctx) {
  const pending = new WeakMap()
  ctx.on('agent/inbox/claimed', ({ agent, message }) => {
    if (message.source.kind !== 'user') return
    const text = message.content.filter(part => part.type === 'text').map(part => part.text).join('\n')
    const service = ctx.get('agentTeams')
    if (!service || !teamIntent(text)) return
    try {
      if (ctx.subagents.rootOf(agent) !== agent || service.isEnabled(agent)) return
    } catch (error) {
      if (error instanceof SubagentError && error.code === 'UNAUTHORIZED') return
      throw error
    }
    // rc.5 的 setEnabled 在首个 await 前同步写入模式；早于当前 step 的工具选择。
    // 持久化错误留到可等待的 pre-step 闸门，禁止失败后继续请求模型。
    const settled = service.setEnabled(agent, true).then(() => ({ ok: true }), error => ({ ok: false, error }))
    pending.set(agent, settled)
  })
  ctx.on('agent/pre-step', async ({ agent, signal }, next) => {
    const operation = pending.get(agent)
    if (operation) {
      pending.delete(agent)
      const result = await operation
      signal.throwIfAborted()
      if (!result.ok) throw result.error
    }
    return next()
  })
}
