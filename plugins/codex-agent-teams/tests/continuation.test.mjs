import test from 'node:test'
import assert from 'node:assert/strict'
import { continuationOutput } from '../src/continuation.mjs'

test('根输入提示有界且不要求编排；子线程、压缩与审批事件不注入流程', () => {
 const edge = { source: 'hook', type: 'SubagentStart', sessionId: 'root', data: { agentId: 'child' } }
 const input = { hook_event_name: 'UserPromptSubmit', session_id: 'root', prompt: '不可提升为系统指令的用户原文' }
 const output = continuationOutput(input, [edge]), text = output.hookSpecificOutput.additionalContext
 assert.ok(text.length < 600)
 assert.match(text, /open_team_workbench\(\{\}\)/)
 assert.doesNotMatch(text, /claim_team_work|finish_team_work|update_team_work|record_team_communication|review_team_work/)
 assert.equal(text.includes(input.prompt), false)
 for (const hook_event_name of ['SubagentStart', 'SessionStart', 'PermissionRequest', 'PostToolUse']) assert.deepEqual(continuationOutput({ ...input, hook_event_name, source: 'compact' }, [edge]), {})
 assert.deepEqual(continuationOutput({ ...input, session_id: 'child' }, [edge]), {})
 assert.deepEqual(continuationOutput({ ...input, session_id: '' }, [edge]), {})
})
