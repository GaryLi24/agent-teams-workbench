/**
 * 目标时间线：从根会话事件派生「用户指令 → 任务拆解」，只读，不改写官方投影。
 *
 * 官方团队任务没有 createdAt／来源消息／turn 字段，所以归属只能靠可核对的事件证据：
 * 1) tool：同一 turn 内唯一一个 team_task_create 调用，其 subject 与该任务首次快照完全相等；
 * 2) source：description 中显式引用本根会话的真实用户消息 ID；
 * 3) window：首次出现轮次只有一条用户指令时作为候选归组，不支撑确定完成数；
 * 4) none：后台轮次、多条同轮输入或证据缺失，进入「未归属」分组。
 */

import { isTaskDispatchTemplate } from './dispatch-templates.mjs'

/** 指令文本上限；正文更长的只保留前缀并标记截断。 */
const MAX_TEXT = 16000
/** 回答单条上限与全部回答总预算；超出按最旧指令丢弃并标记截断。 */
const MAX_ANSWER = 8000
const MAX_ANSWER_TOTAL = 120000
const CREATE_TOOL = 'team_task_create'
const TEXT_BLOCKS = new Set(['text'])
const ATTACHMENT_BLOCKS = new Set(['image', 'file'])

const textOf = content => {
  if (!Array.isArray(content)) return { text: '', attachments: 0 }
  let text = ''
  let attachments = 0
  for (const block of content) {
    if (!block || typeof block !== 'object') continue
    if (TEXT_BLOCKS.has(block.type) && typeof block.text === 'string') text += (text ? '\n' : '') + block.text
    else if (ATTACHMENT_BLOCKS.has(block.type)) attachments += 1
  }
  return { text: text.trim(), attachments }
}

/** 只认消息正文中完整的官方任务 ID；不按标题、关键词、成员或时间猜关联。 */
export function referencedTaskIds(content, tasks) {
  const { text } = textOf(content)
  const tokens = new Set(text.match(/[A-Za-z0-9_-]+/gu) ?? [])
  return tasks.filter(task => task.status !== 'deleted' && tokens.has(task.id)).map(task => task.id)
}

const subjectOf = argumentsText => {
  if (typeof argumentsText !== 'string') return null
  try {
    const parsed = JSON.parse(argumentsText)
    return parsed && typeof parsed === 'object' && typeof parsed.subject === 'string' ? parsed.subject : null
  } catch { return null }
}

/**
 * 目标完成口径：有任务卡时严格按任务卡状态；无任务卡时按该指令所在 turn 的真实结束记录。
 * 缺可信时间戳时 completedAt／durationMs 保持缺省，由界面显示「未记录」，绝不补 0。
 */
function completionOf(instruction, rows, turnEnds, openTurn) {
  if (rows.length > 0) {
    const done = rows.every(row => row.status === 'completed' && ['tool', 'source'].includes(row.confidence))
    const active = rows.some(row => row.status === 'in_progress')
    const times = rows.map(row => row.completedAt).filter(time => Number.isFinite(time) && time > 0)
    const completedAt = done && times.length === rows.length ? Math.max(...times) : undefined
    return {
      status: done ? 'completed' : active ? 'running' : rows.every(row => row.status === 'completed') ? 'unknown' : 'pending',
      basis: 'tasks',
      ...(completedAt === undefined ? {} : { completedAt, ...(instruction.time > 0 ? { durationMs: Math.max(0, completedAt - instruction.time) } : {}) }),
    }
  }
  const end = instruction.turn === null ? undefined : turnEnds.get(instruction.turn)
  if (end !== undefined) {
    return {
      status: end.kind === 'completed' ? 'responded' : 'failed',
      basis: 'turn',
      completedAt: end.time,
      turnEndKind: end.kind,
      ...(instruction.time > 0 ? { durationMs: Math.max(0, end.time - instruction.time) } : {}),
    }
  }
  if (instruction.turn !== null && openTurn === instruction.turn) return { status: 'running', basis: 'turn' }
  return { status: 'unknown', basis: 'none' }
}


/** 成员直派只配对包含它的真实轮次；轮次结束仅说明答复结束，不代表用户目标完成。 */
function presentDirect(members, observations, budget) {
  const bySession = new Map()
  for (const observation of Array.isArray(observations) ? observations : []) {
    if (observation && typeof observation.sessionId === 'string') bySession.set(observation.sessionId, observation)
  }
  const readable = member => member && member.role === 'teammate' && member.subagentMode !== 'one-shot' && member.subagentMode !== 'external'
  const found = []
  let unread = 0
  let windowNote = false
  for (const member of Array.isArray(members) ? members : []) {
    if (!readable(member)) continue
    const observation = bySession.get(member.id)
    if (observation === undefined) { unread += 1; continue }
    if (observation.hasMore) windowNote = true
    const from = Number.isSafeInteger(observation.ownFrom) ? observation.ownFrom : 0
    const events = []
    for (const record of Array.isArray(observation.records) ? observation.records : []) {
      const event = record?.event
      if (event && Number.isFinite(event.time) && event.seq >= from) events.push(event)
    }
    // 官方在轮次开始后写入已消费的 user/message；窗口缺 start 时不借下一轮补配。
    const indexed = []
    const turns = new Map()
    let activeTurn = null
    for (const event of events) {
      if (event.type === 'turn/start') activeTurn = event.data?.turn ?? null
      const turn = activeTurn
      indexed.push({ event, turn })
      if (event.type === 'turn/end') {
        if (event.data?.turn === activeTurn) activeTurn = null
        turns.set(event.data?.turn, event)
      }
    }
    for (const { event, turn } of indexed) {
      if (event.type !== 'user/message' || event.data?.source?.kind !== 'user') continue
      const { text, attachments } = textOf(event.data.content)
      if (isTaskDispatchTemplate(text)) continue
      const endEvent = turn === null ? undefined : turns.get(turn)
      let completion
      if (endEvent !== undefined) {
        const kind = endEvent.data?.reason?.kind ?? 'unknown'
        completion = {
          status: kind === 'completed' ? 'responded' : 'failed',
          basis: 'turn',
          completedAt: endEvent.time,
          turnEndKind: kind,
          ...(event.time > 0 ? { durationMs: Math.max(0, endEvent.time - event.time) } : {}),
        }
      } else {
        completion = { status: turn !== null && member.status === 'running' ? 'running' : 'unknown', basis: turn !== null ? 'turn' : 'none' }
      }
      const nextInput = indexed.find(item => item.event.seq > event.seq && item.event.type === 'user/message' && item.event.data?.source?.kind === 'user')?.event.seq
      const candidates = indexed.filter(item => item.event.type === 'assistant/message' && item.event.seq > event.seq && (nextInput === undefined || item.event.seq < nextInput))
        .map(item => ({ ...item, text: textOf(item.event.data?.message?.content).text })).filter(item => item.text)
      const candidate = candidates.at(-1)
      const answerEnd = candidate?.turn === null ? undefined : turns.get(candidate?.turn)
      const answer = candidate ? { basis: 'window', text: candidate.text, textLength: candidate.text.length, seq: candidate.event.seq, at: candidate.event.time,
        status: answerEnd ? answerEnd.data?.reason?.kind === 'completed' && candidate.event.data?.interrupted !== true ? 'replied' : 'incomplete' : candidate.turn !== null && member.status === 'running' ? 'running' : 'incomplete',
        ...(answerEnd ? { turnEndKind: answerEnd.data?.reason?.kind } : {}) } : undefined
      const clipped = text.length > MAX_TEXT ? text.slice(0, MAX_TEXT) : text
      found.push({
        id: `direct:${member.id}:${event.data.id ?? `seq:${event.seq}`}`,
        kind: 'direct',
        memberId: member.id,
        memberName: member.name,
        seq: event.seq,
        sentAt: event.time,
        turn,
        text: clipped,
        textLength: text.length,
        truncated: text.length > MAX_TEXT,
        attachments,
        tasks: [],
        completion,
        ...(answer ? { answer } : {}),
      })
    }
  }
  found.sort((a, b) => b.sentAt - a.sentAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  for (const goal of found) if (goal.answer) {
    const full = goal.answer.text
    goal.answer.text = full.slice(0, Math.min(MAX_ANSWER, Math.max(0, MAX_ANSWER_TOTAL - budget.used)))
    goal.answer.truncated = goal.answer.text.length < full.length
    budget.used += goal.answer.text.length
  }
  return {
    goals: found,
    total: found.length,
    completed: found.filter(goal => goal.completion.status === 'completed').length,
    omitted: 0,
    unread,
    windowNote,
  }
}

/**
 * 派生一个团队根会话的目标视图。
 * @param rootId 根团队 id（team/task 事件以此区分团队）
 * @param tasks 官方投影里的当前任务快照（只读）
 * @param events 根会话自身事件（已去掉继承前缀）
 * @returns 目标时间线视图；不修改 tasks，也不产生副作用
 */
export function presentGoals(rootId, tasks, events, observations = [], members = []) {
  const instructions = []
  const calls = []
  const firstSeen = new Map()
  const lastSeen = new Map()
  /** 每个任务的真实状态流转（team/task 事件时间），以及当前 completed 连续段的起点。 */
  const taskState = new Map()
  /** turn 结束事件：turn 号 → 真实结束时间与原因。 */
  const turnEnds = new Map()
  /** 根会话 assistant 文本与压缩事件；只用于回答归属，不改官方投影。 */
  const replies = []
  const compactions = []
  let turn = null
  let openTurn = null
  for (const event of Array.isArray(events) ? events : []) {
    if (!event || typeof event.type !== 'string' || !Number.isFinite(event.time)) continue
    if (event.type === 'turn/start') { turn = event.data?.turn ?? null; openTurn = turn; continue }
    if (event.type === 'turn/end') {
      const ended = event.data?.turn ?? null
      if (turn === ended) turn = null
      if (openTurn === ended) openTurn = null
      if (ended !== null) turnEnds.set(ended, { time: event.time, kind: event.data?.reason?.kind ?? 'unknown' })
      continue
    }
    if (event.type === 'assistant/message') {
      // 只取可展示的文本块；reasoning、tool-call、usage、stream 等内部数据一律忽略。
      const content = event.data?.message?.content
      if (!Array.isArray(content)) continue
      const parts = content.filter(block => block && block.type === 'text' && typeof block.text === 'string').map(block => block.text)
      const text = parts.join('\n').trim()
      if (text !== '') replies.push({ seq: event.seq, time: event.time, turn, text, interrupted: event.data?.interrupted === true, taskIds: referencedTaskIds(content, tasks) })
      continue
    }
    if (event.type === 'compaction/end' || event.type === 'compaction/start') { compactions.push(event.seq); continue }
    if (event.type === 'user/message') {
      // 只有真实用户输入才是指令；goal／agent-message／runtime-context 等自动消息必须排除。
      if (event.data?.source?.kind !== 'user') continue
      const { text, attachments } = textOf(event.data.content)
      instructions.push({ id: event.data.id ?? `seq:${event.seq}`, seq: event.seq, time: event.time, turn, text, attachments })
      continue
    }
    if (event.type === 'tool/call') {
      if (event.data?.name !== CREATE_TOOL) continue
      const subject = subjectOf(event.data.arguments)
      if (subject === null) continue
      calls.push({ turn: event.data.turn ?? null, subject, seq: event.seq, used: false })
      continue
    }
    if (event.type === 'team/task') {
      const data = event.data
      if (!data || data.teamId !== rootId || !data.task || typeof data.task.id !== 'string') continue
      if (data.version !== 2) throw Object.assign(new Error('团队日志版本不受支持'), { code: 'TEAM_EVENT_VERSION' })
      const id = data.task.id
      if (!firstSeen.has(id)) firstSeen.set(id, { seq: event.seq, time: event.time, turn, subject: typeof data.task.subject === 'string' ? data.task.subject : '' })
      lastSeen.set(id, event.time)
      const status = data.task.status === 'completed' ? 'completed' : data.task.status === 'in_progress' ? 'in_progress' : data.task.status === 'deleted' ? 'deleted' : 'pending'
      let state = taskState.get(id)
      if (state === undefined) {
        state = { status: undefined, ownerId: undefined, completedAt: undefined, transitions: [] }
        taskState.set(id, state)
      }
      if (state.status !== status || state.ownerId !== data.task.ownerId) {
        state.transitions.push({ status, time: event.time, ...(data.task.ownerId ? { ownerId: data.task.ownerId } : {}) })
        state.ownerId = data.task.ownerId
        while (state.transitions.length > 12) state.transitions.shift()
        state.status = status
      }
      if (status === 'completed') {
        // 重开后再完成时，以当前这次进入 completed 的真实事件时间为准。
        if (state.completedAt === undefined) state.completedAt = event.time
      } else state.completedAt = undefined
    }
  }

  const current = new Map((Array.isArray(tasks) ? tasks : []).filter(task => task && task.status !== 'deleted').map(task => [task.id, task]))
  const instructionById = new Map(instructions.map(instruction => [instruction.id, instruction]))
  const inTurn = new Map()
  for (const instruction of instructions) {
    if (instruction.turn === null) continue
    const rows = inTurn.get(instruction.turn) ?? []
    rows.push(instruction)
    inTurn.set(instruction.turn, rows)
  }
  const soleInTurn = turn => inTurn.get(turn)?.length === 1 ? inTurn.get(turn)[0] : undefined

  const children = new Map()
  const unattributed = []
  const push = (instruction, task) => {
    const rows = children.get(instruction.id)
    if (rows) rows.push(task)
    else children.set(instruction.id, [task])
  }
  for (const task of current.values()) {
    const seen = firstSeen.get(task.id)
    const blockedBy = Array.isArray(task.blockedBy) ? task.blockedBy : []
    const row = {
      id: task.id,
      subject: typeof task.subject === 'string' ? task.subject : '',
      status: task.status === 'completed' ? 'completed' : task.status === 'in_progress' ? 'in_progress' : 'pending',
      ...(task.ownerId ? { ownerId: task.ownerId } : {}),
      ...(task.ownerName ? { ownerName: task.ownerName } : {}),
      firstSeenAt: seen?.time ?? 0,
      updatedAt: lastSeen.get(task.id) ?? seen?.time ?? 0,
      ...(task.status === 'completed' && taskState.get(task.id)?.completedAt !== undefined ? { completedAt: taskState.get(task.id).completedAt } : {}),
      transitions: taskState.get(task.id)?.transitions ?? [],
      blockedBy,
      blocked: task.status !== 'completed' && blockedBy.some(id => current.get(id)?.status !== 'completed'),
    }
    const match = seen === undefined ? [] : calls.filter(call => !call.used && call.turn === seen.turn && call.subject === seen.subject)
    let target
    let confidence = 'none'
    const source = typeof task.description === 'string' ? task.description.match(/^来源指令：([^\s]+)\s*$/mu)?.[1] : undefined
    if (source && instructionById.has(source)) { target = instructionById.get(source); confidence = 'source' }
    if (target === undefined && match.length === 1) {
      match[0].used = true
      const owner = soleInTurn(match[0].turn)
      if (owner && owner.seq < match[0].seq) { target = owner; confidence = 'tool' }
    }
    if (target === undefined && seen !== undefined && seen.turn !== null) {
      const owner = soleInTurn(seen.turn)
      if (owner && owner.seq < seen.seq) { target = owner; confidence = 'window' }
    }
    const attributed = { ...row, confidence }
    if (target === undefined) unattributed.push(attributed)
    else push(target, attributed)
  }

  const bySeqDesc = (a, b) => b.seq - a.seq
  const ordered = [...instructions].sort(bySeqDesc)
  /**
   * 回答归属：窗口 = (本条指令 seq, 下一条根用户指令 seq)，取窗口内 seq 最大且文本非空的
   * assistant/message；subagent-settled、runtime-context 等非 user-source 消息不会切开窗口。
   */
  const answerOf = new Map()
  const roots = [...instructions].sort((a, b) => a.seq - b.seq)
  for (let index = 0; index < roots.length; index += 1) {
    const instruction = roots[index]
    const nextSeq = roots[index + 1]?.seq
    const inWindow = seq => seq > instruction.seq && (nextSeq === undefined || seq < nextSeq)
    const taskIds = new Set((children.get(instruction.id) ?? []).filter(task => task.confidence !== 'window').map(task => task.id))
    const related = replies.filter(reply => reply.seq > instruction.seq && reply.taskIds.some(id => taskIds.has(id)))
    const candidate = related.at(-1) ?? replies.filter(reply => inWindow(reply.seq)).at(-1)
    const basis = related.length > 0 ? 'task-reference' : 'window'
    if (candidate !== undefined) {
      const end = candidate.turn === null ? undefined : turnEnds.get(candidate.turn)
      const base = { text: candidate.text, seq: candidate.seq, at: candidate.time, turn: candidate.turn, basis }
      if (end !== undefined) {
        answerOf.set(instruction.id, end.kind === 'completed' && !candidate.interrupted
          ? { ...base, status: 'replied', turnEndKind: end.kind }
          : { ...base, status: 'incomplete', turnEndKind: end.kind })
      } else if (candidate.turn !== null && openTurn === candidate.turn) {
        answerOf.set(instruction.id, { ...base, status: 'running' })
      } else {
        // 有文本但没有闭合 turn 记录：不冒充已回复，如实标为状态未记录。
        answerOf.set(instruction.id, { ...base, status: 'incomplete' })
      }
      continue
    }
    if (compactions.some(inWindow)) answerOf.set(instruction.id, { status: 'unavailable' })
    else if (instruction.turn !== null && openTurn === instruction.turn) answerOf.set(instruction.id, { status: 'waiting' })
    else answerOf.set(instruction.id, { status: 'none' })
  }
  // 回答预算严格最新优先：一旦某条放不进剩余预算，就把该条截到剩余额度（可为 0），
  // 其后所有更旧回答一律省略；不再回头寻找更小、更旧仍能放下的回答。
  let answerBudget = 0
  let answerBudgetExhausted = false
  const built = ordered.map(instruction => {
    const rows = (children.get(instruction.id) ?? []).sort((a, b) => a.firstSeenAt - b.firstSeenAt)
    const text = instruction.text.length > MAX_TEXT ? instruction.text.slice(0, MAX_TEXT) : instruction.text
    const rawAnswer = answerOf.get(instruction.id)
    let answer
    if (rawAnswer !== undefined && rawAnswer.text !== undefined) {
      const original = rawAnswer.text
      let clipped = original.length > MAX_ANSWER ? original.slice(0, MAX_ANSWER) : original
      let truncated = clipped.length < original.length
      if (answerBudgetExhausted) {
        clipped = ''
        truncated = true
      } else {
        const room = Math.max(0, MAX_ANSWER_TOTAL - answerBudget)
        if (clipped.length > room) {
          clipped = clipped.slice(0, room)
          truncated = true
          answerBudgetExhausted = true
        }
        answerBudget += clipped.length
      }
      answer = { ...rawAnswer, text: clipped, textLength: original.length, truncated }
    } else answer = rawAnswer
    return {
      id: instructionById.get(instruction.id).id,
      kind: 'root',
      seq: instruction.seq,
      sentAt: instruction.time,
      turn: instruction.turn,
      text,
      textLength: instruction.text.length,
      truncated: instruction.text.length > MAX_TEXT,
      attachments: instruction.attachments,
      tasks: rows,
      completion: completionOf(instruction, rows, turnEnds, openTurn),
      ...(answer === undefined ? {} : { answer }),
    }
  })
  const kept = built
  const omittedInstructions = 0
  const budget = { used: answerBudget }
  const direct = presentDirect(members, observations, budget)
  answerBudget = budget.used
  const selectedReplies = new Set([...answerOf.values()].map(answer => answer.seq))
  const extraReplies = replies.filter(reply => !selectedReplies.has(reply.seq))
  const merged = [...kept, ...direct.goals].sort((a, b) => b.sentAt - a.sentAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const rootCompleted = built.filter(goal => goal.completion.status === 'completed').length
  return {
    instructions: merged,
    // 时间窗只取最后一次回复，其他真实回复仍需可检索；复用剩余回答预算，不新增读取。
    replies: extraReplies.slice(-80).reverse().map(reply => {
      const original = reply.text
      const room = Math.max(0, MAX_ANSWER_TOTAL - answerBudget)
      const text = original.slice(0, Math.min(MAX_ANSWER, room))
      answerBudget += text.length
      const end = reply.turn === null ? undefined : turnEnds.get(reply.turn)
      return { id: `reply:${reply.seq}`, seq: reply.seq, at: reply.time, text, textLength: original.length,
        truncated: text.length < original.length, taskIds: reply.taskIds,
        status: end ? end.kind === 'completed' && !reply.interrupted ? 'replied' : 'incomplete' : reply.turn !== null && openTurn === reply.turn ? 'running' : 'incomplete',
        ...(end ? { turnEndKind: end.kind } : {}),
      }
    }).reverse(),
    omittedReplies: Math.max(0, extraReplies.length - 80),
    unattributed: unattributed.sort((a, b) => a.firstSeenAt - b.firstSeenAt),
    readability: built.length === 0 && direct.goals.length === 0 ? 'no-instructions' : 'full',
    omittedInstructions,
    counts: { instructions: built.length + direct.total, completed: rootCompleted + direct.completed },
    ...(direct.omitted > 0 ? { directOmitted: direct.omitted } : {}),
    ...(direct.unread > 0 ? { membersUnread: direct.unread } : {}),
    ...(direct.windowNote ? { windowNote: true } : {}),
  }
}
