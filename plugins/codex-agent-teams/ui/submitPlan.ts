import type { App } from '@modelcontextprotocol/ext-apps'
import type { PlanRequest, PlanRequestInput } from './types'

export type PlanHost=Pick<App,'getHostCapabilities'|'callServerTool'|'sendMessage'>
type Saved={input:string;request:PlanRequest;sent:boolean}
const caches=new WeakMap<PlanHost,Map<string,Saved>>()

/** 用户点击创建／分配即提交；只发送精确请求引用，完整字段由主控读快照。 */
export async function submitPlan(host:PlanHost|null,sessionId:string|undefined,inputs:PlanRequestInput[]){
 if(!host||!sessionId)throw new Error('工作台尚未连接当前对话')
 const capability=host.getHostCapabilities()?.experimental?.['openai/message']
 if(!capability||typeof capability!=='object'||Array.isArray(capability))throw new Error('当前宿主不支持直接提交任务')
 let cache=caches.get(host);if(!cache){cache=new Map();caches.set(host,cache)}
 const saved:Saved[]=[]
 for(const input of inputs){
  const key=`${sessionId}:${input.id}`,serialized=JSON.stringify(Object.entries(input).sort(([a],[b])=>a.localeCompare(b)))
  let value=cache.get(key)
  if(value&&value.input!==serialized)throw new Error('请求内容已变化，请重新打开任务后提交')
  if(!value){
   const result=await host.callServerTool({name:'prepare_plan_request',arguments:{sessionId,...input}})
   if(result.isError)throw new Error(result.content?.filter(c=>c.type==='text').map(c=>'text' in c?c.text:'').join('\n'))
   const request=(result.structuredContent as {request?:PlanRequest}|undefined)?.request
   if(!request||request.id!==input.id||request.sessionId!==sessionId)throw new Error('任务请求返回不完整，本次未提交')
   if(request.state==='rejected')throw new Error(request.note||'该任务请求未被采纳，请重新安排')
   value={input:serialized,request,sent:request.state!=='prepared'};cache.set(key,value)
  }
  saved.push(value)
 }
 const pending=saved.filter(value=>!value.sent)
 if(pending.length){
  const text=`请执行以下任务安排。团队 ID：${sessionId}\n${pending.map(({request})=>`「${request.title}」 请求 ID：${request.id}`).join('\n')}\n请读取 get_team_snapshot 中这些请求的完整要求，按请求办理并登记回执；转交先完成原负责人交接。`
  const params={role:'user' as const,content:[{type:'text' as const,text}],_meta:{'openai/message':{target:'active' as const,send:true}}}
  const result=await host.sendMessage(params)
  if(result.isError)throw new Error('宿主拒绝提交任务，请重试')
  for(const value of pending)value.sent=true
 }
 return saved.map(value=>value.request)
}
