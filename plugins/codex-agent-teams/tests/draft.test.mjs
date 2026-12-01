import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { App, McpUiMessageRequestSchema } from '@modelcontextprotocol/ext-apps'
import { AppBridge } from '@modelcontextprotocol/ext-apps/app-bridge'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'

// 用真实 SDK 往返验证 _meta 不被剥离；不会连接 Codex 或提交真实消息。
test('草稿扩展经真实 SDK 保留引用标题与 send:false，无能力不发请求，失败不报成功',async t=>{
 const dir=await mkdtemp(resolve('outputs/.draft-'));t.after(()=>rm(dir,{recursive:true,force:true}))
 const file=join(dir,'draft.mjs')
 await build({entryPoints:['ui/draft.ts'],outfile:file,bundle:true,platform:'node',format:'esm',logLevel:'silent'})
 const {appendDraft,draftReference}=await import(pathToFileURL(file).href)
 const agent=draftReference('agent','member-exact-id'),task=draftReference('task','work-exact-id')
 assert.equal(agent,'@agent:member-exact-id ');assert.equal(task,'@task:work-exact-id ')
 assert.throws(()=>draftReference('agent','a b'))
 for(const capability of [undefined,{}]){
  const app=new App({name:'draft-test',version:'1'},{},{autoResize:false})
  const bridge=new AppBridge(null,{name:'no-extension',version:'1'},{message:{},experimental:capability})
  let calls=0;bridge.onmessage=async()=>{calls++;return {}}
  const [a,b]=InMemoryTransport.createLinkedPair();await bridge.connect(b);await app.connect(a)
  assert.equal(await appendDraft(app,agent,'成员 · Turing'),'unsupported');assert.equal(calls,0)
  await app.close();await bridge.close()
 }
 for(const capability of [false,[]])assert.equal(await appendDraft({getHostCapabilities:()=>({experimental:{'openai/message':capability}}),sendMessage:()=>assert.fail('不得发送')},agent),'unsupported')
 assert.equal(await appendDraft(null,agent),'unsupported')
 const app=new App({name:'draft-test',version:'1'},{},{autoResize:false})
 const bridge=new AppBridge(null,{name:'extension-test',version:'1'},{message:{},experimental:{'openai/message':{}}})
 t.after(async()=>{await app.close();await bridge.close()})
 bridge.removeRequestHandler('ui/message')
 const extensionSchema=McpUiMessageRequestSchema.extend({params:McpUiMessageRequestSchema.shape.params.passthrough()})
 let draft='原有用户草稿 ',sent=0,requests=[],fail=false
 const attachments=[]
 const handle=async params=>{
  requests.push(params)
  if(fail==='throw')throw new Error('真实测试拒绝')
  if(fail)return {isError:true}
  if(params._meta?.['openai/message']?.send!==false){sent++;throw new Error('禁止发送')}
  assert.equal(params._meta['openai/message'].target,'active')
  for(const block of params.content){
   if(block._meta?.['openai/title'])attachments.push(block)
   else draft+=block.text
  }
  return {}
 }
 bridge.setRequestHandler(extensionSchema,request=>handle(request.params))
 const [a,b]=InMemoryTransport.createLinkedPair();await bridge.connect(b);await app.connect(a)
 assert.equal(await appendDraft(app,agent),'requested');assert.equal(await appendDraft(app,task),'requested')
 assert.equal(draft,'原有用户草稿 '+agent+task);assert.equal(sent,0)
 assert.deepEqual(requests[0],{role:'user',content:[{type:'text',text:agent}],_meta:{'openai/message':{target:'active',send:false}}})
 assert.equal(await appendDraft(app,agent,'成员 · Turing'),'requested')
 assert.equal(await appendDraft(app,task,'任务 · 核对 **接口**'),'requested')
 assert.deepEqual(attachments,[{type:'text',text:agent,_meta:{'openai/title':'成员 · Turing'}},{type:'text',text:task,_meta:{'openai/title':'任务 · 核对 **接口**'}}],'真实 SDK 保留内容块标题，显示名称与精确引用分离')
 assert.equal(draft,'原有用户草稿 '+agent+task,'带标题引用不改写已有普通草稿')
 assert.equal(sent,0)
 const before=requests.length
 await assert.rejects(appendDraft(app,agent,'   '),/引用名称无效/)
 assert.equal(requests.length,before,'无效标题不发请求')
 fail=true;await assert.rejects(appendDraft(app,agent,'成员 · Turing'),/宿主拒绝/);assert.equal(sent,0)
 assert.equal(requests.length,before+1,'拒绝后不自动重试文本，避免重复追加')
 assert.equal(attachments.length,2,'失败不添加引用')
 assert.equal(draft,'原有用户草稿 '+agent+task)
 fail='throw'
 await assert.rejects(appendDraft(app,agent),/真实测试拒绝/)
})
