import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

test('只读计划：搜索、历史与原生计划可阅读，页面不发送任务',async t=>{
 const dir=await mkdtemp(resolve('outputs/.plan-ui-'));t.after(()=>rm(dir,{recursive:true,force:true}))
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'http://localhost/',pretendToBeVisual:true})
 const previous=new Map()
 for(const [key,value] of Object.entries({window:dom.window,document:dom.window.document,navigator:dom.window.navigator,HTMLElement:dom.window.HTMLElement,HTMLInputElement:dom.window.HTMLInputElement,HTMLTextAreaElement:dom.window.HTMLTextAreaElement,HTMLButtonElement:dom.window.HTMLButtonElement,Element:dom.window.Element,Node:dom.window.Node,NodeFilter:dom.window.NodeFilter,Event:dom.window.Event,CustomEvent:dom.window.CustomEvent,HTMLFormElement:dom.window.HTMLFormElement,DocumentFragment:dom.window.DocumentFragment,MutationObserver:dom.window.MutationObserver,getComputedStyle:dom.window.getComputedStyle.bind(dom.window),requestAnimationFrame:dom.window.requestAnimationFrame.bind(dom.window),cancelAnimationFrame:dom.window.cancelAnimationFrame.bind(dom.window),IS_REACT_ACT_ENVIRONMENT:true})){
  previous.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,writable:true,configurable:true})
 }
 const file=join(dir,'ui.mjs')
 await build({entryPoints:['ui/PlanBoard.tsx'],outfile:file,bundle:true,packages:'external',platform:'node',format:'esm',jsx:'automatic',logLevel:'silent'})
 const {PlanList:PlanBoard}=await import(pathToFileURL(file).href)
 const {createRoot}=await import('react-dom/client'),root=createRoot(document.getElementById('root'))
 t.after(async()=>{await act(()=>root.unmount());dom.window.close();for(const [key,descriptor] of previous)if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]})
 const task=(id,status,extra={})=>({id,revision:1,ownerId:'worker',title:id,status,goal:'原始目标',constraints:'用户要求',acceptance:'页面验证',evidence:'',blockers:'',next:'继续',updatedAt:1,updatedBy:'root',source:'plugin-work-record',...extra})
 let snapshot={sessionId:'root',members:[{id:'worker',name:'Peirce',role:'developer',state:'running',source:'hook'}],tasks:[task('进行任务','in_progress'),task('完成未验收','completed'),task('验收失败','completed',{acceptanceStatus:'failed',acceptanceConclusion:'布局不符合要求'})],requests:[]}
 const host={callServerTool:()=>assert.fail('只读页面不得调用任务写入工具'),sendMessage:()=>assert.fail('只读页面不得发送任务')}
 const opened=[]
 const render=()=>act(()=>root.render(h(PlanBoard,{snapshot,host,onSelect:()=>{},onOpen:id=>opened.push(id)})))
 await render()
 assert.equal(document.querySelectorAll('.plan-task-row').length,3)
 assert.equal(document.querySelector('.plan-task-group').getAttribute('aria-label'),'历史登记')
 assert.equal([...document.querySelectorAll('button')].some(node=>/新增任务|调整|批量分配/.test(node.textContent)),false)
 await act(()=>document.querySelector('.plan-task-open').click())
 assert.equal(opened[0],'work:进行任务')
 const input=document.querySelector('input[aria-label="搜索计划"]')
 await act(()=>{Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,'value').set.call(input,'完成未验收');input.dispatchEvent(new dom.window.Event('input',{bubbles:true}))})
 assert.equal(document.querySelectorAll('.plan-task-row').length,1)
 await act(()=>document.querySelector('[aria-label="清除计划搜索"]').click())
 assert.equal(document.querySelectorAll('.plan-task-row').length,3)
 snapshot={...snapshot,plans:[{agentId:'worker',confirmed:true,at:2,explanation:'只读调查',steps:[{step:'核对',status:'completed'}]}]}
 await render()
 assert.match(document.querySelector('.plan-native').textContent,/1 \/ 1 步已完成/)
 await act(()=>document.querySelector('.plan-native li button').click())
 assert.equal(opened.at(-1),'plan:worker')
})
