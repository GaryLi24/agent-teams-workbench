import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, appendFile, symlink, rm, realpath } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { appendEvent, EventStore } from '../src/store.mjs'
import { TranscriptReader } from '../src/transcripts.mjs'
import { TRANSCRIPT_VERSION } from '../src/events.mjs'
import { project } from '../src/project.mjs'
const setup = async t => {const p=await mkdtemp(join(tmpdir(),'agent-teams-test-'));t.after(()=>rm(p,{recursive:true,force:true}));return p}
const line = (type,payload,ordinal=0) => JSON.stringify({type,payload,ordinal,timestamp:new Date(1000+ordinal).toISOString()})+'\n'
test('无Hook时按绑定ID读取当前转录，跨日子成员保留昵称，增量跟随原生状态',async t=>{
 const p=await setup(t),rootId='01a22be8-2402-7181-86f0-57207f70f911',childId='01a23086-5b40-7f43-8112-a75714703e38'
 const rootFolder=join(p,'2026/11/30'),childFolder=join(p,'2026/12/01');await mkdir(rootFolder,{recursive:true});await mkdir(childFolder,{recursive:true})
 const root=join(rootFolder,`rollout-${rootId}.jsonl`),child=join(childFolder,`rollout-${childId}.jsonl`)
 await writeFile(root,line('session_meta',{id:rootId,cli_version:TRANSCRIPT_VERSION})+line('event_msg',{type:'task_started',turn_id:'turn-root'},1))
 const reader=new TranscriptReader([p]);t.after(()=>reader.cache.clear())
 let out=await reader.collect([],rootId),team=project(out.events,rootId,1005)
 assert.equal(team.members.length,1);assert.equal(team.members[0].state,'running');assert.deepEqual(out.warnings,[])
 await appendFile(root,line('event_msg',{type:'item_completed',item:{type:'SubAgentActivity',kind:'started',agent_thread_id:childId,agent_path:'/root/worker'}},2))
 await writeFile(child,line('session_meta',{id:childId,cli_version:TRANSCRIPT_VERSION,agent_nickname:'Wegener',agent_path:'/root/worker',source:{subagent:{thread_spawn:{parent_thread_id:rootId}}}})+line('event_msg',{type:'task_started',turn_id:'turn-child'},3))
 // 同日期下的无关聊天正文不读取，文件名也不能通过前缀相似混入。
 await writeFile(join(childFolder,'rollout-unrelated.jsonl'),'不是JSON，不应读取')
 out=await reader.collect([],rootId);team=project(out.events,rootId,1005)
 assert.equal(team.members.length,2);assert.equal(team.members.find(m=>m.id===childId).name,'Wegener');assert.equal(team.members.find(m=>m.id===childId).state,'running');assert.deepEqual(out.warnings,[])
 out=await reader.collect([{type:'SubagentStart',sessionId:rootId,data:{agentId:childId,transcriptPath:child}}],rootId)
 assert.equal(project(out.events,rootId,1005).members.find(m=>m.id===rootId).state,'running','仅有子Hook路径也须独立定位当前主控')
 await appendFile(child,line('event_msg',{type:'task_complete',turn_id:'turn-child',last_agent_message:'成员真实结果'},4))
 await appendFile(root,line('event_msg',{type:'task_complete',turn_id:'turn-root'},5))
 out=await reader.collect([],rootId);team=project(out.events,rootId,1006)
 assert.ok(team.members.every(member=>member.state==='completed'));assert.equal(team.members.find(m=>m.id===childId).result,'成员真实结果')
 assert.ok(out.events.every(event=>[rootId,childId].includes(event.sessionId)))
})

test('定向定位仍核对文件身份和真实路径，缺失后新文件可在下次刷新定位',async t=>{
 const p=await setup(t),id='01a22be8-2402-7181-86f0-57207f70f911',reader=new TranscriptReader([p]);t.after(()=>reader.cache.clear())
 let out=await reader.collect([],id);assert.equal(out.events.length,0);assert.match(out.warnings.join(''),/尚未定位/)
 const file=join(p,`rollout-${id}.jsonl`);await writeFile(file,line('session_meta',{id:'other',cli_version:TRANSCRIPT_VERSION})+line('event_msg',{type:'task_started'},1))
 out=await reader.collect([],id);assert.equal(out.events.length,0);assert.match(out.warnings.join(''),/线程 ID 与已绑定身份不一致/)
 await writeFile(file,line('session_meta',{id,cli_version:TRANSCRIPT_VERSION})+line('event_msg',{type:'task_started'},1))
 out=await reader.collect([],id);assert.equal(project(out.events,id,1002).members[0].state,'running')
 const outside=await setup(t),outsideId='01a23086-5b40-7f43-8112-a75714703e38',external=join(outside,'private.jsonl')
 await writeFile(external,line('session_meta',{id:outsideId,cli_version:TRANSCRIPT_VERSION}));await symlink(external,join(p,`rollout-${outsideId}.jsonl`))
 out=await reader.collect([],outsideId);assert.equal(out.events.length,0);assert.match(out.warnings.join(''),/转录路径不在/)
 out=await reader.collect([],'../private');assert.equal(out.events.length,0)
})

test('多个独立进程式写入不丢成员事件；重复事件幂等',async t=>{
 const p=await setup(t);const events=Array.from({length:40},(_,i)=>({id:`e${i}`,at:1000+i,sessionId:'r',data:{},type:'Stop'}))
 await Promise.all(events.map(e=>appendEvent(e,p)));await appendEvent(events[0],p)
 assert.equal((await new EventStore(p).read()).events.length,40)
})
test('未知转录版本持续显示缺口，不会第二次刷新悄悄消失',async t=>{
 const p=await setup(t),path=join(p,'r.jsonl');await writeFile(path,line('session_meta',{id:'r',cli_version:'next'}))
 const reader=new TranscriptReader([p]);const hooks=[{sessionId:'r',data:{transcriptPath:path}}]
 for(let i=0;i<2;i++){const out=await reader.collect(hooks);assert.deepEqual(out.events.map(e=>e.type),['metadata']);assert.match(out.warnings.join(''),/执行事件尚未适配/)}
})
test('未知及未来版本独立恢复姓名和路径，不消费执行或继承记录；Hook可定位子文件',async t=>{
 const p=await setup(t),rootId='11111111-1111-1111-1111-111111111111',childId='22222222-2222-2222-2222-222222222222'
 for(const version of ['0.164.0-alpha.11.1','future-version']){
  const folder=join(p,version);await mkdir(folder)
  const root=join(folder,`rollout-${rootId}.jsonl`),child=join(folder,`rollout-${childId}.jsonl`)
  await writeFile(root,line('session_meta',{id:rootId,cli_version:version})+line('event_msg',{type:'task_complete',last_agent_message:'未知版本输出'},1))
  await writeFile(child,line('session_meta',{id:childId,cli_version:version,agent_nickname:'Cicero',agent_path:'/root/prepare_nethall_dev',source:{subagent:{thread_spawn:{parent_thread_id:rootId}}},subagent_history_start_ordinal:3})+line('session_meta',{id:rootId,cli_version:version,agent_nickname:'继承的主控'},1)+line('event_msg',{type:'task_complete',last_agent_message:'继承的结果'},2)+line('event_msg',{type:'task_complete',last_agent_message:'未知版本执行结果'},3))
  // 此处 Hook 未提供子文件路径，只允许根据已确认子 ID 在同目录定位。
  const reader=new TranscriptReader([folder]),hooks=[{type:'SubagentStart',sessionId:rootId,data:{agentId:childId,transcriptPath:root}}]
  for(let refresh=0;refresh<2;refresh++){
   const out=await reader.collect(hooks),snapshot=project(out.events,rootId)
   assert.equal(out.warnings.length,1);assert.match(out.warnings[0],/执行状态仅使用 Hooks/)
   assert.deepEqual(out.events.map(e=>e.type),['metadata','metadata'])
   const member=snapshot.members.find(m=>m.id===childId)
   assert.equal(member.name,'Cicero');assert.equal(member.path,'/root/prepare_nethall_dev');assert.equal(member.parentId,rootId)
   assert.equal(member.state,'unknown');assert.equal(member.result,'')
   assert.equal(snapshot.members.find(m=>m.id===rootId).name,'主控')
  }
  assert.deepEqual(await reader.read(child,'unrelated'),[],'缓存命中仍核对线程归属')
  const wrongReader=new TranscriptReader([folder]);assert.deepEqual(await wrongReader.read(child,'unrelated'),[],'未知版本也不能接受错误文件身份')
 }
})
test('身份元信息类型异常不进入显示或路径索引，缺少昵称仍可显示真实任务路径名',async t=>{
 const p=await setup(t),path=join(p,'child.jsonl'),reader=new TranscriptReader([p])
 await writeFile(path,line('session_meta',{id:'child',cli_version:'future',agent_nickname:{bad:'昵称'},agent_path:'/root/../fake',source:{subagent:{thread_spawn:{parent_thread_id:'root'}}}}))
 let out=project(await reader.read(path,'child'),'root'),member=out.members.find(m=>m.id==='child')
 assert.equal(member.name,'child');assert.equal(member.path,'')
 await writeFile(path,line('session_meta',{id:'child',cli_version:'future',agent_path:'/root/real_task',source:{subagent:{thread_spawn:{parent_thread_id:'root'}}}}))
 out=project(await new TranscriptReader([p]).read(path,'child'),'root');member=out.members.find(m=>m.id==='child')
 assert.equal(member.name,'real_task');assert.equal(member.path,'/root/real_task');assert.equal(member.state,'unknown')
})
test('已适配新旧版本均展示真实子昵称，继承的主控元信息不覆盖子身份',async t=>{
 const p=await setup(t),rootId='11111111-1111-1111-1111-111111111111',childId='22222222-2222-2222-2222-222222222222'
 for(const version of ['0.162.0-alpha.17.2','0.163.0-alpha.11.2','0.171.0-alpha.13.2']){
  const folder=join(p,version);await mkdir(folder)
  const root=join(folder,`rollout-${rootId}.jsonl`),child=join(folder,`rollout-${childId}.jsonl`)
  await writeFile(root,line('session_meta',{id:rootId,cli_version:version})+line('event_msg',{type:'item_completed',item:{type:'SubAgentActivity',kind:'started',agent_thread_id:childId,agent_path:'/root/dev_start'}},1))
  await writeFile(child,line('session_meta',{id:childId,cli_version:version,agent_nickname:'Helmholtz',agent_path:'/root/dev_start',source:{subagent:{thread_spawn:{parent_thread_id:rootId}}},subagent_history_start_ordinal:3})+line('session_meta',{id:rootId,cli_version:version,agent_nickname:'继承的主控'},1)+line('event_msg',{type:'task_complete',last_agent_message:'继承的结果'},2)+line('event_msg',{type:'task_complete',last_agent_message:'子任务真实结果'},3))
  const reader=new TranscriptReader([folder]),hooks=[{sessionId:rootId,data:{transcriptPath:root}}]
  for(let refresh=0;refresh<2;refresh++){
   const out=await reader.collect(hooks),snapshot=project(out.events,rootId)
   assert.deepEqual(out.warnings,[]);assert.equal(snapshot.members.length,2)
   const member=snapshot.members.find(m=>m.id===childId)
   assert.equal(member.name,'Helmholtz');assert.equal(member.path,'/root/dev_start');assert.equal(member.parentId,rootId)
   assert.equal(member.result,'子任务真实结果');assert.equal(snapshot.members.find(m=>m.id===rootId).name,'主控')
  }
 }
})
test('分块尾部记录与中文保真，越界符号链接和错误线程身份拒绝读取',async t=>{
 const p=await setup(t),root=join(p,'sessions');await mkdir(root)
 const path=join(root,'r.jsonl');await writeFile(path,line('session_meta',{id:'r',cli_version:TRANSCRIPT_VERSION}))
 const reader=new TranscriptReader([root]);assert.equal((await reader.read(path,'r')).length,1)
 const content=line('event_msg',{type:'task_complete',last_agent_message:'中文结果'},1),cut=content.indexOf('文')
 await appendFile(path,content.slice(0,cut));assert.equal((await reader.read(path,'r')).length,1)
 await appendFile(path,content.slice(cut));assert.equal((await reader.read(path,'r'))[1].data.text,'中文结果')
 assert.equal((await reader.read(path,'different')).length,0)
 const outside=join(p,'private.jsonl');await writeFile(outside,await readFile(path));const link=join(root,'link.jsonl');await symlink(outside,link)
 assert.equal((await reader.read(link,'r')).length,0);assert.match([...reader.warnings].join(''),/不在 Codex/)
})
test('未知工具只保存名称与返回事实，不缓存参数和输出',async t=>{
 const p=await setup(t),path=join(p,'r.jsonl')
 await writeFile(path,line('session_meta',{id:'r',cli_version:TRANSCRIPT_VERSION})+line('response_item',{type:'function_call',name:'unknown_tool',call_id:'c',arguments:'{"cmd":"secret-command"}'},1)+line('response_item',{type:'function_call_output',call_id:'c',output:'{"output":"secret-output"}'},2))
 const out=await new TranscriptReader([p]).read(path,'r')
 assert.equal(out.length,3);assert.equal(out[1].type,'tool.activity');assert.equal(JSON.stringify(out).includes('secret'),false)
})
test('子启动Hook允许明确父子双方路径，以文件元信息归属且不覆盖父转录',async t=>{
 const p=await setup(t),root=join(p,'parent.jsonl'),child=join(p,'child.jsonl')
 await writeFile(root,line('session_meta',{id:'root',cli_version:TRANSCRIPT_VERSION}))
 await writeFile(child,line('session_meta',{id:'child',cli_version:TRANSCRIPT_VERSION,subagent_history_start_ordinal:3})+line('session_meta',{id:'root',cli_version:TRANSCRIPT_VERSION},1)+line('event_msg',{type:'task_complete',last_agent_message:'继承父输出'},2)+line('event_msg',{type:'task_complete',last_agent_message:'真实子输出'},3))
 const hooks=[{type:'SessionStart',sessionId:'root',data:{transcriptPath:root}},{type:'SubagentStart',sessionId:'root',data:{agentId:'child',transcriptPath:child}}]
 const reader=new TranscriptReader([p]),out=await reader.collect(hooks)
 assert.deepEqual([...new Set(out.events.map(e=>e.sessionId))].sort(),['child','root']);assert.deepEqual(out.warnings,[])
 assert.equal(out.events.find(e=>e.type==='turn.completed').sessionId,'child')
 assert.equal(out.events.find(e=>e.type==='turn.completed').data.text,'真实子输出')
 assert.deepEqual((await reader.collect(hooks)).warnings,[])
 assert.equal((await reader.read(child,['unrelated'])).length,0)
})

test('转录裁剪正文时保留已确认身份和子线程关联，仍能定位原生昵称',async t=>{
 const dir=await setup(t),rootId='11111111-1111-1111-1111-111111111111',childId='22222222-2222-2222-2222-222222222222'
 const root=join(dir,`rollout-${rootId}.jsonl`),child=join(dir,`rollout-${childId}.jsonl`)
 const rows=[line('session_meta',{id:rootId,cli_version:TRANSCRIPT_VERSION}),line('event_msg',{type:'item_completed',item:{type:'SubAgentActivity',kind:'completed',agent_thread_id:childId,agent_path:'/root/worker'}},1)]
 for(let i=0;i<3000;i++)rows.push(line('response_item',{type:'message',role:'assistant',content:[{type:'output_text',text:'x'.repeat(2000)}]},i+2))
 await writeFile(root,rows.join(''));await writeFile(child,line('session_meta',{id:childId,cli_version:TRANSCRIPT_VERSION,agent_nickname:'Kepler',agent_path:'/root/worker',source:{subagent:{thread_spawn:{parent_thread_id:rootId}}}}))
 const reader=new TranscriptReader([dir]);t.after(()=>reader.cache.clear())
 const out=await reader.collect([{sessionId:rootId,data:{transcriptPath:root}}]),team=project(out.events,rootId)
 assert.equal(team.members.find(member=>member.id===childId).name,'Kepler')
 assert.ok(out.warnings.some(warning=>warning.includes('展示上限')))
 assert.ok(reader.cache.bytes<=reader.cache.maxBytes)
})

test('Hook读取按字节预算只返回最近记录，缓存淘汰不删除磁盘事件',async t=>{
 const dir=await setup(t),store=new EventStore(dir);t.after(()=>store.cache.clear())
 for(let i=0;i<5;i++)await appendEvent({id:`large-${i}`,at:1000+i,sessionId:'r',type:'Stop',data:{text:'x'.repeat(4*1024*1024)}},dir)
 const result=await store.read()
 assert.equal(result.truncated,true);assert.ok(result.events.length<5)
 assert.equal(result.events.at(-1).id,'large-4');assert.ok(store.cache.bytes<=store.cache.maxBytes)
 const {readdir}=await import('node:fs/promises');assert.equal((await readdir(join(dir,'events'))).length,5)
})

test('超长未结束记录仅跳过当前行并释放正文，保留已确认身份',async t=>{
 const dir=await setup(t),path=join(dir,'root.jsonl'),reader=new TranscriptReader([dir]);t.after(()=>reader.cache.clear())
 await writeFile(path,line('session_meta',{id:'root',cli_version:TRANSCRIPT_VERSION}));assert.equal((await reader.read(path,'root')).length,1)
 await appendFile(path,'x'.repeat(5*1024*1024))
 assert.deepEqual((await reader.read(path,'root')).map(event=>event.type),['metadata'])
 assert.equal(reader.cache.get(await realpath(path)).tail,'');assert.equal(reader.cache.get(await realpath(path)).skipping,true)
 assert.ok([...reader.warnings].some(warning=>warning.includes('已跳过')))
 await appendFile(path,'\n'+line('event_msg',{type:'task_complete',last_agent_message:'后续真实结果'},1))
 assert.equal((await reader.read(path,'root')).at(-1).data.text,'后续真实结果')
 assert.equal(reader.cache.get(await realpath(path)).skipping,false)
})


test('超长记录之后的真实父子事件仍可恢复昵称，首次加载与增量刷新均不重读失败',async t=>{
 const dir=await setup(t),rootId='11111111-1111-1111-1111-111111111111',childId='22222222-2222-2222-2222-222222222222'
 const root=join(dir,`rollout-${rootId}.jsonl`),child=join(dir,`rollout-${childId}.jsonl`)
 await writeFile(root,line('session_meta',{id:rootId,cli_version:TRANSCRIPT_VERSION})+line('response_item',{type:'message',role:'user',content:[{type:'input_text',text:'x'.repeat(5*1024*1024)}]},1)+line('event_msg',{type:'item_completed',item:{type:'SubAgentActivity',kind:'completed',agent_thread_id:childId,agent_path:'/root/worker'}},2))
 await writeFile(child,line('session_meta',{id:childId,cli_version:TRANSCRIPT_VERSION,agent_nickname:'Nietzsche',agent_path:'/root/worker',source:{subagent:{thread_spawn:{parent_thread_id:rootId}}}})+line('event_msg',{type:'task_complete',last_agent_message:'真实子结果'},3))
 const reader=new TranscriptReader([dir]);t.after(()=>reader.cache.clear())
 for(let refresh=0;refresh<2;refresh++){
  const out=await reader.collect([{sessionId:rootId,data:{transcriptPath:root}}]),member=project(out.events,rootId).members.find(member=>member.id===childId)
  assert.equal(member.name,'Nietzsche');assert.equal(member.parentId,rootId);assert.equal(member.state,'completed');assert.equal(member.result,'真实子结果')
  assert.ok(out.warnings.some(warning=>warning.includes('已跳过 1 条')))
 }
 assert.equal(reader.cache.get(await realpath(root)).tailBytes,0)
})

test('超过单次分块预算的巨行可跨刷新跳过，UTF8和文件身份边界保留',async t=>{
 const dir=await setup(t),path=join(dir,'root.jsonl'),reader=new TranscriptReader([dir]);t.after(()=>reader.cache.clear())
 await writeFile(path,line('session_meta',{id:'root',cli_version:TRANSCRIPT_VERSION}))
 const block='中'.repeat(256*1024)
 for(let i=0;i<24;i++)await appendFile(path,block)
 await appendFile(path,'\n'+line('event_msg',{type:'task_complete',last_agent_message:'后续中文结果'},1))
 let events=await reader.read(path,'root');assert.equal(events.length,1);assert.equal(reader.cache.get(await realpath(path)).skipping,true)
 assert.ok(reader.cache.bytes<1024*1024,'被跳过的正文不留在缓存中')
 events=await reader.read(path,'root');assert.equal(events.at(-1).data.text,'后续中文结果')
 assert.equal(reader.cache.get(await realpath(path)).skipped,1);assert.equal(reader.cache.get(await realpath(path)).tailBytes,0)
 assert.deepEqual(await reader.read(path,'unrelated'),[])
 const bad=join(dir,'unverified.jsonl');await writeFile(bad,'x'.repeat(5*1024*1024)+'\n'+line('event_msg',{type:'task_complete',last_agent_message:'不得读取'},2))
 assert.deepEqual(await reader.read(bad,'root'),[]);assert.ok([...reader.warnings].some(warning=>warning.includes('身份元信息')))
})
