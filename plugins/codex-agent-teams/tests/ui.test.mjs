import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { createElement as h } from 'react'
import { renderToStaticMarkup as renderMarkup } from 'react-dom/server'
import { Provider } from '@radix-ui/react-tooltip'
const renderToStaticMarkup=element=>renderMarkup(h(Provider,null,element))

const fixture={id:'a',parentId:'root',name:'Nash',path:'/root/test',role:'tester',state:'running',lastAt:1000,stale:false,tool:'',result:'',source:'hook'}
test('通讯 Markdown 安全、换行与原文；角色状态通过可访问名称呈现',async t=>{
 await mkdir('outputs',{recursive:true})
 const dir=await mkdtemp(resolve('outputs/.ui-check-'));t.after(()=>rm(dir,{recursive:true,force:true}))
 const out=join(dir,'ui.mjs')
 await build({stdin:{contents:'export * from "./ui/MessageReader.tsx"; export * from "./ui/member.tsx"; export * from "./ui/MessageList.tsx"; export * from "./ui/WorkPlans.tsx"; export { PlanList } from "./ui/PlanBoard.tsx"; export * from "./ui/flights.ts"; export * from "./ui/insights.ts";export * from "./ui/nativeAvatar.ts";',resolveDir:process.cwd(),loader:'ts'},outfile:out,bundle:true,packages:'external',platform:'node',format:'esm',jsx:'automatic',loader:{'.module.css':'local-css'},logLevel:'silent'})
 const ui=await import(pathToFileURL(out).href)
 const markdown='# 阅读标题\n\n第一行\n第二行  \n第三行\n\n- 项目一\n  - 子项目\n\n```js\nconst a = "长代码"\n```\n\n| 列 | 值 |\n| --- | --- |\n| A | B |\n\n[危险](javascript:alert(1))\n\n<img src=x onerror=alert(1)>\n\n![图片](https://example.com/private.png)'
 const html=renderToStaticMarkup(h(ui.MessageBody,{text:markdown}))
 assert.match(html,/<h1>阅读标题<\/h1>/);assert.match(html,/<ul>/);assert.match(html,/<table>/);assert.match(html,/<pre><code/)
 assert.equal((html.match(/<br\/>/g)||[]).length,2)
 assert.doesNotMatch(html,/<script|<img|onerror=|href="javascript:/)
 const character=renderToStaticMarkup(h(ui.Character,{member:fixture,activity:true}))
 assert.match(character,/aria-label="Nash：运行中"/);assert.match(character,/class="agent-activity"/);assert.doesNotMatch(character,/>运行中</)
 const stopped=renderToStaticMarkup(h(ui.Character,{member:{...fixture,state:'completed'},activity:true}))
 assert.match(stopped,/aria-label="Nash：本轮结束"/);assert.doesNotMatch(stopped,/class="agent-activity"/)
 assert.equal(ui.isObservedRunning({...fixture,stale:true}),false)
 const failed=renderToStaticMarkup(h(ui.Character,{member:{...fixture,state:'errored'}}))
 assert.match(failed,/aria-label="Nash：执行出错"/);assert.match(failed,/data-state="errored"/)
 const interrupted=renderToStaticMarkup(h(ui.Character,{member:{...fixture,state:'interrupted'}}))
 assert.match(interrupted,/aria-label="Nash：已中断"/);assert.match(interrupted,/data-state="interrupted"/)
 assert.match(ui.memberColor(fixture)['--agent-color'],/^light-dark\(/)
 const source=JSON.parse(await readFile('assets/native-agents/source.json','utf8'))
 assert.equal(source.palette.length,28)
 for(const record of source.palette)for(const theme of ['light','dark']){
  const svg=await readFile(join('assets/native-agents',record[theme].file))
  assert.equal(createHash('sha256').update(svg).digest('hex'),record[theme].sha256)
 }
 const gibbs='01a132d8-7a13-7c62-8d27-d46890c0d90d'
 assert.equal(ui.nativeAvatarIndex(gibbs),7,'与客户端公式的独立整数计算样本一致')
 const stale=renderToStaticMarkup(h(ui.Character,{member:{...fixture,stale:true},activity:true}))
 assert.match(stale,/data-state="unknown"/);assert.doesNotMatch(stale,/class="agent-activity"/)
 const reader=renderToStaticMarkup(h(ui.MessageReader,{message:{id:'m',sender:'a',target:'root',targetLabel:'',text:'完整的 **原文**',tool:'send_message',at:1000,outcome:'调用已返回'},members:[fixture],onClose:()=>{},onSelectMember:()=>{},onOpenLink:async()=>{}}))
 assert.match(reader,/<details class="message-info"><summary>/);assert.doesNotMatch(reader,/<details[^>]* open/)
 assert.doesNotMatch(reader,/role="tab(list)?"/);assert.match(reader,/复制通讯原文/)
 const unavailable=renderToStaticMarkup(h(ui.MessageReader,{sessionId:'root',message:{id:'encrypted',sender:'a',target:'root',targetLabel:'',text:'',unavailableReason:'encrypted',tool:'spawn_agent',at:1000,outcome:'调用已返回'},members:[fixture],onClose:()=>{},onSelectMember:()=>{},onOpenLink:async()=>{}}))
 assert.match(unavailable,/保留调用事实/);assert.doesNotMatch(unavailable,/复制通讯原文/);assert.doesNotMatch(unavailable,/复制补登资料/);assert.match(unavailable,/宿主密文，正文不可恢复/)
 const registered=renderToStaticMarkup(h(ui.MessageReader,{message:{id:'recorded',sender:'a',target:'root',targetLabel:'',text:'发送者保留的 **完整正文**',bodySource:'sender-record',bodyRecordedAt:2000,source:'hook',tool:'send_message',at:1000,outcome:'调用已返回 · 送达未确认'},members:[fixture],onClose:()=>{},onSelectMember:()=>{},onOpenLink:async()=>{}}))
 assert.match(registered,/<strong>完整正文<\/strong>/);assert.match(registered,/发送者登记原文/);assert.match(registered,/复制通讯原文/);assert.match(registered,/送达未确认/);assert.match(registered,/宿主密文无法独立比对/)
 const message=(id,at,sender='a',target='root')=>({id,at,sender,target,targetLabel:'',text:`正文 ${id}\n\n 第二行`,tool:'send_message',source:'hook',outcome:'调用已返回'})
 assert.equal(ui.bodyStatus({text:'',unavailableReason:'encrypted'}),'encrypted')
 assert.equal(ui.bodyStatus({text:'',tool:'send_message'}),'tool_only')
 assert.equal(ui.bodyStatus({text:'可读',truncated:true}),'truncated')
 assert.equal(ui.bodyStatus({text:'登记',bodySource:'sender-record'}),'sender_recorded')
 assert.equal(ui.matchesMessageFilter({text:'',unavailableReason:'encrypted'},'needs_body'),true)
 const attention=ui.attentionItems({members:[{...fixture,workGap:true}],messages:[{id:'missing',sender:'a',target:'root',targetLabel:'',text:'',unavailableReason:'encrypted',tool:'send_message',at:2,outcome:'调用已返回'}],tasks:[{id:'pending',revision:1,ownerId:'a',title:'结果',status:'completed',goal:'',constraints:'',acceptance:'',evidence:'',blockers:'',next:'',result:'已完成',updatedAt:3,updatedBy:'a',source:'plugin-work-record'}]})
 assert.deepEqual(attention.map(item=>item.type).sort(),['result_pending_acceptance','unreadable_body','work_gap'])
 const tracker=new ui.MessageTracker(),old=message('old',1),one=message('one',2),two=message('two',3,'root','a')
 assert.deepEqual(tracker.collect('root',[old],true),[])
 assert.deepEqual(tracker.collect('root',[old,one,two],true).map(m=>m.id),['one','two'])
 assert.equal(ui.pairId(one),ui.pairId(two))
 assert.deepEqual(tracker.collect('root',[old,{...one,outcome:'已返回'},two],true),[])
 const hidden=message('hidden',4)
 assert.deepEqual(tracker.collect('root',[old,one,two,hidden],false),[])
 assert.deepEqual(tracker.collect('root',[old,one,two,hidden],true),[])
 assert.deepEqual(tracker.collect('other',[one,two],true),[])
 const resume=new ui.MessageTracker()
 resume.collect('root',[old],false,1)
 resume.collect('root',[old],true,10)
 assert.deepEqual(resume.collect('root',[old,message('during-hidden',5)],true,11),[])
 assert.equal(resume.collect('root',[old,message('during-hidden',5),message('after-resume',12)],true,13)[0].id,'after-resume')
 const list=renderToStaticMarkup(h(ui.MessageList,{messages:[old,one,two],members:[fixture],onSelect:()=>{},onRead:()=>{}}))
 assert.ok(list.indexOf('正文 one')<list.indexOf('正文 two'),'聊天按时间正序阅读')
 assert.match(list,/dateTime=/);assert.match(list,/正文 one\n/,'气泡预览保留原始换行')
 const task={id:'work',revision:1,ownerId:'a',title:'已完成历史',status:'completed',goal:'<script>原文</script>',constraints:'',acceptance:'包内检查',evidence:'检查通过',blockers:'',next:'',updatedAt:1,updatedBy:'a',source:'plugin-work-record'}
 const history=renderToStaticMarkup(h(ui.PlanList,{snapshot:{members:[fixture],plans:[],tasks:[task]},onSelect:()=>{},onOpen:()=>{}}))
 assert.match(history,/历史登记/);assert.doesNotMatch(history,/work-deck|上一个任务|下一个任务/);assert.doesNotMatch(history,/data-owner-active="true"/);assert.doesNotMatch(history,/<script>/)
 const active=renderToStaticMarkup(h(ui.PlanList,{snapshot:{members:[fixture],plans:[],tasks:[{...task,status:'in_progress'}]},onSelect:()=>{},onOpen:()=>{}}))
 assert.doesNotMatch(active,/新增任务|调整|批量分配/)
})
