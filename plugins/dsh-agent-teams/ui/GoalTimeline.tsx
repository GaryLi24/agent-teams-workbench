import { useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { Input, MarkdownText, StateDot, Tooltip, extractMarkdownPlainText } from '@deepseek-ai/dsh-client-ui-primitives'
import type { TeamBriefView, TeamGoalAnswerView, TeamGoalTaskView, TeamGoalsView, TeamMemberView, TeamView } from './types'
import type { TeamActionProps } from './TeamAction'
import { AgentSymbol, agentColorStyle, agentSymbolRole, type AgentSymbolRole } from './AgentSymbol'
import { taskReading } from './FieldJournal'
import { workstreams, workstreamState, type Workstream } from './workstreams'
import css from './GoalTimeline.module.css'
import type { SessionStatusSnapshot } from '@deepseek-ai/dsh-client-ui-session-status/client'
import { memberVisualState, visualStateLabel } from './member-state'
import { prerequisites, prerequisiteStateKey } from './prerequisites'

export interface GoalUiState { listScroll: number; goalFocus: string; taskFocus: string; search?: string; status?: string; limit?: number }
const time = (at: number) => at > 0 ? new Date(at).toLocaleString(undefined, { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '时间未记录'
const taskStatus = (task: TeamGoalTaskView) => task.status === 'completed' ? '已完成' : task.status === 'in_progress' ? '进行中（任务卡）' : task.blocked ? '等待前置' : task.ownerId || task.ownerName ? '已分配，待开始' : '待分配'
const dot = (status: string) => status === 'completed' ? 'done' : status === 'running' || status === 'in_progress' ? 'ongoing' : 'idle'
const plain = (text: string) => extractMarkdownPlainText(text).replace(/\s+/gu, ' ').trim()

/** 回复的结束状态独立于业务完成，保留中止／失败等真实区别。 */
function answerState(answer: TeamGoalAnswerView, t: TeamActionProps['t']) {
  if (answer.status === 'replied') return '该轮已回复'
  if (answer.status === 'running') return '回复中'
  if (answer.status === 'waiting') return '等待回复'
  if (answer.status === 'unavailable') return '回复记录不在当前窗口'
  if (answer.status === 'none') return '尚无回复'
  const keys = { error: 'goal.answer.end.error', aborted: 'goal.answer.end.aborted', interrupted: 'goal.answer.end.interrupted', forked: 'goal.answer.end.forked', 'max-tokens': 'goal.answer.end.max-tokens', blocked: 'goal.answer.end.blocked' } as const
  return t(keys[answer.turnEndKind as keyof typeof keys] ?? 'goal.answer.unknown')
}

function Progress({ row }: { row: Workstream }) {
  const state = workstreamState(row)
  if (!state.total) return <span className={css.muted}>未登记执行步骤</span>
  return <span className={css.progressWrap}>
    <span className={css.progress} data-completed={state.done > 0 || undefined} data-active={state.active > 0 || undefined} role="progressbar" aria-label="执行步骤" aria-valuemin={0} aria-valuemax={state.total} aria-valuenow={state.done}
      aria-valuetext={`完成 ${state.done} / ${state.total}，进行中 ${state.active}，受阻 ${state.blocked}`}>
      <span data-part="done" style={{ width: `${state.done / state.total * 100}%` }} />
      <span data-part="active" style={{ width: `${state.active / state.total * 100}%` }} />
    </span><span>{state.done} / {state.total} 步骤</span>
  </span>
}

/** 用户需求是阅读主轴，执行卡和通信是其证据；此组件没有任何任务写操作。 */
export function GoalTimeline({ goals, view, brief, roles, tones, selectedId, selectedTaskId, sessionStatus, ui, onSelect, onTask, onMember, t }: {
  goals?: TeamGoalsView; view: TeamView; brief: TeamBriefView | null
  roles: ReadonlyMap<string, AgentSymbolRole>; tones: ReadonlyMap<string, number>; readOnly?: boolean
  selectedId?: string; selectedTaskId?: string; sessionStatus?: SessionStatusSnapshot; ui: MutableRefObject<GoalUiState>
  onSelect: (id: string | undefined) => void; onTask: (id: string) => void; onMember: (member: TeamMemberView) => void; t: TeamActionProps['t']
}) {
  const list = useRef<HTMLDivElement>(null), detail = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null)
  const [search, setSearch] = useState(ui.current.search ?? ''), [filter, setFilter] = useState(ui.current.status ?? 'all'), [limit, setLimit] = useState(ui.current.limit ?? 30)
  const rows = useMemo(() => workstreams(view, brief), [view, brief])
  const needle = search.trim().toLocaleLowerCase()
  const filtered = rows.filter(row => !row.unlinked && (!needle || [row.title, ...row.instructions.map(goal => goal.text), ...row.tasks.map(task => task.subject), ...row.instructions.map(goal => goal.answer?.text ?? ''), ...row.replies.map(reply => reply.text ?? '')].some(text => text.toLocaleLowerCase().includes(needle)))
    && (filter === 'all' || (filter === 'attention' ? ['blocked', 'failed', 'unknown'].includes(workstreamState(row).status) : filter === workstreamState(row).status)))
  const rawUnlinked = rows.find(row => row.unlinked)
  const matches = (text: string) => !needle || text.toLocaleLowerCase().includes(needle)
  const unlinked = rawUnlinked && needle ? { ...rawUnlinked, tasks: rawUnlinked.tasks.filter(task => matches(task.subject)),
    messages: rawUnlinked.messages.filter(message => matches(message.content.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n'))),
    replies: rawUnlinked.replies.filter(reply => matches(reply.text ?? '')) } : rawUnlinked
  const selected = selectedId === '__unlinked__' ? unlinked : rows.find(row => row.id === selectedId || row.instructions.some(goal => goal.id === selectedId))
  const labels = { code: { copyLabel: t('markdown.copy'), copiedLabel: t('markdown.copied') }, footnotes: t('markdown.footnotes') }
  const memberOf = (task: TeamGoalTaskView) => {
    const source = view.tasks.find(row => row.id === task.id) ?? task
    return view.members.find(member => source.ownerId ? member.id === source.ownerId : member.name === source.ownerName)
  }
  const owner = (member: TeamMemberView) => <button type="button" className={css.owner} onClick={() => onMember(member)} data-agent-owner={member.id}
    style={agentColorStyle(roles.get(member.name) ?? agentSymbolRole(member), tones.get(member.name))}>
    <AgentSymbol className={css.ownerIcon} role={roles.get(member.name) ?? agentSymbolRole(member)} tone={tones.get(member.name)} state="inactive" />{member.name}
  </button>
  const current = (row: Workstream) => row.reading?.now ?? row.tasks.filter(task => task.status === 'in_progress').map(task => {
    const source = view.tasks.find(item => item.id === task.id)
    return source ? taskReading(brief, source)?.now ?? source.subject : task.subject
  }).slice(0, 2).join('；')

  useLayoutEffect(() => {
    if (selected) {
      // 聚焦只用于播报新任务，不允许浏览器顺带滚动浮窗外层并裁掉返回栏。
      title.current?.focus({ preventScroll: true })
      detail.current?.scrollTo?.(0, 0)
      return
    }
    if (!list.current) return
    list.current.scrollTop = ui.current.listScroll
    const focus = Array.from(list.current.querySelectorAll<HTMLElement>('[data-goal-row]')).find(node => node.dataset.goalRow === ui.current.goalFocus)?.querySelector<HTMLElement>('button')
    focus?.focus(); ui.current.goalFocus = ''
  }, [selected?.id, ui])
  useLayoutEffect(() => {
    if (!selectedTaskId || !detail.current) return
    const node = Array.from(detail.current.querySelectorAll<HTMLDetailsElement>('[data-goal-task]')).find(node => node.dataset.goalTask === selectedTaskId)
    if (node) { node.open = true; node.querySelector('summary')?.focus(); node.scrollIntoView?.({ block: 'nearest' }) }
  }, [selectedTaskId, selected?.id])

  if (selected) {
    const state = workstreamState(selected)
    const replyRows = new Map<string, { answer: TeamGoalAnswerView; label: string }>()
    for (const goal of selected.instructions) if (goal.answer) {
      const key = `${goal.kind === 'direct' ? goal.memberId : 'root'}:${goal.answer.seq ?? goal.id}`
      const label = `${goal.kind === 'direct' ? goal.memberName : '主控'} · ${goal.answer.basis === 'task-reference' ? '关联步骤的回复' : '该次输入后的回复（对应未核对）'}`
      if (!replyRows.has(key) || goal.answer.basis === 'task-reference') replyRows.set(key, { answer: goal.answer, label })
    }
    for (const reply of selected.replies) replyRows.set(reply.id, { answer: reply,
      label: selected.unlinked ? '未关联的主控回复' : selected.inferredReplies.has(reply.id) ? '按内容关联的回复（待核对）' : '关联步骤的主控回复' })
    const memberLink = (name: string) => {
      const member = view.members.find(row => row.name === name)
      return member ? <button type="button" className={css.participant} onClick={() => onMember(member)}>{name}</button> : <span>{name}</span>
    }
    return <div className={css.detail} data-goal-detail={selected.id}>
      <div className={css.detailBar}><button type="button" className={css.back} onClick={() => { ui.current.goalFocus = selected.id; onSelect(undefined) }}>‹ 任务列表</button><span className={css.state} data-state={state.status}><StateDot state={dot(state.status)} />{selected.unlinked ? '关联未核对' : state.label}</span></div>
      <div ref={detail} className={css.detailBody} key={selected.id}>
      <header className={css.taskHeading}>
        <div className={css.eyebrow}><span>{selected.unlinked ? '待关联记录' : '任务概括'}</span>{!selected.unlinked && <time>{time(selected.instructions[0]!.sentAt)}</time>}</div>
        <h3 ref={title} tabIndex={-1} className={css.detailTitle}>{selected.title}</h3>
        {!selected.unlinked && <div className={css.detailMeta}><Progress row={selected} />{selected.inferredTasks.size > 0 && <span>关联待核对</span>}</div>}
      </header>
      {current(selected) && <div className={css.current} data-workstream-now><span className={css.fieldLabel}>当前进展</span><p>{current(selected)}</p></div>}
      {(selected.reading?.blocker || selected.reading?.next) && <details className={css.followup} data-task-followup>
        <summary>{selected.reading.blocker ? '有阻断' : '下一步'}{selected.reading.blocker && selected.reading.next ? ' · 下一步' : ''}</summary>
        <dl>{selected.reading.blocker && <div><dt>阻断</dt><dd>{selected.reading.blocker}</dd></div>}{selected.reading.next && <div><dt>下一步</dt><dd>{selected.reading.next}</dd></div>}</dl>
      </details>}

      {selected.instructions.length > 0 && <details className={css.originGroup} aria-label="需求与补充" data-task-originals>
        <summary><span className={css.disclosureTitle}>用户原话{selected.instructions.length > 1 && <small> +{selected.instructions.length - 1} 次补充</small>}</span></summary>
        {selected.instructions.map((goal, index) => <article key={goal.id} className={css.original} data-original-instruction={goal.id}>
          <header>{index === 0 ? '最初需求' : '补充'} · {time(goal.sentAt)}{goal.kind === 'direct' ? ` · 发给 ${goal.memberName}` : ''}</header>
          <p className={css.originalText}>{goal.text || `附件 ${goal.attachments} 个`}</p>
          {goal.truncated && <p className={css.muted}>原文共 {goal.textLength} 字，当前记录窗口已截断。</p>}
          {goal.attachments > 0 && goal.text && <p className={css.muted}>附 {goal.attachments} 个附件（此处仅展示文字）</p>}
        </article>)}
      </details>}

      <section className={css.section} aria-label="拆分执行"><h4>拆分执行 <span>{selected.tasks.length}</span></h4>
        {!selected.tasks.length && <p className={css.muted}>尚无可关联的执行步骤。{state.status === 'responded' ? '主控已回复，完成状态未登记。' : ''}</p>}
        <ol className={css.steps}>{selected.tasks.map(task => {
          const member = memberOf(task), source = view.tasks.find(row => row.id === task.id), reading = source ? taskReading(brief, source) : undefined
          const memberState = member ? memberVisualState(member, sessionStatus?.get(member.id)) : undefined
          const deps = prerequisites(task, view), waiting = deps.filter(dep => dep.status !== 'completed')
          const depLink = (dep: (typeof deps)[number]) => dep.openable ? <button key={dep.id} type="button" onClick={() => onTask(dep.id)}>{dep.subject} · {t(prerequisiteStateKey(dep.status))}{dep.ownerName ? ` · ${dep.ownerName}` : ''}</button>
            : <span key={dep.id}>{dep.subject ?? '前置记录'} · {t(prerequisiteStateKey(dep.status))}</span>
          return <li key={task.id} className={css.step}>
            <details data-goal-task={task.id}>
              <summary><span className={css.stepHeading}><StateDot className={css.statusDot} state={dot(task.status)} /><span className={css.stepTitle}>{reading?.title ?? task.subject}</span><span className={css.stepStatus}>{taskStatus(task)}</span></span>
                <span className={css.stepOwner}>{member ? owner(member) : <span className={css.muted}>{task.ownerName ?? '未分配'}</span>}{task.status === 'completed' && task.completedAt !== undefined && <span className={css.muted}> · 完成于 {time(task.completedAt)}</span>}{member && memberState && ['failed', 'awaiting', 'provisioning'].includes(memberState) && <span className={css.muted}> · {visualStateLabel(memberState, t, sessionStatus?.get(member.id)?.pendingInteraction?.kind)}</span>}</span>
              </summary>
              <div className={css.stepBody}>
                {selected.inferredTasks.has(task.id) && <p className={css.muted}>此步骤与需求的关联待核对</p>}
                {reading?.now && <p>{reading.now}</p>}{reading?.done && <p>成员记录：{reading.done}</p>}
                {deps.length > 0 && <div className={css.dependencies}>全部前置：{deps.map(depLink)}</div>}
                {task.transitions?.length ? <details className={css.source}><summary>状态记录 · {task.transitions.length}</summary><ol className={css.transitions} aria-label="状态流转">{task.transitions.map((transition, i) => <li key={i}>{time(transition.time)} · {transition.status === 'completed' ? '已完成' : transition.status === 'in_progress' ? '进行中' : transition.status === 'deleted' ? '已删除' : '待处理'} · {transition.ownerId ? view.members.find(member => member.id === transition.ownerId)?.name ?? '历史成员（不在当前目录）' : '未分配'}</li>)}</ol></details> : <p className={css.muted}>未记录状态流转时间</p>}
                {source && <details className={css.source}><summary>步骤原文</summary><p className={css.originalText}>{source.subject}{'\n\n'}{source.description}</p></details>}
              </div>
            </details>
            {task.status !== 'completed' && waiting.length > 0 && <div className={css.waiting} data-prerequisites>{task.status === 'in_progress' ? '执行中；以下前置仍未完成' : '等待前置'}<div className={css.dependencies}>{waiting.slice(0, 3).map(depLink)}{waiting.length > 3 && <span>另 {waiting.length - 3} 项前置，展开步骤查看</span>}</div></div>}
          </li>
        })}</ol>
      </section>

      {(Boolean(selected.reading?.done) || replyRows.size > 0) && <details className={css.recordGroup} aria-label="结果与回复" data-task-results open={!selected.tasks.length}>
        <summary><span className={css.disclosureTitle}>结果与回复</span><span className={css.recordCount}>{replyRows.size}</span></summary>
        {selected.reading?.done && <p className={css.result}>记录摘要：{selected.reading.done}</p>}
        {[...replyRows].sort((a, b) => (b[1].answer.at ?? 0) - (a[1].answer.at ?? 0)).map(([id, { answer, label }]) => <details key={id} className={css.reply} data-goal-answer-detail>
          <summary>{time(answer.at ?? 0)} · {label}<span className={css.replyPreview}>{answer.text ? plain(answer.text).slice(0, 100) : answerState(answer, t)}</span></summary>
          {answer.text ? <div className={css.markdown}><MarkdownText text={answer.text} labels={labels} /></div> : <p className={css.muted}>当前记录没有可展示的回复正文</p>}
          {answer.truncated && <p className={css.muted}>回复共 {answer.textLength ?? 0} 字，当前窗口未展示全文</p>}
          <p className={css.muted} data-goal-answer-state>{answerState(answer, t)}</p>
        </details>)}
      </details>}

      <details className={css.recordGroup} aria-label="沟通与交接" data-task-messages><summary><span className={css.disclosureTitle}>沟通与交接</span><span className={css.recordCount}>{selected.messages.length}</span></summary>
        {!selected.messages.length && <p className={css.muted}>暂无可关联的通信</p>}
        <ol className={css.messages}>{selected.messages.map(message => {
          const text = message.content.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n')
          const reading = brief?.messages.find(row => row.id === message.id)?.dialogue
          return <li key={message.id} data-task-communications={message.id}>
            <div className={css.messageMeta}><span>{memberLink(message.senderName)} → {memberLink(message.targetName)}</span><span>{time(message.sentAt ?? 0)}</span></div>
            <p>{reading ?? (plain(text).slice(0, 220) || '非文字消息')}</p>
            {selected.inferredMessages.has(message.id) && <span className={css.muted}>按内容归组，关联待核对</span>}
            <details className={css.source}><summary>通信原文 · {message.status === 'queued' ? '排队中' : message.status === 'delivered' ? '已投递' : message.status === 'received' ? '已接收' : '已记录'}</summary><div className={css.markdown}><MarkdownText text={text} labels={labels} /></div></details>
          </li>
        })}</ol>
        {view.messagesTruncated && <p className={css.muted}>仅包含当前可读取的通信窗口</p>}
      </details>
      {selected.tasks.length > 0 && <p className={css.footnote}>步骤进度来自任务卡，不代表用户验收。</p>}
      </div>
    </div>
  }

  return <div className={css.timeline}>
    <div className={css.tools}><Input className={css.search} aria-label="搜索任务" placeholder="搜索任务或原文" value={search} onChange={event => { const value = event.target.value; setSearch(value); ui.current.search = value; setLimit(30) }} />
      <div className={css.filters} aria-label="任务筛选">{([['all', '全部'], ['running', '进行中'], ['attention', '待关注'], ['completed', '步骤完成']] as const).map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => { setFilter(id); ui.current.status = id; setLimit(30) }}>{label}</button>)}</div>
    </div>
    <div ref={list} className={css.list} onScroll={event => { ui.current.listScroll = event.currentTarget.scrollTop }}>
      <div className={css.listLabel}>用户任务 <span>{filtered.length}</span></div>
      <ol className={css.rows}>{filtered.slice(0, limit).map(row => {
        const state = workstreamState(row), original = row.instructions[0]!
        // 悬停只预览短原文，收拢换行避免首行长气泡挤占上下可用空间；全文仍在详情保留。
        const preview = original.text.replace(/\s+/gu, ' ').trim()
        return <li key={row.id} data-goal-row={row.id}>
          <Tooltip label={preview.length > 240 ? `${preview.slice(0, 240)}…` : preview || '附件任务'} side="top" align="end" maxWidth={420} delayMs={250} portal>
            <button type="button" className={css.row} aria-label={row.title} onClick={() => onSelect(row.id)}>
              <span className={css.rowHeading}><span className={css.title}>{row.title}</span><span className={css.state} data-state={state.status}><StateDot state={dot(state.status)} />{state.label}</span></span>
              {current(row) && <span className={css.rowNow}>{current(row)}</span>}
              <span className={css.rowMeta}><Progress row={row} /><span>{time(original.sentAt)}</span>{row.inferredTasks.size > 0 && <span>关联待核对</span>}{row.instructions.length > 1 && <span>+{row.instructions.length - 1} 补充</span>}{row.messages.length > 0 && <span>{row.messages.length} 条沟通</span>}</span>
            </button>
          </Tooltip>
        </li>
      })}</ol>
      {!filtered.length && <p className={css.empty}>{needle || filter !== 'all' ? '没有匹配的任务' : goals ? '尚无可读取的用户任务' : '用户需求记录暂不可读'}</p>}
      {filtered.length > limit && <button type="button" className={css.more} onClick={() => { setLimit(limit + 30); ui.current.limit = limit + 30 }}>更多任务</button>}
      {unlinked && (unlinked.tasks.length > 0 || unlinked.messages.length > 0 || unlinked.replies.length > 0) && <button type="button" className={css.unlinked} aria-label="待关联记录" onClick={() => onSelect(unlinked.id)}><span>待关联记录</span><span>{unlinked.tasks.length} 个步骤 · {unlinked.messages.length} 条通信 · {unlinked.replies.length} 条回复</span><span>›</span></button>}
      {(goals?.windowNote || goals?.membersUnread || goals?.omittedInstructions || goals?.directOmitted || goals?.omittedReplies) ? <p className={css.footnote}>当前仅展示可读取的会话窗口；{goals.membersUnread ? `${goals.membersUnread} 位成员记录未读取。` : ''}{goals.directOmitted ? `${goals.directOmitted} 条更早直派未展示。` : ''}{goals.omittedInstructions ? `${goals.omittedInstructions} 条更早输入未展示。` : ''}{goals.omittedReplies ? `${goals.omittedReplies} 条更早补充回复未展示。` : ''}</p> : null}
    </div>
  </div>
}
