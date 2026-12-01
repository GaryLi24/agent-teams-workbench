import test from 'node:test'
import assert from 'node:assert/strict'
import { projectActivities } from '../src/activity.mjs'
import { transcriptEvents, TRANSCRIPT_VERSION } from '../src/events.mjs'

let sequence = 0
const e = (type, at, data = {}, sessionId = 'root', turnId = 't1') => ({ id: `activity-test:${++sequence}`, type, at, data, sessionId, turnId, source: 'transcript' })

test('assistant commentary/final 只保留公开正文并区分阶段', () => {
  const out = projectActivities([
    e('assistant.commentary', 1, { text: '正在检查项目' }),
    e('assistant.final', 2, { text: '检查完成' }),
    e('assistant.commentary', 3, { text: `gAAAAAB${'a'.repeat(100)}=` }),
  ], ['root'])
  assert.deepEqual(out.activities.filter(item=>!item.unavailableReason).map(item => [item.kind, item.phase, item.text]), [['message', 'commentary', '正在检查项目'], ['message', 'final_answer', '检查完成']])
})

test('普通工具保留名称和允许命令摘要，未知工具不保存输入', () => {
  const out = projectActivities([
    e('tool.started', 1, { tool: 'exec_command', callId: 'c', input: { cmd: 'git status --short' } }),
    e('tool.output', 2, { callId: 'c', output: { output: ' M src/project.mjs' } }),
    e('tool.started', 3, { tool: 'private_tool', callId: 'x', input: { secret: 'do-not-store' } }),
    e('tool.output', 4, { callId: 'x', output: { output: 'private-output' } }),
  ], ['root'])
  assert.equal(out.activities[0].summary, 'git status --short')
  assert.equal(out.activities[0].output, ' M src/project.mjs')
  assert.equal(out.activities[0].status, 'returned')
  assert.equal(out.activities[1].tool, 'private_tool')
  assert.equal('summary' in out.activities[1], false)
  assert.equal('output' in out.activities[1], false)
  assert.equal(JSON.stringify(out).includes('do-not-store'), false)
})

test('并发工具分别结算，结束时未返回调用标记 unknown', () => {
  const out = projectActivities([
    e('tool.started', 1, { tool: 'exec_command', callId: 'a', input: { cmd: 'pwd' } }),
    e('tool.started', 2, { tool: 'exec_command', callId: 'b', input: { cmd: 'ls' } }),
    e('tool.output', 3, { callId: 'a', output: { exit_code: 0, output: 'ok' } }),
    e('turn.completed', 4, { text: 'done' }),
  ], ['root'])
  assert.deepEqual(out.activities.filter(item => item.kind === 'tool').map(item => item.status), ['returned', 'unknown'])
})

test('活动按成员隔离、每成员最多保留100条', () => {
  const events = Array.from({ length: 105 }, (_, i) => e('assistant.commentary', i + 1, { text: `m${i}` }, 'worker', 'w'))
  const out = projectActivities([...events, e('assistant.commentary', 200, { text: 'root' })], ['root', 'worker'])
  assert.equal(out.activities.filter(item => item.agentId === 'worker').length, 100)
  assert.equal(out.activities.some(item => item.text === 'root'), true)
  assert.deepEqual(out.activitiesTruncated, ['worker'])
})

test('当前转录版本识别 assistant message 的 commentary 和 final', () => {
  const commentary = transcriptEvents({ id: 'r1', timestamp: new Date(1).toISOString(), ordinal: 1, type: 'response_item', payload: { type: 'message', role: 'assistant', phase: 'commentary', content: [{ type: 'output_text', text: '进展' }] } }, 'root')
  const final = transcriptEvents({ id: 'r2', timestamp: new Date(2).toISOString(), ordinal: 2, type: 'response_item', payload: { type: 'message', role: 'assistant', phase: 'final_answer', content: [{ type: 'output_text', text: '结果' }] } }, 'root')
  assert.equal(TRANSCRIPT_VERSION, '0.162.0-alpha.17.2')
  assert.equal(commentary[0].type, 'assistant.commentary')
  assert.equal(final[0].type, 'assistant.final')
})

test('真实读取链路保留允许命令与结果、轮次、截断和脱敏，跳过继承历史', async t => {
  const {mkdtemp,writeFile,rm} = await import('node:fs/promises')
  const {tmpdir} = await import('node:os'),{join} = await import('node:path')
  const {TranscriptReader} = await import('../src/transcripts.mjs')
  const dir = await mkdtemp(join(tmpdir(),'team-activity-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const rows = [
    ['session_meta',{id:'worker',cli_version:TRANSCRIPT_VERSION,subagent_history_start_ordinal:2}],
    ['response_item',{type:'message',role:'assistant',phase:'commentary',content:[{type:'output_text',text:'继承父历史'}]}],
    ['event_msg',{type:'task_started',turn_id:'new-turn'}],
    ['response_item',{type:'function_call',name:'exec_command',call_id:'cmd',arguments:JSON.stringify({cmd:'TOKEN=private-value pwd',file_content:'不要缓存'})}],
    ['response_item',{type:'function_call_output',call_id:'cmd',output:JSON.stringify({exit_code:1,output:'password="private password" '+ '长'.repeat(13000)})}],
    ['response_item',{type:'reasoning',summary:[{text:'隐藏推理'}]}],
    ['response_item',{type:'message',role:'assistant',phase:'final_answer',content:[{type:'output_text',text:'本轮结果'}]}],
    ['event_msg',{type:'task_complete',turn_id:'new-turn',last_agent_message:'本轮结果'}],
  ].map(([type,payload],ordinal)=>JSON.stringify({type,payload,ordinal,timestamp:new Date(1000+ordinal).toISOString()})).join('\n')+'\n'
  const path=join(dir,'worker.jsonl');await writeFile(path,rows)
  const events=await new TranscriptReader([dir]).read(path,'worker')
  const out=projectActivities(events,['worker'])
  assert.equal(out.activities.length,2)
  assert.equal(out.activities[0].summary,'TOKEN=[已隐藏] pwd')
  assert.equal(out.activities[0].turnId,'new-turn')
  assert.equal(out.activities[0].status,'failed')
  assert.equal(out.activities[0].truncated,true)
  assert.equal(out.activities[0].output.length,12000)
  assert.equal(out.activities[1].phase,'final_answer')
  for(const value of ['private-value','private password','不要缓存','隐藏推理','继承父历史'])assert.equal(JSON.stringify(events).includes(value),false)
})

test('Hook/转录去重不会将已返回调用改回运行，子停止不结束父工具',()=>{
 const events=[e('PreToolUse',1,{tool:'exec_command',callId:'a',input:{cmd:'pwd'}}),e('tool.output',2,{callId:'a',output:{output:'ok'}}),e('tool.activity',3,{tool:'exec_command',callId:'a'}),e('tool.activity',4,{tool:'exec_command',callId:'b'}),e('SubagentStop',5,{agentId:'worker',text:'子结果'})]
 const out=projectActivities(events,['root','worker'])
 assert.equal(out.activities.filter(item=>item.id.endsWith(':a')).length,1)
 assert.equal(out.activities.find(item=>item.id.endsWith(':a')).status,'returned')
 assert.equal(out.activities.find(item=>item.id.endsWith(':b')).status,'running')
 assert.equal(out.activities.find(item=>item.kind==='message').agentId,'worker')
})

test('限定版本的实际 CommandExecution 和 custom_tool_call 契约可读且不读取JS源码',()=>{
 const row={type:'event_msg',ordinal:1,timestamp:new Date(1).toISOString(),payload:{type:'item_completed',started_at_ms:1,completed_at_ms:1,item:{type:'CommandExecution',id:'cmd',command:['/bin/zsh','-lc','pwd'],aggregated_output:'/project',exit_code:0,status:'completed'}}}
 const out=projectActivities(transcriptEvents(row,'root'),['root'])
 assert.equal(out.activities.length,1)
 assert.equal(out.activities[0].status,'returned')
 assert.equal(out.activities[0].output,'/project')
 assert.match(out.activities[0].summary,/pwd/)
 const custom=transcriptEvents({type:'response_item',ordinal:2,payload:{type:'custom_tool_call',name:'exec',call_id:'js',input:'private JS code'}},'root')
 assert.equal(custom[0].type,'tool.activity')
 assert.equal(JSON.stringify(custom).includes('private JS code'),false)
})

test('文件变更只记录路径与返回状态，绝不复制diff正文',()=>{
 const row={type:'event_msg',ordinal:1,payload:{type:'item_completed',item:{type:'FileChange',id:'f',status:'completed',changes:{'src/example.mjs':{diff:'private file body'}}}}}
 const events=transcriptEvents(row,'root'),out=projectActivities(events,['root'])
 assert.equal(out.activities[0].summary,'src/example.mjs')
 assert.equal(out.activities[0].status,'returned')
 assert.equal(JSON.stringify(events).includes('private file body'),false)
})
