import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { App, McpUiMessageRequestSchema } from '@modelcontextprotocol/ext-apps'
import { AppBridge } from '@modelcontextprotocol/ext-apps/app-bridge'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'

test('任务提交经真实 SDK 发送简短请求，失败重试保留身份且不写草稿',{timeout:10000},async t=>{
 const dir=await mkdtemp(resolve('outputs/.submit-plan-'));t.after(()=>rm(dir,{recursive:true,force:true}))
 const file=join(dir,'submit.mjs')
 await build({entryPoints:['ui/submitPlan.ts'],outfile:file,bundle:true,platform:'node',format:'esm',logLevel:'silent'})
 const {submitPlan}=await import(pathToFileURL(file).href)
 const input={id:'request-a',kind:'create',title:'新任务',instructions:'用户填写的任务需求正文',acceptance:'页面验证'}
 const unavailable={getHostCapabilities:()=>({}),callServerTool:()=>assert.fail('无能力不得保存请求'),sendMessage:()=>assert.fail('无能力不得发送')}
 await assert.rejects(submitPlan(unavailable,'root',[input]),/不支持直接提交/)
 const app=new App({name:'submit-plan-test',version:'1'},{},{autoResize:false})
 const bridge=new AppBridge(null,{name:'isolated-submit-host',version:'1'},{serverTools:{},message:{},experimental:{'openai/message':{}}})
 t.after(async()=>{await app.close();await bridge.close()})
 const calls=[],sent=[];let failPrepare=false,failSend=true
 bridge.oncalltool=async ({name,arguments:args})=>{
  assert.equal(name,'prepare_plan_request');calls.push(args)
  if(failPrepare&&args.id==='request-b')return {isError:true,content:[{type:'text',text:'真实校验失败'}]}
  const {sessionId,...input}=args
  return {content:[],structuredContent:{request:{id:input.id,sessionId,input,title:input.title,state:'prepared'},draft:'不应进入正文的内部字段'}}
 }
 bridge.removeRequestHandler('ui/message')
 bridge.setRequestHandler(McpUiMessageRequestSchema.extend({params:McpUiMessageRequestSchema.shape.params.passthrough()}),async ({params})=>{
  assert.deepEqual(params._meta['openai/message'],{target:'active',send:true})
  assert.doesNotMatch(params.content[0].text,/用户填写的任务需求正文|内部字段|"kind"/)
  if(failSend)throw new Error('隔离宿主拒绝提交')
  sent.push(params);return {}
 })
 const [a,b]=InMemoryTransport.createLinkedPair();await bridge.connect(b);await app.connect(a)
 await assert.rejects(submitPlan(app,'root',[input]),/隔离宿主拒绝提交/)
 assert.equal(calls.length,1);assert.equal(sent.length,0)
 failSend=false;await submitPlan(app,'root',[input])
 assert.equal(calls.length,1,'发送失败后复用已保存请求');assert.equal(sent.length,1)
 assert.match(sent[0].content[0].text,/请求 ID：request-a/)
 await submitPlan(app,'root',[{acceptance:input.acceptance,instructions:input.instructions,title:input.title,kind:input.kind,id:input.id}])
 assert.equal(sent.length,1,'同一语义请求字段顺序不同也不重复提交')
 await assert.rejects(submitPlan(app,'root',[{...input,title:'改名'}]),/内容已变化/)
 const batch=[{...input,id:'request-c'},{...input,id:'request-b'}]
 failPrepare=true;await assert.rejects(submitPlan(app,'root',batch),/真实校验失败/)
 assert.equal(sent.length,1,'部分保存失败不能发送残缺批次')
 failPrepare=false;await submitPlan(app,'root',batch)
 assert.equal(calls.filter(call=>call.id==='request-c').length,1)
 assert.equal(calls.filter(call=>call.id==='request-b').length,2)
 assert.match(sent.at(-1).content[0].text,/request-c[\s\S]*request-b/)
})
