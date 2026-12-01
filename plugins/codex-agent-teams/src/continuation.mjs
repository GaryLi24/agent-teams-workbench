import { nativeTeamBootstrap, workbenchOpened } from './bootstrap.mjs'

/** 只给根输入保留轻量入口提示，子线程与压缩事件不注入团队职责。 */
export function continuationOutput(input, events = []) {
  const id = input.session_id
  if (input.hook_event_name !== 'UserPromptSubmit' || typeof id !== 'string' || !id) return {}
  if (events.some(event => event.source === 'hook' && event.type === 'SubagentStart' && event.data?.agentId === id)) return {}
  return { hookSpecificOutput: { hookEventName: input.hook_event_name, additionalContext: nativeTeamBootstrap(workbenchOpened(events, id)) } }
}
