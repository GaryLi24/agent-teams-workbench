import { AppBridge, PostMessageTransport } from '@modelcontextprotocol/ext-apps/app-bridge'
import { McpUiMessageRequestSchema } from '@modelcontextprotocol/ext-apps'
if (new URL(location.href).searchParams.has('performance')) {
 await import('./performance-preview-host')
} else {
const frame = document.getElementById('workbench') as HTMLIFrameElement
const draftMode=new URL(location.href).searchParams.get('draft')
const submitMode=new URL(location.href).searchParams.get('submit')
const testing=draftMode==='supported'||draftMode==='rejected'||submitMode==='supported'||submitMode==='rejected'
const bridge = new AppBridge(null,{name:'Agent Teams 本地只读预览',version:'0.1.0'},{serverTools:{},message:{},logging:{},...(testing?{updateModelContext:{text:{}},experimental:{'openai/message':{},'openai/modelContext':{}}}:{})})
const snapshot = async () => {const fixture=new URL(location.href).searchParams.get('fixture');return {content:[],structuredContent:await fetch(['layout','execution','plan','empty','many'].includes(fixture||'')?`/snapshot.json?fixture=${fixture}`:'/snapshot.json').then(r=>r.json())}}
bridge.oncalltool = async ({name,arguments:args}) => {
 if(name==='get_workbench_snapshot') return await snapshot()
 if(name==='get_current_team_context'){const result=await snapshot();return {content:[],structuredContent:{currentSessionId:result.structuredContent.sessionId,observedTeamSessionId:result.structuredContent.sessionId}}}
 return {isError:true,content:[{type:'text',text:'预览不执行 Agent 操作'}]}
}
if(testing){
 const container=document.createElement('section'),label=document.createElement('label'),draft=document.createElement('textarea'),log=document.createElement('output'),clear=document.createElement('button')
 container.className='isolated-draft';label.textContent='隔离测试宿主草稿（非 Codex）';label.htmlFor='test-draft';draft.id='test-draft';draft.value='原有草稿 ';log.id='draft-log'
 clear.textContent='清除测试上下文';clear.onclick=()=>{bridge.setHostContext({'openai/modelContext':null});log.textContent='测试上下文已清除'}
 container.append(label,clear,draft,log);document.body.prepend(container);frame.style.height='calc(100vh - 110px)'
 let contextRevision=0
 // 仅记录真实 SDK 收到的附件，不模拟 Codex 的上下文外观。
 bridge.onupdatemodelcontext=async params=>{
  log.textContent=JSON.stringify({method:'ui/update-model-context',...params})
  if(draftMode==='rejected')throw new Error('隔离测试：宿主拒绝添加上下文')
  bridge.setHostContext({'openai/modelContext':{updateId:`preview-${++contextRevision}`,...params}})
  return {}
 }
 // 标准 SDK schema 会去掉扩展元数据；测试宿主显式实现公开扩展。
 const schema=McpUiMessageRequestSchema.extend({params:McpUiMessageRequestSchema.shape.params.passthrough()})
 bridge.removeRequestHandler('ui/message')
 bridge.setRequestHandler(schema,async request=>{
  const params=request.params,options=params._meta?.['openai/message'] as {target?:string;send?:boolean}|undefined
  log.textContent=JSON.stringify(params)
  if(options?.target!=='active')throw new Error('隔离宿主仅接收当前测试对话')
  if(options?.send===true){if(submitMode==='rejected')throw new Error('隔离测试：宿主拒绝提交任务');if(submitMode!=='supported')throw new Error('隔离宿主未启用提交测试');return {}}
  if(options?.send!==false)throw new Error('隔离宿主消息参数无效')
  if(draftMode==='rejected')throw new Error('隔离测试：宿主拒绝填入草稿')
  draft.value+=params.content.filter(c=>c.type==='text').map(c=>c.text).join('');draft.focus();return {}
 })
}else {bridge.onmessage = async () => ({isError:true});bridge.onupdatemodelcontext=async()=>{throw new Error('隔离宿主未声明上下文能力')}}
bridge.onrequestdisplaymode = async ({mode}) => ({mode})
bridge.oninitialized = async () => { bridge.setHostContext({theme:new URL(location.href).searchParams.get('theme')==='light'?'light':'dark',displayMode:'inline',...(testing?{'openai/modelContext':null}:{})});const result=await snapshot();await bridge.sendToolInput({arguments:{sessionId:result.structuredContent.sessionId}});await bridge.sendToolResult(result) }
await bridge.connect(new PostMessageTransport(frame.contentWindow!,frame.contentWindow!))
frame.src='/workbench.html'

}
