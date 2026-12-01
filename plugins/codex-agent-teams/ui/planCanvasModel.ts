import type { PlanRequestInput, WorkTask } from './types'

export type Arrangement = {id:string;taskId?:string;revision?:number;fromOwnerId?:string;ownerId:string;title:string;instructions:string;acceptance:string;changed:boolean;transferId:string;inputs?:PlanRequestInput[]}
export const AUTO_OWNER='__auto__'
export function newArrangement(ownerId=AUTO_OWNER):Arrangement {
 return {id:crypto.randomUUID(),transferId:crypto.randomUUID(),ownerId,title:'',instructions:'',acceptance:'',changed:true}
}
export function taskArrangement(task:WorkTask):Arrangement {
 return {...newArrangement(task.ownerId),taskId:task.id,revision:task.revision,fromOwnerId:task.ownerId,title:task.title,instructions:task.goal,acceptance:task.acceptance,changed:false}
}
/** 同一次安排只引用编辑时的真实版本，冲突交给服务校验，不自动套用新版。 */
export function arrangementInputs(row:Arrangement):PlanRequestInput[] {
 if(row.inputs)return row.inputs
 if(!row.taskId)return [{id:row.id,kind:'create',title:row.title.trim(),instructions:row.instructions.trim(),acceptance:row.acceptance.trim(),...(row.ownerId!==AUTO_OWNER?{ownerId:row.ownerId}:{})}]
 const inputs:PlanRequestInput[]=[]
 if(row.changed)inputs.push({id:row.id,kind:'amend',taskId:row.taskId,expectedRevision:row.revision,instructions:`任务名称：${row.title.trim()}\n任务要求：${row.instructions.trim()}\n验收条件：${row.acceptance.trim()}`})
 if(row.ownerId!==row.fromOwnerId)inputs.push(row.ownerId===AUTO_OWNER
  ?{id:row.transferId,kind:'amend',taskId:row.taskId,expectedRevision:row.revision,instructions:'请主 Agent 核对当前任务和可用成员，重新安排负责人；先完成原负责人的交接。'}
  :{id:row.transferId,kind:'transfer',taskId:row.taskId,expectedRevision:row.revision,ownerId:row.ownerId,instructions:''})
 return inputs
}
