import test from 'node:test'
import assert from 'node:assert/strict'
import { project } from '../src/project.mjs'
import { hookEvent, transcriptEvents, TRANSCRIPT_VERSION, toolName } from '../src/events.mjs'
let sequence = 0
const e = (type, at, data = {}, sessionId = 'root', turnId = '') => ({id:`e:${++sequence}`,type,at,data,sessionId,turnId,source:'hook'})
const member = (events, id = 'a', now=100) => project(events,'root',now).members.find(m => m.id===id)
const activity = (kind, at, id='a', path='/root/a') => e('agent.activity',at,{kind,agentId:id,path})
test('子成员回报主控和同级通信不反转父子关系，也不生成主控回报子成员的结果',()=>{
 const events=[activity('started',1),activity('started',2,'b','/root/b'),
  e('agent.activity',3,{kind:'interacted',agentId:'root',path:'/root'},'a'),
  e('agent.activity',4,{kind:'interacted',agentId:'b',path:'/root/b'},'a'),
  e('agent.activity',5,{kind:'completed',agentId:'b',path:'/root/b'},'a'),
  e('tool.started',6,{tool:'send_message',callId:'report',input:{target:'/root',message:'真实回报'}},'a'),
  e('Stop',7,{text:'主控最终总结'})]
 const out=project(events,'root',100)
 assert.equal(out.members.find(m=>m.id==='root').parentId,null)
 assert.equal(out.members.find(m=>m.id==='a').parentId,'root')
 assert.equal(out.members.find(m=>m.id==='b').parentId,'root')
 assert.equal(out.messages.find(m=>m.id==='a:report').target,'root','真实通信保留')
 assert.equal(out.messages.some(m=>m.tool==='agent_result'&&m.sender==='root'),false,'不因反向关系生成虚假的主控结果回传')
 const nested=project([...events,e('agent.activity',8,{kind:'started',agentId:'nested',path:'/root/a/nested'},'a')],'root',100)
 assert.equal(nested.members.find(m=>m.id==='nested').parentId,'a','真实新建的嵌套成员仍正确关联')
})
test('精确调用的明文 Hook 补齐密文转录，先后顺序与 PostToolUse 不丢正文',()=>{
 const encrypted=`gAAAAAB${'a'.repeat(100)}=`
 for(const hookType of ['PreToolUse','PostToolUse'])for(const plainAt of [1.5,3.5]){
  const cipher={...e('tool.started',2,{tool:'send_message',callId:'c',input:{target:'/root/a',message:encrypted}}),source:'transcript'}
  const plain=e(hookType,plainAt,{tool:'send_message',callId:'c',input:{target:'/root/a',message:'可读原文'}})
  const wrong=e('PreToolUse',1,{tool:'send_message',callId:'c',input:{target:'/root/a',message:'其他线程'}},'unrelated')
  const out=project([activity('started',1),cipher,plain,wrong,e('tool.output',4,{callId:'c',output:''})],'root',100)
  assert.equal(out.messages.length,1);assert.equal(out.messages[0].text,'可读原文');assert.equal(out.messages[0].source,'hook')
  assert.equal(out.messages[0].unavailableReason,undefined);assert.match(out.messages[0].outcome,/送达未确认/)
 }
 const cipher=e('PreToolUse',1,{tool:'send_message',callId:'c',input:{target:'/root/a',message:encrypted}})
 for (const at of [0.5,2]) {
  const wrong=e('PostToolUse',at,{tool:'send_message',callId:'c',input:{target:'/root/b',message:'错误目标'}})
  assert.equal(project([activity('started',0),cipher,wrong],'root',100).messages[0].unavailableReason,'encrypted')
 }
})
test('本轮结束只影响精确子线程，主控停止不关闭其他成员', () => {
 const events = [activity('started',1),activity('started',2,'b','/root/b'),e('SubagentStop',3,{agentId:'a',text:'真实结果'}),e('Stop',4)]
 assert.equal(member(events).state,'completed');assert.equal(member(events).result,'真实结果');assert.equal(member(events,'b').state,'running');assert.equal(member(events,'root').state,'completed')
})
test('父身份的子线程工具 Hook 按精确转录调用归属去重，不生成主控发给自己的通信',()=>{
 const encrypted=`gAAAAAB${'a'.repeat(100)}=`
 const input={target:'/root',message:encrypted}
 const call={...e('tool.started',3,{tool:'send_message',callId:'child-report',input},'a','child-turn'),source:'transcript'}
 const hooks=[e('PreToolUse',4,{tool:'send_message',callId:'child-report',input},'root','parent-turn'),e('PostToolUse',5,{tool:'send_message',callId:'child-report',input,output:''},'root','parent-turn')]
 const events=[e('SubagentStart',1,{agentId:'a'}),e('metadata',2,{parentId:'root',name:'Zeno'},'a'),call,...hooks]
 for(const rows of [events,[...events].reverse()]){
  const out=project(rows,'root',100)
  assert.equal(out.messages.length,1)
  assert.equal(out.messages[0].id,'a:child-report');assert.equal(out.messages[0].sender,'a');assert.equal(out.messages[0].target,'root')
  assert.equal(out.messages[0].unavailableReason,'encrypted');assert.match(out.messages[0].outcome,/送达未确认/)
  assert.equal(out.members.find(m=>m.id==='root').state,'unknown','子线程 Hook 不把主控改为执行中')
 }
 const plain=project([...events,e('PostToolUse',6,{tool:'send_message',callId:'child-report',input:{target:'/root',message:'真实回报'},output:''})],'root',100)
 assert.equal(plain.messages.length,1);assert.equal(plain.messages[0].text,'真实回报');assert.equal(plain.messages[0].unavailableReason,undefined)
})
test('归属修正拒绝歧义调用、无关线程及目标或工具不一致，保留真实自发通信',()=>{
 const input={target:'/root',message:'原文'}
 const call={...e('tool.started',3,{tool:'send_message',callId:'c',input},'a'),source:'transcript'}
 const parent=e('PreToolUse',4,{tool:'send_message',callId:'c',input})
 const metadata=[e('SubagentStart',1,{agentId:'a'}),e('SubagentStart',1,{agentId:'b'})]
 const cases=[
  [call,{...parent,sessionId:'b'}],
  [{...call,sessionId:'unrelated'},parent],
  [call,{...parent,data:{...parent.data,input:{...input,target:'/root/a'}}}],
  [call,{...parent,data:{...parent.data,tool:'followup_task'}}],
  [call,{...call,id:'other-call',sessionId:'b'},parent],
 ]
 for(const rows of cases){const out=project([...metadata,...rows],'root',100);assert.ok(out.messages.some(m=>m.sender===rows.at(-1).sessionId&&m.id.endsWith(':c')))}
 const own=project([...metadata,{...call,sessionId:'root'},parent],'root',100)
 assert.equal(own.messages.length,1);assert.equal(own.messages[0].sender,'root');assert.equal(own.messages[0].target,'root')
})
test('追加任务调用返回不等于运行，后续开始事件才能恢复运行',()=>{
 const events=[activity('started',1),activity('completed',2),e('tool.started',3,{tool:'followup_task',callId:'c',input:{target:'/root/a',message:'继续'}}),e('tool.output',4,{callId:'c',output:{accepted:true}})]
 assert.equal(member(events).state,'completed');assert.equal(project(events,'root',100).messages[0].outcome,'调用已返回')
 assert.equal(member([...events,activity('started',5)]).state,'running')
})
test('真实消息工具空返回保留送达未确认，不把历史成员恢复运行',()=>{
 const events=[activity('started',1),activity('completed',2),e('tool.started',3,{tool:'send_message',callId:'empty-send',input:{target:'/root/a',message:'测试消息'}}),e('tool.output',4,{callId:'empty-send',output:''})]
 const snapshot=project(events,'root',100)
 assert.equal(snapshot.messages[0].outcome,'调用已返回 · 送达未确认')
 assert.equal(snapshot.members.find(m=>m.id==='a').state,'completed')
 assert.equal(snapshot.messages.length,1,'不补造回复或送达事件')
})
test('并发不同调用的审批不会被其他工具完成清除',()=>{
 const events=[e('turn.started',1),e('PermissionRequest',2,{callId:'a'}),e('PostToolUse',3,{callId:'b',tool:'exec'})]
 assert.equal(member(events,'root').state,'waitingApproval')
 assert.equal(member([...events,e('PostToolUse',4,{callId:'a'})],'root').state,'running')
})
test('旧轮次延迟停止不覆盖新轮次，恢复会话使旧运行观测失效',()=>{
 const events=[e('turn.started',1,{},'root','t1'),e('turn.started',2,{},'root','t2'),e('turn.completed',3,{},'root','t1')]
 assert.equal(member(events,'root').state,'running')
 assert.equal(member([...events,e('SessionStart',4,{source:'resume'})],'root').state,'unknown')
 assert.equal(member([activity('started',1)],'a',130000).stale,true)
})
test('路径通过真实线程活动关联，重复 Hook 和转录工具事件不会重复通讯',()=>{
 const started=e('tool.started',2,{tool:'send_message',callId:'c',input:{target:'/root/a',message:'核对'}})
 const events=[activity('started',1),started,{...started,id:'log:duplicate'},e('tool.output',3,{callId:'c',output:{status:'completed'}})]
 const out=project(events,'root',100)
 assert.equal(out.messages.length,1);assert.equal(out.messages[0].target,'a');assert.equal(out.members.find(m=>m.id==='a').state,'completed')
})
test('相对任务目标按发送者已观测路径解析，同名子任务不串线且不猜昵称',()=>{
 const events=[activity('started',1),activity('started',1,'b','/root/b'),
  e('agent.activity',2,{kind:'started',agentId:'ac',path:'/root/a/worker'},'a'),
  e('agent.activity',2,{kind:'started',agentId:'bc',path:'/root/b/worker'},'b'),
  e('tool.started',3,{tool:'followup_task',callId:'root-relative',input:{target:'a',message:'根任务续接'}}),
  e('tool.started',4,{tool:'send_message',callId:'a-relative',input:{target:'worker',message:'补充A'}},'a'),
  e('tool.started',5,{tool:'send_message',callId:'b-relative',input:{target:'worker',message:'补充B'}},'b'),
  e('tool.started',6,{tool:'send_message',callId:'unknown',input:{target:'worker',message:'不能猜同名目标'}}),
  e('metadata',7,{name:'nickname'},'ac'),
  e('tool.started',8,{tool:'send_message',callId:'nickname',input:{target:'nickname',message:'不能猜昵称'}}),
  e('tool.output',9,{callId:'root-relative',output:''})]
 const out=project(events,'root',100),targets=Object.fromEntries(out.messages.map(m=>[m.id,m.target]))
 assert.equal(targets['root:root-relative'],'a');assert.equal(targets['a:a-relative'],'ac');assert.equal(targets['b:b-relative'],'bc')
 assert.equal(targets['root:unknown'],'');assert.equal(targets['root:nickname'],'')
 assert.match(out.messages.find(m=>m.id==='root:root-relative').outcome,/送达未确认/)
})
test('原生列表返回的真实状态与 update_plan 输出按成员独立消费',()=>{
 const events=[activity('started',1),e('tool.started',2,{tool:'list_agents',callId:'l',input:{}}),e('tool.output',3,{callId:'l',output:{agents:[{agent_name:'/root/a',agent_status:{errored:'错误'}}]}}),e('tool.started',4,{tool:'update_plan',callId:'p',input:{plan:[{step:'检查合同',status:'in_progress'}]}}),e('tool.output',5,{callId:'p',output:{}})]
 assert.equal(member(events).state,'errored');assert.equal(project(events,'root',100).plans[0].steps[0].status,'in_progress')
})
test('未知工具不保存命令或输出；严格适配真实 SubAgentActivity 字段',()=>{
 const event=hookEvent({session_id:'r',hook_event_name:'PreToolUse',tool_name:'unknown_tool',tool_input:{cmd:'secret'},tool_response:'secret'})
 assert.equal(JSON.stringify(event).includes('secret'),false)
 const rows=transcriptEvents({timestamp:new Date(1).toISOString(),ordinal:1,type:'event_msg',payload:{type:'item_completed',item:{type:'SubAgentActivity',kind:'started',agent_thread_id:'a',agent_path:'/root/a'}}},'r')
 assert.equal(rows[0].data.agentId,'a');assert.equal(TRANSCRIPT_VERSION,'0.162.0-alpha.17.2')
})
test('异步询问返回仅表示已请求输入，不伪装成已经回答',()=>{
 const events=[e('turn.started',1),e('PreToolUse',2,{tool:'request_user_input_async',callId:'q',input:{questions:[]}}),e('PostToolUse',3,{tool:'request_user_input_async',callId:'q',output:{accepted:true}})]
 assert.equal(member(events,'root').state,'inputRequested')
 assert.equal(member([...events,e('UserPromptSubmit',4)],'root').state,'running')
})
test('计划未知返回格式保留未确认，不伪造计划更新成功',()=>{
 const start=e('tool.started',1,{tool:'update_plan',callId:'p',input:{plan:[{step:'检查',status:'completed'}]}})
 const a=project([start,e('tool.output',2,{callId:'p',output:'unknown response'})],'root',100)
 assert.equal(a.plans[0].confirmed,false)
 const b=project([start,e('tool.output',2,{callId:'p',output:'Plan updated'})],'root',100)
 assert.equal(b.plans[0].confirmed,true)
})
test('计划全部完成与新计划进行中都不会改写成员本轮运行事实',()=>{
 const events=[activity('started',1),e('tool.started',2,{tool:'update_plan',callId:'p',input:{plan:[{step:'结束的步骤',status:'completed'}]}},'a'),e('tool.output',3,{callId:'p',output:'Plan updated'},'a')]
 assert.equal(member(events).state,'running')
 const stopped=[...events,activity('completed',4),e('tool.started',5,{tool:'update_plan',callId:'q',input:{plan:[{step:'新步骤',status:'in_progress'}]}},'root'),e('tool.output',6,{callId:'q',output:'Plan updated'})]
 assert.equal(member(stopped).state,'completed')
})
test('原生 running 列表快照不会盖过待审批，精确审批调用返回才恢复',()=>{
 const events=[e('turn.started',1),e('PermissionRequest',2,{callId:'approval'}),e('tool.started',3,{tool:'list_agents',callId:'list',input:{}}),e('tool.output',4,{callId:'list',output:{agents:[{agent_name:'/root',agent_status:'running'}]}})]
 assert.equal(member(events,'root').state,'waitingApproval')
 assert.equal(member([...events,e('PostToolUse',5,{callId:'approval',tool:'exec_command'})],'root').state,'running')
})
test('超长通讯明确标记捕获截断，不把片段当成完整原文',()=>{
 const events=[activity('started',1),e('tool.started',2,{tool:'send_message',callId:'m',input:{target:'/root/a',message:'字'.repeat(12001)}})]
 const message=project(events,'root',100).messages[0]
 assert.equal(message.text.length,12000);assert.equal(message.truncated,true);assert.equal(message.source,'hook')
})
test('首次派发与本轮真实输出形成双向通讯，不推断送达且重复结束输出去重',()=>{
 const events=[e('tool.started',1,{tool:'spawn_agent',callId:'spawn',input:{message:'只读核对'}}),activity('started',2),e('PostToolUse',2.5,{tool:'collaborationspawn_agent',callId:'spawn'}),e('tool.output',3,{callId:'spawn',output:{task_name:'/root/a'}}),e('turn.completed',4,{text:'真实输出'},'a','t1'),e('SubagentStop',5,{agentId:'a',text:'真实输出'})]
 const out=project(events,'root',100)
 assert.equal(out.messages.length,2)
 assert.deepEqual(out.messages.map(m=>[m.sender,m.target,m.tool]),[['root','a','spawn_agent'],['a','root','agent_result']])
 assert.equal(out.messages[1].outcome,'已观测本轮输出')
 const again=project([...events,e('turn.started',6,{},'a','t2'),e('turn.completed',7,{text:'真实输出'},'a','t2')],'root',100)
 assert.equal(again.messages.length,3)
 assert.equal(toolName('collaborationspawn_agent'),'spawn_agent')
 assert.equal(toolName('collaboration.send_message'),'send_message')
 assert.equal(toolName('collaboration_unknown'),'collaboration_unknown')
})
test('限定版本的加密协作正文保留不可读状态，不把密文显示成任务说明',()=>{
 const encrypted=`gAAAAAB${'a'.repeat(100)}=`
 const events=[activity('started',1),e('tool.started',2,{tool:'spawn_agent',callId:'encrypted',input:{message:encrypted}}),e('tool.output',3,{callId:'encrypted',output:{task_name:'/root/a'}})]
 const out=project(events,'root',100)
 assert.equal(out.messages[0].unavailableReason,'encrypted');assert.equal(out.messages[0].text,'')
 assert.equal(out.members.find(m=>m.id==='a').description,'');assert.equal(JSON.stringify(out).includes(encrypted),false)
})
