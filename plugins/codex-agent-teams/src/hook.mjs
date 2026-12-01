import { appendEvent, EventStore } from './store.mjs'
import { hookEvent } from './events.mjs'
import { continuationOutput } from './continuation.mjs'
import { workbenchReceipt } from './bootstrap.mjs'

// Hooks 被动记录；只有根输入附加轻量展示入口，不要求成员登记。
let output = {}
try {
  let text = ''
  for await (const chunk of process.stdin) {
    text += chunk
    if (text.length > 2 * 1024 * 1024) throw new Error('Hook 输入超过 2 MiB')
  }
  const input = JSON.parse(text)
  const event = hookEvent(input)
  event.data = { ...event.data, ...workbenchReceipt(input) }
  await appendEvent(event)
  if (input.hook_event_name === 'UserPromptSubmit') {
    output = continuationOutput(input, (await new EventStore().read()).events)
  }
} catch (error) {
  process.stderr.write(`Agent Teams Hook 处理失败：${error.message}\n`)
}
process.stdout.write(JSON.stringify(output) + '\n')
