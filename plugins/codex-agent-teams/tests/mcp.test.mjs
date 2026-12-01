import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, readdir, mkdir, writeFile, appendFile } from 'node:fs/promises'
import { appendEvent } from '../src/store.mjs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

for (const entry of ['src/server.mjs', 'dist/server.mjs']) test(`${entry}：只读工具、轻量打开、页面绑定与不可写边界`, async t => {
 const directory = await mkdtemp(join(tmpdir(), 'agent-teams-readonly-')); t.after(() => rm(directory, { recursive: true, force: true }))
 const client = new Client({ name: 'readonly-check', version: '1' })
 await client.connect(new StdioClientTransport({ command: process.execPath, args: [resolve(entry)], env: { ...process.env, CODEX_AGENT_TEAMS_DATA: directory, CODEX_HOME: join(directory, 'codex') }, stderr: 'pipe' })); t.after(() => client.close())
 const tools = (await client.listTools()).tools
 assert.deepEqual(tools.map(tool => tool.name).sort(), ['get_current_team_context', 'get_team_snapshot', 'get_workbench_snapshot', 'open_team_workbench'])
 assert.ok(tools.every(tool => tool.annotations.readOnlyHint))
 assert.deepEqual(tools.find(tool => tool.name === 'get_workbench_snapshot')._meta.ui.visibility, ['app'])
 const openTool = tools.find(tool => tool.name === 'open_team_workbench')
 assert.deepEqual(openTool._meta['openai/ui'].entrypoints, [{ type: 'thread' }])
 const call = (name, args = {}, threadId) => client.callTool({ name, arguments: args, ...(threadId ? { _meta: { thread_id: threadId } } : {}) })
 assert.equal((await call('open_team_workbench')).isError, true)
 const open = await call('open_team_workbench', {}, 'root')
 assert.deepEqual(open.structuredContent, { sessionId: 'root', currentSessionId: 'root' })
 assert.ok(JSON.stringify(open).length < 1000)
 assert.deepEqual(await readdir(directory), [], '打开工作台不创建额外任务、请求或登记数据')
 assert.equal((await call('open_team_workbench', { sessionId: 'other' }, 'root')).isError, true)
 await appendEvent({ id: 'edge', at: Date.now(), source: 'hook', type: 'SubagentStart', sessionId: 'root', data: { agentId: 'child' } }, directory)
 assert.equal((await call('open_team_workbench', {}, 'child')).structuredContent.sessionId, 'root')
 const full = await call('get_workbench_snapshot', { sessionId: 'root' }, 'root')
 assert.ok(full.structuredContent.members.some(member => member.id === 'child'))
 assert.ok(Array.isArray(full.structuredContent.activities))
 assert.equal((await call('get_workbench_snapshot', { sessionId: 'root' }, 'other')).isError, true)
 assert.equal((await call('get_workbench_snapshot', { sessionId: 'root' })).isError, true)
 for (const name of ['update_team_work', 'claim_team_work', 'release_team_work', 'finish_team_work', 'review_team_work', 'record_team_communication', 'prepare_plan_request', 'acknowledge_plan_request', 'confirm_team_recovery']) assert.equal((await call(name, {}, 'root')).isError, true)
 assert.deepEqual((await readdir(directory)).sort(), ['events'], '查询和被移除的写工具不会创建工作存储')
 // 真实手动入口可早于首次Hook；只读转录驱动主控执行和跨日成员增量出现。
 const rootId='01a22be8-2402-7181-86f0-57207f70f911',childId='01a23086-5b40-7f43-8112-a75714703e38'
 const rootFolder=join(directory,'codex/sessions/2026/11/30'),childFolder=join(directory,'codex/sessions/2026/12/01')
 await mkdir(rootFolder,{recursive:true});await mkdir(childFolder,{recursive:true})
 const rootFile=join(rootFolder,`rollout-${rootId}.jsonl`),childFile=join(childFolder,`rollout-${childId}.jsonl`),at=Date.now()
 const row=(type,payload,ordinal)=>JSON.stringify({type,payload,ordinal,timestamp:new Date(at+ordinal).toISOString()})+'\n'
 assert.equal((await call('open_team_workbench',{},rootId)).structuredContent.sessionId,rootId)
 let observed=await call('get_workbench_snapshot',{sessionId:rootId},rootId)
 assert.equal(observed.structuredContent.members[0].state,'unknown')
 await writeFile(rootFile,row('session_meta',{id:rootId,cli_version:'0.171.0-alpha.13.2'},0)+row('event_msg',{type:'task_started',turn_id:'root-turn'},1))
 observed=await call('get_workbench_snapshot',{sessionId:rootId},rootId)
 assert.equal(observed.structuredContent.members[0].state,'running');assert.match(observed.structuredContent.warnings.join(''),/已使用核对身份后的只读转录/)
 await appendFile(rootFile,row('event_msg',{type:'item_completed',item:{type:'SubAgentActivity',kind:'started',agent_thread_id:childId,agent_path:'/root/worker'}},2))
 await writeFile(childFile,row('session_meta',{id:childId,cli_version:'0.171.0-alpha.13.2',agent_nickname:'Wegener',source:{subagent:{thread_spawn:{parent_thread_id:rootId}}}},0)+row('event_msg',{type:'task_started',turn_id:'child-turn'},3))
 observed=await call('get_workbench_snapshot',{sessionId:rootId},rootId)
 assert.equal(observed.structuredContent.members.length,2);assert.equal(observed.structuredContent.members.find(m=>m.id===childId).name,'Wegener')
 assert.equal(observed.structuredContent.members.find(m=>m.id===childId).state,'running')
 await appendFile(childFile,row('event_msg',{type:'task_complete',turn_id:'child-turn',last_agent_message:'真实子结果'},4))
 await appendFile(rootFile,row('event_msg',{type:'task_complete',turn_id:'root-turn'},5))
 observed=await call('get_workbench_snapshot',{sessionId:rootId},rootId)
 assert.ok(observed.structuredContent.members.every(m=>m.state==='completed'))
 assert.equal((await call('get_workbench_snapshot',{sessionId:rootId},'other')).isError,true)
 assert.deepEqual((await readdir(directory)).sort(),['codex','events'],'无Hook读取不会补造Hook、信任或登记文件')
 if (entry.startsWith('dist/')) {
  const resource = await client.readResource({ uri: openTool._meta.ui.resourceUri })
  assert.match(resource.contents[0].text, /<html lang="zh-CN">/)
 }
})
