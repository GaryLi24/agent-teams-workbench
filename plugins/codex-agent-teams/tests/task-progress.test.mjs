import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Provider } from '@radix-ui/react-tooltip'
import { JSDOM } from 'jsdom'

test('任务进度缺口在看板、列表、团队卡片和详情中一致，旧结束记录不能结清新任务',async t=>{
 const dir=await mkdtemp(resolve('outputs/.task-progress-'));t.after(()=>rm(dir,{recursive:true,force:true}))
 const file=join(dir,'ui.mjs')
 await build({stdin:{contents:'export * from "./ui/planModel.ts";export * from "./ui/PlanCanvas.tsx";export * from "./ui/PlanBoard.tsx";export * from "./ui/WorkPlans.tsx";',resolveDir:process.cwd(),loader:'ts'},outfile:file,bundle:true,packages:'external',platform:'node',format:'esm',jsx:'automatic',logLevel:'silent'})
 const ui=await import(pathToFileURL(file).href)
 const member={id:'a',parentId:'root',name:'Singer',role:'reviewer',path:'/root/a',state:'completed',lastAt:20,stale:false,tool:'',result:'最近输出，不可自动认定属于每个任务',source:'hook'}
 const task={id:'audit',revision:1,ownerId:'a',title:'标签页系统审查',status:'pending',goal:'检查标签页',constraints:'只读',acceptance:'核对实际路径',evidence:'真实派发',blockers:'',next:'执行审查',updatedAt:10,updatedBy:'root',source:'plugin-work-record'}
 const snapshot={sessionId:'root',members:[member],tasks:[task],requests:[]},before=JSON.stringify(snapshot)
 assert.equal(ui.workStage(task,member),'unconfirmed')
 assert.equal(ui.workStage({...task,status:'in_progress'},member),'unconfirmed')
 assert.equal(ui.workStage(task,{...member,state:'errored'}),'unconfirmed')
 assert.equal(ui.workStage(task,{...member,lastAt:5}),'pending','旧结束事件不影响随后新建或更新的任务')
 assert.equal(ui.workStage(task,{...member,id:'other'}),'pending','不能把另一个成员的结束用于当前任务')
 assert.equal(ui.workStage(task,{...member,stale:true}),'pending','过期状态不作为本轮执行证据')
 assert.equal(ui.workStage(task,undefined),'pending')
 assert.equal(ui.workStage(task,{...member,state:'running'}),'pending','负责人运行不能证明这项任务已承接')
 assert.equal(ui.workStage({...task,status:'blocked',blockers:'仍有缺口'},member),'blocked')
 assert.equal(ui.workStage({...task,acceptanceStatus:'failed'},member),'failed')
 assert.equal(ui.workStage({...task,status:'completed'},member),'review','提交完成仍须独立验收')
 assert.equal(ui.workStage({...task,status:'completed',acceptanceStatus:'passed'},member),'done')
 const props={snapshot,onOpen:()=>{},onSelect:()=>{}},item=ui.workItems(snapshot)[0]
 const read=element=>{const dom=new JSDOM(renderToStaticMarkup(h(Provider,null,element)));t.after(()=>dom.window.close());return dom.window.document}
 const board=read(h(ui.PlanColumns,props)),list=read(h(ui.PlanList,props)),deck=read(h(ui.WorkDeck,{items:[item],member,onOpen:()=>{}})),detail=read(h(ui.WorkDetails,{item,snapshot,onClose:()=>{}}))
 assert.equal(board.querySelector('.assignment-stage').textContent,'进度待核对')
 assert.match(board.querySelector('.assignment-signal').textContent,/负责人本轮已结束，任务进度尚未更新/)
 assert.equal(board.querySelector('input[type=checkbox]'),null)
 assert.equal(list.querySelector('.plan-task-group').getAttribute('aria-label'),'历史登记')
 assert.match(deck.querySelector('.work-card-heading .work-status').textContent,/进度待核对/)
 assert.equal(detail.querySelector('.work-status').textContent,'进度待核对')
 assert.match(detail.querySelector('.work-state-warning').textContent,/任务进度尚未更新/)
 assert.match(detail.querySelector('.work-record').textContent,/登记状态待开始/,'保留真实记录，不能改写 pending 为完成')
 assert.equal(JSON.stringify(snapshot),before)
 const updated={...snapshot,tasks:[{...task,status:'completed',result:'审查结果',acceptanceStatus:'pending'}]}
 const refreshed=read(h(ui.PlanColumns,{...props,snapshot:updated}))
 assert.equal(refreshed.querySelector('.assignment-stage').textContent,'待验收','真实任务结果登记后立即消除进度缺口')
})
