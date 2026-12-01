import { ChevronRight } from 'lucide-react'
import { MessageBody } from './MessageReader'
import type { Snapshot, WorkReadiness, WorkTask } from './types'
import './orchestration.css'

export function WorkOrchestration({ task, snapshot }: { task: WorkTask; snapshot: Snapshot }) {
  if (!task.coordination) return null
  const state = task.orchestration
  const title = (id: string) => snapshot.tasks?.find(item => item.id === id)?.title || id
  const reason = (blocker: WorkReadiness['blockers'][number]) => {
    const name = title(blocker.taskId)
    switch (blocker.kind) {
      case 'dependency_pending': return `等待「${name}」${blocker.condition === 'accepted' ? '验收通过' : '完成'}并确认停止写入`
      case 'dependency_changed': return `「${name}」要求已从 v${blocker.expected} 更新至 v${blocker.actual}，待重新编排`
      case 'dependency_missing': return `前置任务「${name}」缺失`
      case 'dependency_cycle': return `「${name}」存在循环依赖`
      case 'resource_conflict': return `「${name}」占用 ${blocker.occupied}，影响 ${blocker.resource}`
      case 'requirements_changed': return `要求已更新至 v${blocker.actual}，执行者仍承接 v${blocker.expected}`
      case 'scope_unknown': return `「${name}」尚未登记写入范围，待协调`
      case 'review_required': return `「${name}」要求已变化，当前结果待复核`
      case 'work_blocked': return '任务仍有未解决阻断'
      default: return `「${name}」安排待核对`
    }
  }
  const reasons = [...new Set(state?.blockers.map(reason) ?? [])]
  const label = !state ? '安排待刷新' : reasons.length ? '待协调' : state.claimCurrent ? '已承接当前要求' : task.status === 'completed' ? '执行已结束' : '前置条件已满足，待承接'
  return <section className="work-detail-section work-orchestration" aria-label="执行安排">
    <h3>执行安排 · 要求 v{task.requirementsRevision ?? 1}</h3>
    <p className={reasons.length ? 'inline-warning' : undefined}>{label}</p>
    {reasons.length > 0 && <ul>{reasons.map(text => <li key={text}>{text}</li>)}</ul>}
    {task.coordination.dependencies.length > 0 && <div className="work-orchestration-dependencies">{task.coordination.dependencies.map(dependency => <p key={dependency.taskId}>前置 · {title(dependency.taskId)} · v{dependency.requirementsRevision} · {dependency.condition === 'accepted' ? '验收通过' : '完成并停止写入'}</p>)}</div>}
    <details className="work-fold"><summary><span>资源与交接</span><ChevronRight size={14}/></summary><div className="work-fold-body">
      {task.coordination.resources.map((resource, index) => <div className="work-evidence-ref" key={index}><span>{resource.access === 'write' ? '写入' : '读取'} · {resource.kind === 'path' ? '路径' : '共享资源'}</span><code>{resource.name}</code></div>)}
      {task.executionClaim && <p className="work-scope-note">当前承接 · 要求 v{task.executionClaim.requirementsRevision} · 尚未确认停止写入</p>}
      {task.lastRelease && <div className="work-detail-section"><h3>最近停止确认 · 要求 v{task.lastRelease.requirementsRevision}</h3><MessageBody text={task.lastRelease.note}/></div>}
    </div></details>
  </section>
}
