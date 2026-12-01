import assert from 'node:assert/strict'
import { test } from 'node:test'
import { teamIntent } from '../authorization.mjs'

test('唯一指令、首尾标记和明确中英文祈使句支持组队', () => {
  for (const text of ['/agent-teams', '/agent-teams 完成登录页', '完成登录页 /agent-teams', '请使用智能体团队完成这个需求', '现在开启智能体团队', 'Please use agent teams to review this change']) {
    assert.equal(teamIntent(text), true, text)
  }
})

test('讨论、代码、引用、否定、路径和类似指令不授权', () => {
  for (const text of ['/agents-team', '/agents-team 完成登录页', '完成登录页 /agents-team', '支持 /agent-teams 指令对吧？', '这个智能体团队功能要怎么开发', '请实现使用智能体团队的插件', '不要使用智能体团队', '请先别开启智能体团队 /agent-teams', '`/agent-teams`', '“/agent-teams”', '> /agent-teams', '```\n/agent-teams\n```', '/tmp/agent-teams', '/agents-teams', '解释 agent teams', '请使用智能体团队是不是必须开插件']) {
    assert.equal(teamIntent(text), false, text)
  }
})

