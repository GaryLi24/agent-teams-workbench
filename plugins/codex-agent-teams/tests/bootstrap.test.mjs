import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { workbenchReceipt, workbenchOpened } from '../src/bootstrap.mjs'
import { EventStore } from '../src/store.mjs'

const tool = 'mcp__codex_agent_teams__open_team_workbench'
const opened = { hook_event_name: 'PostToolUse', session_id: 'root', tool_name: tool,
  tool_response: { content: [{ type: 'text', text: '团队画布' }], structuredContent: { sessionId: 'root', currentSessionId: 'root' } } }

test('只有本插件精确工具的当前线程结构化成功结果能留下预览回执', () => {
  assert.deepEqual(workbenchReceipt(opened), { workbenchSessionId: 'root' })
  assert.deepEqual(workbenchReceipt({ ...opened, tool_response: JSON.stringify(opened.tool_response) }), { workbenchSessionId: 'root' })
  for (const patch of [
    { hook_event_name: 'PreToolUse' }, { tool_name: 'other_open_team_workbench' },
    { session_id: 'another-thread' }, { tool_response: undefined }, { tool_response: '{broken' },
    { tool_response: { isError: true, ...opened.tool_response } },
    { tool_response: { error: 'failed', ...opened.tool_response } },
    { tool_response: { content: [{ type: 'text', text: '已打开工作台' }] } },
    { tool_response: { structuredContent: { sessionId: 'root' } } },
    { tool_response: { structuredContent: { sessionId: 'child', currentSessionId: 'root' } } },
    { tool_response: { structuredContent: { sessionId: 'x'.repeat(161), currentSessionId: 'root' } } },
  ]) assert.deepEqual(workbenchReceipt({ ...opened, ...patch }), {})
})

test('预览回执仅在同根主控去重，失败、其他会话、子线程与转录不冒充成功', () => {
  const receipt = { source: 'hook', type: 'PostToolUse', sessionId: 'root', data: { tool, ...workbenchReceipt(opened) } }
  assert.equal(workbenchOpened([receipt, receipt], 'root'), true)
  for (const patch of [{ source: 'transcript' }, { type: 'PreToolUse' }, { sessionId: 'child' },
    { data: { tool } }, { data: { tool, workbenchSessionId: 'another-root' } }]) {
    assert.equal(workbenchOpened([{ ...receipt, ...patch }], 'root'), false)
  }
  assert.equal(workbenchOpened([receipt], 'other'), false)
})

for (const entry of ['src/hook.mjs', 'dist/hook.mjs']) test(`${entry}：轻量根提示、成功去重与子线程零注入`, async t => {
  const directory = await mkdtemp(join(tmpdir(), 'agent-teams-bootstrap-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const run = input => new Promise((resolveRun, reject) => {
    const child = spawn(process.execPath, [resolve(entry)], { env: { ...process.env, CODEX_AGENT_TEAMS_DATA: directory } })
    let stdout = ''
    child.stdout.on('data', chunk => { stdout += chunk })
    child.on('error', reject)
    child.on('close', code => resolveRun({ code, output: JSON.parse(stdout) }))
    child.stdin.end(JSON.stringify(input))
  })
  const prompt = { hook_event_name: 'UserPromptSubmit', session_id: 'root', prompt: '秘密原文不进入提示' }
  const first = await run(prompt), text = first.output.hookSpecificOutput.additionalContext
  assert.ok(text.length < 600)
  assert.equal(text.includes(prompt.prompt), false)
  assert.match(text, /open_team_workbench/)
  assert.deepEqual((await run({ hook_event_name: 'SubagentStart', session_id: 'root', agent_id: 'worker' })).output, {})
  assert.deepEqual((await run({ ...prompt, session_id: 'worker' })).output, {})
  await run(opened)
  assert.match((await run(prompt)).output.hookSpecificOutput.additionalContext, /不重复打开/)
  assert.deepEqual((await run({ hook_event_name: 'SessionStart', source: 'compact', session_id: 'root' })).output, {})
  const { events } = await new EventStore(directory).read()
  assert.equal(JSON.stringify(events).includes(prompt.prompt), false)
  assert.equal(events.some(event => event.type === 'TeamWorkCreated'), false)
})
