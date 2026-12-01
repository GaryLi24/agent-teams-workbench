import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { RequestStore, requestDraft, planRequestContext } from '../src/requests.mjs'

const snapshot={sessionId:'root',members:[{id:'root'},{id:'a'},{id:'b'}],tasks:[{id:'work',revision:3,title:'真实任务',ownerId:'a'}]}
const transfer={id:'transfer-id',kind:'transfer',taskId:'work',expectedRevision:3,ownerId:'b',instructions:'先交接未提交修改'}
test('计划请求草稿持久化且幂等，不改负责人；错版本和错目标不写入',async t=>{
 const directory=await mkdtemp(resolve('outputs/.requests-'));t.after(()=>rm(directory,{recursive:true,force:true}))
 const store=new RequestStore(directory)
 assert.deepEqual(await store.read('root'),[])
 const request=await store.prepare('root',transfer,snapshot)
 assert.equal(request.state,'prepared');assert.equal(snapshot.tasks[0].ownerId,'a')
 assert.deepEqual(await store.prepare('root',transfer,snapshot),request)
 assert.equal((await new RequestStore(directory).read('root')).length,1)
 assert.deepEqual(await store.read('other'),[])
 await assert.rejects(store.prepare('root',{...transfer,instructions:'变更内容'},snapshot),/内容不允许改变/)
 await assert.rejects(store.prepare('root',{...transfer,id:'wrong-version',expectedRevision:2},snapshot),/版本/)
 await assert.rejects(store.prepare('root',{...transfer,id:'wrong-owner',ownerId:'missing'},snapshot),/负责人/)
 await assert.rejects(store.prepare('root',{...transfer,id:'same-owner',ownerId:'a'},snapshot),/不同/)
 assert.equal((await store.read('root')).length,1)
 const text=requestDraft(request);assert.match(text,/请求 ID：transfer-id/);assert.match(text,/先交接未提交修改/);assert.match(text,/不代表已派发或已承接/)
})
test('主控回执必须对应新的真实任务版本，最终回执不可覆盖且不证明执行',async t=>{
 const directory=await mkdtemp(resolve('outputs/.receipts-'));t.after(()=>rm(directory,{recursive:true,force:true}))
 const store=new RequestStore(directory),request=await store.prepare('root',transfer,snapshot)
 await assert.rejects(store.acknowledge('other',{requestId:request.id,state:'started',note:'接手'},snapshot),/不存在/)
 const started=await store.acknowledge('root',{requestId:request.id,state:'started',note:'核对原生交接'},snapshot)
 assert.equal(started.acknowledgedBy,'root');assert.equal(started.state,'started')
 const applied={requestId:request.id,state:'applied',note:'已更新负责人；承接仍待确认',taskId:'work',taskRevision:4}
 await assert.rejects(store.acknowledge('root',applied,snapshot),/最新版本/)
 const changed={...snapshot,tasks:[{...snapshot.tasks[0],revision:4,updatedAt:request.createdAt+1}]}
 await assert.rejects(store.acknowledge('root',applied,changed),/负责人/)
 changed.tasks[0].ownerId='b'
 const receipt=await store.acknowledge('root',applied,changed)
 assert.equal(receipt.state,'applied');assert.equal(receipt.taskRevision,4)
 assert.deepEqual(await store.acknowledge('root',applied,changed),receipt)
 await assert.rejects(store.acknowledge('root',{requestId:request.id,state:'rejected',note:'覆盖'},snapshot),/不能覆盖/)
})
test('新增和验证回执不能借旧工作或未验收结果伪造落实',async t=>{
 const directory=await mkdtemp(resolve('outputs/.verification-requests-'));t.after(()=>rm(directory,{recursive:true,force:true}))
 const store=new RequestStore(directory)
 const create=await store.prepare('root',{id:'create-id',kind:'create',title:'新工作',ownerId:'b',instructions:'实现需求',acceptance:'真实页面验证'},snapshot)
 const before={...snapshot,tasks:[{id:'new',revision:1,title:'新工作',ownerId:'b',updatedAt:create.createdAt-1}]}
 const applied={requestId:create.id,state:'applied',taskId:'new',taskRevision:1,note:'登记新工作'}
 await assert.rejects(store.acknowledge('root',applied,before),/之前/)
 before.tasks[0].updatedAt=create.createdAt+1
 await store.acknowledge('root',applied,before)
 const verify=await store.prepare('root',{id:'verify-id',kind:'verify',taskId:'work',expectedRevision:3,instructions:''},snapshot)
 const current={...snapshot,tasks:[{...snapshot.tasks[0],revision:4,updatedAt:verify.createdAt+1,status:'completed',acceptanceStatus:'pending'}]}
 const verified={requestId:verify.id,state:'applied',taskId:'work',taskRevision:4,note:'核对结果'}
 await assert.rejects(store.acknowledge('root',verified,current),/独立验收/)
 current.tasks[0].acceptanceStatus='failed';current.tasks[0].acceptanceRevision=4
 assert.equal((await store.acknowledge('root',verified,current)).state,'applied','验收未通过也是验证请求的真实结果，不冒充通过')
})

test('请求精简资料保留原要求、目标任务和完整编排，省略其他请求及执行正文且不改状态', () => {
 const request={id:'wanted',state:'prepared',input:{kind:'amend',taskId:'work',instructions:'原文\n不修改受保护文件'}}
 const target={...snapshot.tasks[0],goal:'原目标',constraints:'用户边界',acceptance:'验收条件',result:'目标任务历史结果'}
 const other={id:'other',revision:2,requirementsRevision:1,ownerId:'b',title:'另一任务',status:'in_progress',goal:'不需要传入的业务正文',result:'很长的审查报告'.repeat(1000),blockers:'依赖待确认',coordination:{dependencies:[{taskId:'work',requirementsRevision:1,condition:'accepted'}],resources:[{kind:'path',name:'/project/shared',access:'write'}]},orchestration:{ready:false},executionClaim:{ownerId:'b',requirementsRevision:1,resources:[{kind:'path',name:'/project/shared',access:'write'}],token:'不用于此次派发的令牌',note:'成员承接说明'}}
 const full={...snapshot,observedAt:123,requests:[request,{id:'unrelated',input:{kind:'create'}}],tasks:[target,other],members:snapshot.members.map(member=>({...member,state:'completed',stale:false,path:'/root/'+member.id,result:'已结束报告'})),messages:[{text:'通信正文'.repeat(1000)}],history:[{detail:'工具历史'}],plans:[{steps:[]}],activities:[{text:'长执行输出'}],warnings:['状态是历史观测']}
 const before=JSON.stringify(full),context=planRequestContext(full,'wanted')
 assert.deepEqual(context.requests,[request])
 assert.deepEqual(context.tasks[0],target,'修改要求时不能裁掉原目标和用户限制')
 assert.deepEqual(context.tasks[1].coordination,other.coordination)
 assert.deepEqual(context.tasks[1].executionClaim.resources,other.executionClaim.resources)
 assert.equal(context.tasks[1].executionClaim.token,undefined)
 assert.equal(context.tasks[1].result,undefined)
 assert.equal(context.members[0].result,undefined)
 for(const field of ['messages','history','plans','activities'])assert.equal(context[field],undefined)
 assert.deepEqual(context.omitted,{messages:1,plans:1,history:1})
 assert.deepEqual(context.warnings,full.warnings)
 assert.equal(JSON.stringify(full),before)
 assert.throws(()=>planRequestContext(full,'missing'),/不存在/)
})
