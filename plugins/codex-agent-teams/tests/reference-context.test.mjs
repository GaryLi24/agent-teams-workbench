import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { App } from '@modelcontextprotocol/ext-apps'
import { AppBridge } from '@modelcontextprotocol/ext-apps/app-bridge'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'

// 使用真实 SDK 验证合并、移除和应答竞态；不连接用户客户端。
test('成员和任务上下文合并去重，保留宿主恢复项，移除后不复活且不写草稿',{timeout:10000},async t=>{
 const dir=await mkdtemp(resolve('outputs/.context-'));t.after(()=>rm(dir,{recursive:true,force:true}))
 const file=join(dir,'context.mjs')
 await build({entryPoints:['ui/referenceContext.ts'],outfile:file,bundle:true,platform:'node',format:'esm',logLevel:'silent'})
 const {attachReference,syncReferenceContext}=await import(pathToFileURL(file).href)
 const capabilities={updateModelContext:{text:{}},experimental:{'openai/modelContext':{}}}
 for(const cap of [{},{experimental:capabilities.experimental},{updateModelContext:{text:{}}},{...capabilities,experimental:{'openai/modelContext':false}}]){
  const host={getHostCapabilities:()=>cap,updateModelContext:()=>assert.fail('未声明完整能力不得调用')}
  assert.equal(await attachReference(host,'@agent:a ','成员 · A'),'unsupported')
 }
 assert.equal(await attachReference(null,'@agent:a ','成员 · A'),'unsupported')
 const app=new App({name:'reference-context-test',version:'1'},{},{autoResize:false})
 const bridge=new AppBridge(null,{name:'isolated-context-host',version:'1'},capabilities)
 t.after(async()=>{await app.close();await bridge.close()})
 const initial={content:[{type:'text',text:'已有附件',_meta:{'openai/title':'保留附件'}}],structuredContent:{preserved:true}}
 bridge.onmessage=async()=>assert.fail('上下文引用不能提交消息或改写草稿')
 const requests=[]
 let reject=false,hold=false,finish,notify
 app.onhostcontextchanged=context=>{syncReferenceContext(app,context);notify?.();notify=undefined}
 const changed=context=>new Promise(resolve=>{notify=resolve;bridge.setHostContext(context)})
 bridge.onupdatemodelcontext=async params=>{
  requests.push(params)
  if(reject)throw new Error('宿主拒绝添加上下文')
  bridge.setHostContext({'openai/modelContext':{updateId:`update-${requests.length}`,...params}})
  if(hold)await new Promise(resolve=>{finish=resolve})
  return {}
 }
 const [a,b]=InMemoryTransport.createLinkedPair();await bridge.connect(b);await app.connect(a)
 await changed({'openai/modelContext':{updateId:'restored',...initial}})
 syncReferenceContext(app,app.getHostContext())
 await attachReference(app,'@agent:a ','成员 · A')
 await attachReference(app,'@task:t ','任务 · T')
 await attachReference(app,'@agent:a ','成员 · 新名称')
 assert.deepEqual(requests.at(-1).content.map(item=>item.text),['已有附件','@agent:a ','@task:t '])
 assert.equal(requests.at(-1).content[1]._meta['openai/title'],'成员 · 新名称')
 assert.deepEqual(requests.at(-1).structuredContent,{preserved:true})
 syncReferenceContext(app,{theme:'dark'})
 reject=true;await assert.rejects(attachReference(app,'@task:rejected ','任务 · 拒绝'),/宿主拒绝/)
 reject=false;await attachReference(app,'@task:next ','任务 · 下一项')
 assert.equal(requests.at(-1).content.some(item=>item.text==='@task:rejected '),false,'拒绝的项不得在下次恢复')
 await assert.rejects(attachReference(app,'@agent:a ',' '),/引用名称无效/)
 await changed({'openai/modelContext':null})
 await attachReference(app,'@agent:b ','成员 · B')
 assert.deepEqual(requests.at(-1).content.map(item=>item.text),['@agent:b '],'删除后新引用不能带回原附件')
 hold=true
 const pending=attachReference(app,'@task:pending ','任务 · 进行中')
 // 等到请求实际抵达宿主，再模拟用户在请求期间删除整组附件。
 while(!finish)await new Promise(resolve=>setImmediate(resolve))
 await changed({'openai/modelContext':null})
 finish();await pending;hold=false
 await attachReference(app,'@task:last ','任务 · 最后一项')
 assert.deepEqual(requests.at(-1).content.map(item=>item.text),['@task:last '],'延迟应答不能复活已移除引用')
 const restored=requests.at(-1)
 await changed({'openai/modelContext':{updateId:'another-mount',...restored}})
 await attachReference(app,'@agent:c ','成员 · C')
 assert.deepEqual(requests.at(-1).content.map(item=>item.text),['@task:last ','@agent:c '])
})
