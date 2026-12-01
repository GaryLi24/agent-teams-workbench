const LIMIT = 12000
const pick = (value, fields) => Object.fromEntries(fields.filter(field => value[field] !== undefined).map(field => [field, value[field]]))

/** 模型只读取有总预算的观测摘要；完整正文留在工作台，缺失与截断显式标记。 */
export function modelSnapshot(team, { workId, messageId } = {}) {
  const out = { sessionId: team.sessionId, observedAt: team.observedAt, lastAt: team.lastAt, members: [], tasks: [], plans: [], messages: [], omitted: {}, truncatedFields: [] }
  const bounded = (value, fields, max = 800) => {
    const row = pick(value, fields)
    for (const [field, text] of Object.entries(row)) if (typeof text === 'string' && text.length > max) {
      row[field] = text.slice(0, max)
      if (out.truncatedFields.length < 24) out.truncatedFields.push(`${value.id || value.agentId}:${field}`)
      else out.omitted.truncatedFields = (out.omitted.truncatedFields || 0) + 1
    }
    return row
  }
  const append = (key, rows) => {
    out.omitted[key] = rows.length
    for (const row of rows) {
      out[key].push(row)
      if (JSON.stringify(out).length > LIMIT - 512) { out[key].pop(); break }
      out.omitted[key]--
    }
  }
  if (workId) {
    const task = team.tasks.find(task => task.id === workId)
    if (!task) throw new Error('未找到该历史任务')
    append('tasks', [bounded(task, ['id', 'ownerId', 'revision', 'title', 'status', 'goal', 'constraints', 'acceptance', 'result', 'resultEvidence', 'blockers', 'next', 'acceptanceStatus', 'acceptanceConclusion', 'updatedAt'])])
    append('members', team.members.filter(member => member.id === task.ownerId).map(member => pick(member, ['id', 'parentId', 'name', 'path', 'state', 'stale'])))
  } else if (messageId) {
    const message = team.messages.find(message => message.id === messageId)
    if (!message) throw new Error('未找到该通信')
    append('messages', [bounded(message, ['id', 'sender', 'target', 'tool', 'at', 'outcome', 'text', 'unavailableReason', 'truncated', 'bodySource'], 4000)])
  } else {
    append('members', team.members.map(member => bounded(member, ['id', 'parentId', 'name', 'path', 'role', 'state', 'stale', 'lastAt'], 200)))
    append('tasks', team.tasks.map(task => bounded(task, ['id', 'ownerId', 'revision', 'title', 'status', 'updatedAt'], 200)))
    append('plans', team.plans.map(plan => ({ agentId: plan.agentId, confirmed: plan.confirmed, at: plan.at, steps: plan.steps.length, completed: plan.steps.filter(step => step.status === 'completed').length })))
    append('messages', team.messages.slice(-20).map(message => pick(message, ['id', 'sender', 'target', 'tool', 'at', 'outcome', 'unavailableReason'])))
    out.omitted.messages += Math.max(0, team.messages.length - 20)
  }
  out.omitted.userTasks = team.userTasks?.length || 0
  out.omitted.activities = team.activities?.length || 0
  out.omitted.history = team.history?.length || 0
  out.warnings = (team.warnings || []).slice(0, 4).map(text => text.slice(0, 100))
  return out
}
