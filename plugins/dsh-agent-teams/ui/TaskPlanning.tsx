import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { Button, Input, Menu, IconPlusOutlineMedium } from '@deepseek-ai/dsh-client-ui-primitives'
import { AgentSymbol, agentColorStyle, agentSymbolRole, type AgentSymbolRole } from './AgentSymbol'
import type { SessionStatusSnapshot } from '@deepseek-ai/dsh-client-ui-session-status/client'
import type { TeamActionProps, TeamActionInjected } from './TeamAction'
import { assignmentKey, assignmentState, memberHint, memberRunning, queueHint, queuedCount } from './queue-state'
import { openPrerequisites, prerequisiteStateKey, waitsForPrerequisites } from './prerequisites'
import { batchable, memberRunningOf, parallelPlan } from './parallel-groups'
import type { TeamMemberView, TeamTaskView, TeamView } from './types'
import css from './TaskPlanning.module.css'
import shell from './WorkbenchShell.module.css'

const DRAG_TYPE = 'application/x-gary-team-task'

export function TaskOwnerChoice({ value, options, onChange, label, disabled, anchorClassName }: {
  value: string; options: { id: string; label: string; icon?: ReactNode }[]; onChange: (owner: string) => void; label: string; disabled?: boolean; anchorClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const selected = options.find(option => option.id === value)
  return <Menu className={shell.palette} listClassName={`${shell.palette} ${shell.materialMenu}`} open={open} portal selectedId={value} items={options} onClose={() => setOpen(false)}
    onSelect={id => { setOpen(false); onChange(id) }}
    anchor={<Button className={`${shell.materialButton} ${anchorClassName ?? ''}`} variant="outline" size="sm" disabled={disabled} aria-label={label} aria-haspopup="menu" aria-expanded={open}
      icon={selected?.icon} onClick={() => setOpen(current => !current)}>{selected?.label ?? label} ▾</Button>} />
}

export function TaskPlanning({ view, assignable, roles, tones, selectedId, onOpen, onCreate, onAssign, pending, submitted, readOnly, sessionStatus, onDismissError, t }: {
  view: TeamView; assignable: TeamMemberView[]; roles: ReadonlyMap<string, AgentSymbolRole>; tones: ReadonlyMap<string, number>
  selectedId?: string; onOpen: (task: TeamTaskView) => void
  onCreate: (input: Parameters<TeamActionInjected['createTask']>[1]) => Promise<TeamTaskView | undefined>
  onAssign: (task: TeamTaskView, owner: string) => Promise<boolean>
  pending: ReadonlySet<string>; submitted: ReadonlyMap<string, { revision: number; owner: string }>; readOnly?: boolean
  sessionStatus?: SessionStatusSnapshot
  onDismissError?: () => void
  t: TeamActionProps['t']
}) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [ownerFilter, setOwnerFilter] = useState('all')
  const [editor, setEditor] = useState<{ owner: string; subject: string; description: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [dropOwner, setDropOwner] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [batchOwner, setBatchOwner] = useState('')
  const [batchBusy, setBatchBusy] = useState(false)
  // 拖拽必须真的移动过才允许派发：避免误触的小幅拖动直接触发转交。
  const drag = useRef<{ id: string; revision: number; startX: number; startY: number; moved: boolean }>()
  const locked = useRef(false)
  const all = view.tasks.filter(task => task.status !== 'deleted')
  const needle = search.trim().toLocaleLowerCase()
  const matches = (value: string | undefined) => (value ?? '').toLocaleLowerCase().includes(needle)
  const tasks = all.filter(task => (status === 'all' || task.status === status) && [task.subject, task.description, task.ownerName].some(matches))
  // 不丢弃失效成员名下的任务；保留其列供查看，只有可分配成员列接收派发。
  const allOwners = ['', ...view.members.map(member => member.name),
    ...all.flatMap(task => task.ownerName ? [task.ownerName] : [])].filter((name, index, names) => names.indexOf(name) === index)
  const owners = allOwners.filter(owner => editor?.owner === owner || ((ownerFilter === 'all' || ownerFilter === owner) && tasks.some(task => (task.ownerName ?? '') === owner)))
  const name = (owner: string) => owner || t('unowned')
  const iconFor = (member: TeamMemberView) => <AgentSymbol role={roles.get(member.name) ?? agentSymbolRole(member)} tone={tones.get(member.name)} className={css.ownerChoiceIcon} />
  const options = [{ id: '', label: t('plan.saveForLater') }, ...assignable.map(member => ({ id: member.name, label: member.name, icon: iconFor(member) }))]
  const beginCreate = (owner: string) => { if (!readOnly && !saving && !editor) setEditor({ owner, subject: '', description: '' }) }
  const canAssign = (task: TeamTaskView) => !readOnly && task.status !== 'completed' && !pending.has(task.id)
  // 运行态取官方 client 状态优先；排队位次只数本面板已提交、任务卡 revision 未变的转交。
  const running = (owner: string) => memberRunning(view.members.find(member => member.name === owner), sessionStatus)
  const queuedFor = (owner: string) => queuedCount(submitted, view, owner)
  const memberLabel = (member: TeamMemberView) => {
    const parts = [member.name]
    const hint = memberHint(member, view.goals)
    if (hint) parts.push(`· ${hint}`)
    const queue = queueHint(running(member.name), queuedFor(member.name))
    if (queue) parts.push(queue.count === undefined ? `· ${t(queue.key)}` : `· ${t(queue.key, { count: queue.count })}`)
    return parts.join(' ')
  }
  const assignableCount = tasks.filter(task => assignmentState(task, view) === 'unassigned').length
  // 并行/冲突只做 advisory 分组，不改官方依赖、队列或自动开工。
  const plan = useMemo(() => parallelPlan(view, owner => memberRunningOf(view.members, owner)), [view, sessionStatus])
  const readyKey = plan.ready.join('|')
  useEffect(() => {
    setSelected(current => {
      const next = new Set([...current].filter(id => plan.ready.includes(id)))
      return next.size === current.size ? current : next
    })
  }, [readyKey])
  const toggleSelected = (id: string, checked: boolean) => {
    setSelected(current => {
      const next = new Set(current)
      if (checked) next.add(id); else next.delete(id)
      return next
    })
  }
  const batchAssign = async () => {
    if (readOnly || batchBusy || batchOwner === '' || selected.size === 0) return
    setBatchBusy(true)
    let allOk = true
    try {
      for (const id of batchable(plan, selected)) {
        const task = view.tasks.find(candidate => candidate.id === id)
        if (task === undefined) { allOk = false; break }
        // 已提交给同一负责人、尚未落地的任务不重复发送，不当作失败。
        if (submitted.get(task.id)?.owner === batchOwner) continue
        const ok = await onAssign(task, batchOwner)
        if (!ok) { allOk = false; break }
      }
    } finally {
      setBatchBusy(false)
      if (allOk) setSelected(new Set())
    }
  }
  const clearDrag = () => { drag.current = undefined; setDropOwner(null); setDragging(false) }
  const drop = (event: DragEvent, owner: string) => {
    event.preventDefault()
    event.stopPropagation()
    const source = drag.current
    clearDrag()
    // 没超过阈值的拖动按误触处理：不发起转交，也不产生错误提示。
    if (!source || !source.moved) return
    const task = tasks.find(task => task.id === source.id && task.revision === source.revision)
    if (event.dataTransfer.types.includes(DRAG_TYPE) && task && owner !== task.ownerName && canAssign(task)) void onAssign(task, owner)
  }
  const save = async () => {
    if (!editor || locked.current || !editor.subject.trim() || !editor.description.trim()) return
    locked.current = true
    setSaving(true)
    const draft = editor
    try {
      const task = await onCreate({ subject: draft.subject.trim(), description: draft.description.trim(), blockedBy: [], writeScopes: [] })
      if (!task) return
      // 先保留官方已创建的任务，再提交执行；后一步失败也不能再次创建同一任务。
      setEditor(null)
      if (draft.owner) await onAssign(task, draft.owner)
    } finally { locked.current = false; setSaving(false) }
  }
  return <div className={css.planning}>
    <div className={css.toolbar}>
      <Input className={shell.materialInput} aria-label={t('task.search')} placeholder={t('task.search')} value={search} onChange={event => { onDismissError?.(); setSearch(event.target.value) }} />
      {!readOnly && <Button className={shell.materialButton} size="sm" data-material="wood" variant="primary" disabled={!!editor || saving} icon={<IconPlusOutlineMedium size={14} />} onClick={() => beginCreate(ownerFilter === 'all' ? '' : ownerFilter)}>{t('create')}</Button>}
    </div>
    <div className={css.filters} aria-label={t('task.allStatus')}>
      {(['all', 'in_progress', 'pending', 'completed'] as const).map(value => <button key={value} type="button" aria-pressed={status === value} onClick={() => { onDismissError?.(); setStatus(value) }}>
        {t(value === 'all' ? 'task.allStatus' : `status.${value}`)}<span>{all.filter(task => value === 'all' || task.status === value).length}</span>
      </button>)}
    </div>
    <div className={css.ownerFilter}><TaskOwnerChoice value={ownerFilter} label={t('owner')} options={[{ id: 'all', label: t('plan.allOwners') }, ...allOwners.map(owner => ({ id: owner, label: name(owner) }))]} onChange={owner => { onDismissError?.(); setOwnerFilter(owner) }} />
      {assignableCount > 0 && <span className={css.assignableNote} data-assignable-count={assignableCount}>{t('plan.assignable', { count: assignableCount })}</span>}
      <span className={css.parallelSummary} data-parallel-summary data-parallel-groups={plan.groups.length} data-parallel-conflicts={plan.conflicts.length}>{t('plan.parallelSummary', { groups: plan.groups.length, conflicts: plan.conflicts.length })}</span></div>
    {selected.size > 0 && !readOnly && <div className={css.batchBar} data-batch-bar>
      <span>{t('plan.selectedCount', { count: selected.size })}</span>
      <TaskOwnerChoice value={batchOwner} label={t('plan.batchTarget')} options={assignable.map(member => ({ id: member.name, label: memberLabel(member), icon: iconFor(member) }))} disabled={batchBusy} onChange={setBatchOwner} />
      {batchOwner !== '' && running(batchOwner) && <span className={css.batchNote} data-batch-queue>{t('plan.batchQueue')}</span>}
      <Button className={shell.materialButton} size="sm" data-material="wood" variant="primary" disabled={batchOwner === '' || batchBusy} onClick={() => { void batchAssign() }}>{t(batchBusy ? 'plan.batchAssigning' : 'plan.assignSelected', { count: selected.size })}</Button>
      <Button className={shell.materialButton} size="sm" variant="outline" disabled={batchBusy} onClick={() => setSelected(new Set())}>{t('plan.clearSelection')}</Button>
    </div>}
    <div className={css.lanes} data-dragging={dragging || undefined}>
      {owners.length === 0 && <p className={css.empty}>{t(search.trim() || status !== 'all' || ownerFilter !== 'all' ? 'task.noMatches' : 'plan.noTasks')}</p>}
      {owners.map(owner => {
        const member = view.members.find(member => member.name === owner)
        const available = !readOnly && assignable.some(member => member.name === owner)
        const column = tasks.filter(task => (task.ownerName ?? '') === owner)
        const editable = !readOnly && (!owner || available)
        return <section key={owner} className={css.lane} data-owner={owner} data-drop={dropOwner === owner || undefined} aria-label={t('plan.lane', { owner: name(owner) })}
          onDragOver={event => { if (available && drag.current && event.dataTransfer.types.includes(DRAG_TYPE)) { event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move'; setDropOwner(owner) } }}
          onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropOwner(null) }}
          onDrop={event => { if (available) drop(event, owner) }}>
          <header className={css.laneHeader}>
            {member && <AgentSymbol role={roles.get(member.name) ?? agentSymbolRole(member)} tone={tones.get(member.name)} state="inactive" />}
            <strong>{name(owner)}</strong><span>{column.length}</span>
            {editable && <Button size="sm" disabled={!!editor || saving} aria-label={t('plan.addFor', { owner: name(owner) })} onClick={() => beginCreate(owner)}><IconPlusOutlineMedium size={14} /></Button>}
          </header>
          <div className={css.stack}>
            {column.map(task => {
              const request = submitted.get(task.id)
              const state = assignmentState(task, view)
              const waiting = openPrerequisites(task, view)
              const blockedNow = state !== 'completed' && waiting.length > 0 && waitsForPrerequisites(task, view)
              const status = request ? t('plan.submitted', { owner: request.owner })
                : pending.has(task.id) ? t('plan.submitting')
                : state === 'waitingPrereq' ? t('plan.waitingPrereq', { count: waiting.length })
                : t(assignmentKey(state))
              const taskStyle = member === undefined ? undefined : agentColorStyle(roles.get(member.name) ?? agentSymbolRole(member), tones.get(member.name))
              return <article key={task.id} className={css.card} style={taskStyle} data-owned={taskStyle !== undefined} data-selected={task.id === selectedId || undefined} data-status={task.status} data-assignment-state={state} draggable={canAssign(task)}
                onDragStart={event => { if (!canAssign(task)) { event.preventDefault(); return }; drag.current = { id: task.id, revision: task.revision, startX: Number.isFinite(event.clientX) ? event.clientX : 0, startY: Number.isFinite(event.clientY) ? event.clientY : 0, moved: false }; event.dataTransfer.setData(DRAG_TYPE, task.id); event.dataTransfer.effectAllowed = 'move'; setDragging(true) }}
                onDrag={event => { const current = drag.current; if (current && !current.moved && Math.hypot(event.clientX - current.startX, event.clientY - current.startY) > 4) current.moved = true }}
                onDragEnd={clearDrag}>
                <div className={css.cardStatus}>
                  {!readOnly && plan.ready.includes(task.id) && <input type="checkbox" className={css.selectBox} aria-label={t('plan.selectTask', { subject: task.subject })} checked={selected.has(task.id)} onChange={event => toggleSelected(task.id, event.target.checked)} />}
                  <span role={request ? 'status' : undefined}>{status}</span>{canAssign(task) && <span className={css.grip} aria-hidden="true">⠿</span>}
                </div>
                <button type="button" className={css.title} aria-label={t('openTask', { subject: task.subject })} onClick={() => onOpen(task)}>{task.subject}</button>
                {plan.reasons[task.id] === 'scopeConflict' && (() => {
                  const otherId = plan.conflictsByTask[task.id]?.[0]
                  const other = otherId === undefined ? undefined : view.tasks.find(candidate => candidate.id === otherId)
                  const unknown = task.writeScopes.length === 0 || other === undefined || other.writeScopes.length === 0
                  return <span className={css.parallelBadge} data-parallel-reason="scopeConflict">{unknown
                    ? t('plan.scopeUnknown')
                    : t('plan.scopeConflict', { task: other.subject })}</span>
                })()}
                {blockedNow && <div className={css.prerequisites} data-prerequisites data-prereq-count={waiting.length}>
                  {state === 'executing' && <span className={css.prerequisiteMore} data-prereq-note>{t('plan.executingBlocked')}</span>}
                  {waiting.slice(0, 3).map(prerequisite => {
                    const target = prerequisite.openable ? view.tasks.find(candidate => candidate.id === prerequisite.id) : undefined
                    return <div key={prerequisite.id} className={css.prerequisite} data-prereq={prerequisite.id} data-prereq-state={prerequisite.status}>
                      {target !== undefined && prerequisite.subject !== undefined
                        ? <button type="button" className={css.prerequisiteTitle} title={prerequisite.subject} aria-label={t('openTask', { subject: prerequisite.subject })} onClick={() => onOpen(target)}>{prerequisite.subject}</button>
                        : <span className={css.prerequisiteMissing}>{prerequisite.subject ?? t('plan.prereqMissing')}</span>}
                      <span className={css.prerequisiteMeta}>{t(prerequisiteStateKey(prerequisite.status))}</span>
                      {prerequisite.ownerName !== undefined && prerequisite.ownerName !== '' && <span className={css.prerequisiteMeta}>{prerequisite.ownerName}</span>}
                    </div>
                  })}
                  {waiting.length > 3 && <span className={css.prerequisiteMore}>{t('plan.prereqMore', { count: waiting.length - 3 })}</span>}
                </div>}
                {task.writeScopeWarnings.length > 0 && <span className={css.warning}>{t('scopeWarningCount', { count: task.writeScopeWarnings.length })}</span>}
                {canAssign(task) && <div className={css.cardActions}>
                  {member && available && member.status === 'inactive' && request?.owner !== member.name && <Button className={shell.materialButton} size="sm" onClick={() => { void onAssign(task, member.name) }}>{t('plan.run')}</Button>}
                  <TaskOwnerChoice value="" label={t('plan.assign')} options={assignable.filter(member => member.name !== task.ownerName).map(member => ({ id: member.name, label: memberLabel(member), icon: iconFor(member) }))}
                  disabled={assignable.every(member => member.name === task.ownerName)} onChange={owner => { void onAssign(task, owner) }} /></div>}
              </article>
            })}
            {editor?.owner === owner && <form className={css.editor} onSubmit={event => { event.preventDefault(); void save() }} onKeyDown={event => { if (event.key === 'Escape' && !saving) { event.stopPropagation(); setEditor(null) } }}>
              <label>{t('subject')}<Input className={shell.materialInput} autoFocus required disabled={saving} value={editor.subject} onChange={event => setEditor({ ...editor, subject: event.target.value })} /></label>
              <label>{t('plan.requirements')}<textarea className={shell.materialInput} required rows={4} disabled={saving} value={editor.description} onChange={event => setEditor({ ...editor, description: event.target.value })} /></label>
              <TaskOwnerChoice value={editor.owner} label={t('owner')} options={options} disabled={saving} onChange={owner => setEditor({ ...editor, owner })} />
              <div className={css.formActions}><Button className={shell.materialButton} type="button" size="sm" variant="outline" disabled={saving} onClick={() => setEditor(null)}>{t('cancel')}</Button>
                <Button className={shell.materialButton} type="submit" size="sm" data-material="wood" variant="primary" disabled={saving || !editor.subject.trim() || !editor.description.trim()}>{t(saving ? 'plan.submitting' : editor.owner ? 'plan.createAndRun' : 'create')}</Button></div>
            </form>}
            {column.length === 0 && editor?.owner !== owner && <div className={css.empty}>{t(dragging && available ? 'plan.dropHere' : search.trim() || status !== 'all' ? 'task.noMatches' : 'plan.noTasks')}</div>}
          </div>
        </section>
      })}
    </div>
  </div>
}
