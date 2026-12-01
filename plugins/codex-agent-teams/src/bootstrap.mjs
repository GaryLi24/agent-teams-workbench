const openTool = 'mcp__codex_agent_teams__open_team_workbench'

/** 仅保留本插件公开工具的结构化成功回执，不保存其他工具正文。 */
export function workbenchReceipt(input) {
  if (input.hook_event_name !== 'PostToolUse' || input.tool_name !== openTool) return {}
  let response = input.tool_response
  if (typeof response === 'string') {
    try { response = JSON.parse(response) } catch { return {} }
  }
  const team = response?.structuredContent
  if (!response || response.isError || response.error || !team || team.currentSessionId !== input.session_id || team.sessionId !== input.session_id ||
      typeof team.sessionId !== 'string' || !team.sessionId || team.sessionId.length > 160) return {}
  return { workbenchSessionId: team.sessionId }
}

/** 成功返回过预览不代表用户已展开或当前仍可见；子线程回执不替主控去重。 */
export function workbenchOpened(events, sessionId) {
  return events.some(e => e.source === 'hook' && e.type === 'PostToolUse' && e.sessionId === sessionId &&
    e.data?.tool === openTool && e.data.workbenchSessionId === sessionId)
}

/** 只预置一次可视化入口，不增加登记或协作流程。 */
export function nativeTeamBootstrap(opened = false) {
  return `Agent Teams 可视化提示：本插件只观测，不授予创建成员或发送消息权限。按用户与宿主原有规则执行任务，无需额外读取技能或编排文档。${opened ? '当前根对话已有工作台成功回执，不重复打开；用户要求重开时正常处理。' : '首次原生 spawn_agent 成功后，仅根主控在同一轮调用一次 open_team_workbench({})；工具从宿主取得当前身份，无需先查询快照。普通无子 Agent 的任务不自动打开；用户明确不要自动打开时跳过。失败不重试、不阻塞原任务。'}不要为了展示创建任务卡、登记承接或验收、补录通信、读取全量日志或改变原生等待策略。子线程不调用本插件。工作台自行读取观测数据，未捕获的正文保持缺失。`;
}
