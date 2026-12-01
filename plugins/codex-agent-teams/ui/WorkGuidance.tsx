import { AtSign } from 'lucide-react'
import { ReferenceButton } from './composer'
import type { WorkTask } from './types'

/** 卡片与详情共用同一精确任务引用，不复制模板或自动派发。 */
export function WorkGuidance({task,className,tabIndex}:{task:WorkTask;className?:string;tabIndex?:number}) {
 return <ReferenceButton kind="task" id={task.id} name={task.title} label={`将任务「${task.title}」引用添加到上下文`} className={className} tabIndex={tabIndex}><AtSign size={14}/></ReferenceButton>
}
