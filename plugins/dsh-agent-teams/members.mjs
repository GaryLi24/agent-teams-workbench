/** 从官方目录构造工作台身份；路径缺失时按官方规则使用会话 ID，不用标签冒充名字。 */
export function directoryMembers(rootId, descendants, agents) {
  const members = [{ id: rootId, name: 'lead', role: 'lead', phase: 'active', diagnostics: [] }]
  for (const row of descendants) {
    const diagnostic = row.kind === 'diagnostic'
    const live = agents?.get(row.id)
    members.push({ id: row.id, name: row.path ?? row.id, role: 'teammate',
      parentSessionId: row.parentId, depth: row.depth,
      phase: diagnostic ? 'failed' : 'active',
      status: diagnostic ? 'failed' : live?.status === 'running' ? 'running' : 'inactive',
      source: 'subagent', subagentMode: diagnostic ? undefined : row.mode,
      description: diagnostic ? undefined : row.label,
      diagnostics: diagnostic ? [row.reason] : [],
    })
  }
  return members
}

/** 动态提示只能同步读取；保留已驻留目录，不为了补齐提示加载或恢复冷 Agent。 */
export function residentMembers(ctx, root) {
  const rows = [], visited = new Set([root.id])
  const walk = (session, parentPath, depth) => {
    const catalog = ctx.sessionProjections.snapshot(session, ['subagentCatalog']).values.subagentCatalog ?? []
    for (const entry of catalog) {
      if (visited.has(entry.id)) continue
      visited.add(entry.id)
      const path = parentPath !== undefined && entry.name ? [parentPath, entry.name].filter(Boolean).join('/') : undefined
      rows.push({ ...entry, kind: 'child', parentId: session.id, depth, path })
      const child = ctx.sessions.get(entry.id)
      if (child && entry.mode !== 'external') walk(child, path, depth + 1)
    }
  }
  walk(root.session, '', 1)
  return directoryMembers(root.id, rows, ctx.agents).map(member => ({ ...member,
    status: ctx.agents.get(member.id)?.status === 'running' ? 'running' : 'inactive',
  }))
}
