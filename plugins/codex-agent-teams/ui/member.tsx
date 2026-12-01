import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import { nativeAvatar, nativeAvatarIndex, identityColor } from './nativeAvatar'
import type { Member } from './types'
import { Check, Pause, X, CircleHelp, ShieldQuestion, Network, Square } from 'lucide-react'
import { useReference } from './composer'

const labels: Record<string, string> = { unknown:'状态未知', running:'运行中', pendingInit:'初始化中', waitingApproval:'待审批', waitingInput:'等待用户输入', inputRequested:'已请求用户输入', completed:'本轮结束', interrupted:'已中断', errored:'执行出错', shutdown:'已关闭', notFound:'未找到', sessionEnded:'会话已结束' }
export const time = (at:number) => at ? new Date(at).toLocaleTimeString('zh-CN',{hour12:false}) : '尚无记录'
export const status = (m:Member) => m.stale ? '状态待确认' : labels[m.state] ?? '状态未知'
export const memberColor = (m:Member) => identityColor(m.id,m.role==='lead')
export const isObservedRunning = (m:Member | undefined) => !!m && !m.stale && m.state==='running'

export function Character({member,size=48,activity=false,showState=true}:{member:Member;size?:number;activity?:boolean;showState?:boolean}) {
  const state = member.stale ? 'unknown' : member.state
  const avatar = nativeAvatar(member.id)
  const StateIcon=member.stale||['unknown','notFound'].includes(member.state)?CircleHelp:member.state==='errored'?X:member.state==='interrupted'?Pause:['waitingApproval','waitingInput','inputRequested'].includes(member.state)?ShieldQuestion:member.state==='completed'?Check:['shutdown','sessionEnded'].includes(member.state)?Square:null
  return <span className="symbol native-symbol" data-state={state} data-animated={activity||undefined} style={{...memberColor(member),width:size,height:size}} role="img" aria-label={`${member.name}：${status(member)}`} title={status(member)}>
    {member.role==='lead'?<Network className="native-avatar lead-avatar" aria-hidden="true"/>:<span className="native-avatar" data-native-avatar={nativeAvatarIndex(member.id)} aria-hidden="true"><img className="avatar-light" src={avatar.light} alt="" draggable={false}/><img className="avatar-dark" src={avatar.dark} alt="" draggable={false}/></span>}
    {showState&&StateIcon&&<span className="agent-state-mark" data-state={member.stale?'unknown':member.state} aria-hidden="true"><StateIcon size={12}/></span>}
    {activity && ['running','pendingInit'].includes(member.state) && !member.stale && <span className="agent-activity" data-state={member.state} aria-hidden="true"><i/><i/><i/></span>}
  </span>
}
export function AgentNode({data,selected}:NodeProps<Node<{member:Member;onSelect:(id:string)=>void;onInspect?:(id:string,trigger:HTMLButtonElement)=>void}>>) {
 const m=data.member
 const {insert}=useReference()
 const inspect=(trigger:HTMLButtonElement)=>{
  if(m.role!=='lead')insert({kind:'agent',id:m.id,name:m.name})
  data.onInspect?.(m.id,trigger)
 }
 return <div className="agent-node" style={memberColor(m)} data-role={m.role} data-selected={selected||undefined} data-state={m.stale?'unknown':m.state}>
  <Handle id="parent-target" type="target" position={Position.Left}/><Handle id="parent-source" type="source" position={Position.Right}/><Handle id="work-source" type="source" position={Position.Right}/><Handle id="communication-target-left" type="target" position={Position.Left}/><Handle id="communication-target-right" type="target" position={Position.Right}/><Handle id="communication-target-top" type="target" position={Position.Top}/><Handle id="communication-target-bottom" type="target" position={Position.Bottom}/><Handle id="communication-source-left" type="source" position={Position.Left}/><Handle id="communication-source-right" type="source" position={Position.Right}/><Handle id="communication-source-top" type="source" position={Position.Top}/><Handle id="communication-source-bottom" type="source" position={Position.Bottom}/><div className="node-top">{m.role==='lead'?<button className="agent-open nodrag" aria-label={`选中 ${m.name}`} aria-pressed={selected} onClick={()=>data.onSelect(m.id)}><Character member={m} size={58} activity/></button>:<button type="button" className="agent-open nodrag nopan" aria-label={`查看 ${m.name} 的执行过程`} aria-pressed={selected} onClick={event=>inspect(event.currentTarget)}><Character member={m} size={48} activity/></button> }<div className="node-name"><button className="agent-open nodrag nopan" aria-label={`查看 ${m.name} 的执行过程`} aria-pressed={selected} onClick={event=>inspect(event.currentTarget)}><strong>{m.name}</strong></button><button className="agent-open node-status nodrag nopan" aria-label={`查看 ${m.name} 的执行过程：${status(m)}`} onClick={event=>inspect(event.currentTarget)}>{status(m)}</button></div></div>
 </div>
}
