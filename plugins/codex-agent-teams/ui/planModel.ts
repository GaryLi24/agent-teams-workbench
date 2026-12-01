import type { Member, WorkTask } from './types'

export const stages = [
 {id:'blocked',label:'受阻'}, {id:'failed',label:'验收未通过'}, {id:'in_progress',label:'进行中'},
 {id:'unconfirmed',label:'进度待核对'}, {id:'pending',label:'待开始'}, {id:'review',label:'待验收'}, {id:'done',label:'已结束'},
] as const
export type WorkStage = typeof stages[number]['id']
/** 结束事件晚于任务记录时暴露同步缺口；不改写任务或推断完成。 */
export function progressGap(task:WorkTask,member?:Member):string {
 if(!['pending','in_progress'].includes(task.status)||!member||member.id!==task.ownerId||member.stale||!(member.lastAt>=task.updatedAt))return ''
 const ending:Record<string,string>={completed:'本轮已结束',interrupted:'已中断',errored:'执行出错',shutdown:'已关闭',sessionEnded:'会话已结束'}
 return ending[member.state]?`负责人${ending[member.state]}，任务进度尚未更新`:''
}
/** 分组只投影明确记录和记录缺口，不从成员结束或自然语言推断任务完成。 */
export function workStage(task:WorkTask,member?:Member):WorkStage {
 if(task.status==='blocked'||task.blockers.trim())return 'blocked'
 if(task.acceptanceStatus==='failed')return 'failed'
 if(task.status==='completed')return task.acceptanceStatus==='passed'||task.acceptanceStatus==='not_applicable'?'done':'review'
 if(progressGap(task,member))return 'unconfirmed'
 return task.status==='in_progress'?'in_progress':'pending'
}
export function taskSignal(task:WorkTask,member?:Member){
 const stage=workStage(task,member)
 if(stage==='blocked')return {label:'阻断',text:task.blockers||'尚未登记阻断原因'}
 if(stage==='failed')return {label:'验收',text:task.acceptanceConclusion||'尚未登记验收原因'}
 if(stage==='review')return {label:'结果',text:task.result||'尚未登记任务结果'}
 if(stage==='done')return {label:task.acceptanceStatus==='passed'?'验收通过':'验收不适用',text:task.acceptanceConclusion||task.result||''}
 if(stage==='unconfirmed')return {label:'进度',text:progressGap(task,member)}
 return {label:task.next?'下一步':'目标',text:task.next||task.goal}
}
export function taskStatusLabel(task:WorkTask,member?:Member){return stages.find(stage=>stage.id===workStage(task,member))!.label}
export const requestKindLabels={create:'新增任务',transfer:'转交任务',amend:'修改要求',verify:'请求验证'}
export const requestStateLabels={prepared:'草稿已准备',started:'主控已登记接手',applied:'任务记录已更新',rejected:'未采纳'}
