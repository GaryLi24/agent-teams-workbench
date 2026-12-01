import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { WorkStore, recoveryState, recoveryContext } from '../src/work.mjs'

const fields={id:'work-1',expectedRevision:0,ownerId:'child',title:'真实工作',status:'in_progress',goal:'保留 {{原文}} 与 /agent-teams 引用',constraints:'用户要求自行安装验收；来源：本会话',acceptance:'提供新包与证据',evidence:'',blockers:'',next:'完成必要检查'}
test('工作记录持久化、精确成员、CAS 与并发写入不丢失；登记不含运行副作用',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'agent-teams-work-'));t.after(()=>rm(dir,{recursive:true,force:true}))
 const store=new WorkStore(dir),first=await store.update('root',fields,'root')
 assert.equal(first.revision,1)
 assert.deepEqual(await new WorkStore(dir).read('root'),[first])
 assert.deepEqual(await store.read('other'),[])
 await assert.rejects(()=>store.update('root',{...fields,expectedRevision:1,ownerId:'other'},'child'),/只能维护/)
 await assert.rejects(()=>store.update('root',fields,'root'),/版本冲突/)
 const results=await Promise.allSettled([store.update('root',{...fields,expectedRevision:1,next:'A'},'child'),new WorkStore(dir).update('root',{...fields,expectedRevision:1,next:'B'},'child')])
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
 const [saved]=await store.read('root');assert.equal(saved.revision,2);assert.equal(saved.goal,fields.goal)
 await assert.rejects(()=>store.update('root',{...fields,expectedRevision:2,status:'completed',blockers:'仍受阻'},'root'),/完成记录必须/)
 const complete=await store.update('root',{...fields,expectedRevision:2,status:'completed',evidence:'包内版本核对通过'},'child')
 assert.equal(complete.status,'completed')
})
test('仅当前线程的压缩后 SessionStart 要求恢复；诊断不消耗，新压缩不被旧确认覆盖',()=>{
 const events=[{id:'pre',at:1,sessionId:'r',source:'hook',type:'PreCompact',data:{}},{id:'post',at:2,sessionId:'r',source:'hook',type:'PostCompact',data:{}}]
 assert.equal(recoveryState(events,'r').pending,false)
 events.push({id:'compact-1',at:3,sessionId:'r',source:'hook',type:'SessionStart',data:{source:'compact'}})
 const first=recoveryState(events,'r');assert.equal(first.pending,true)
 assert.deepEqual(recoveryState(events,'r'),first)
 events.push({id:'receipt',at:4,sessionId:'r',source:'plugin',type:'TeamRecoveryConfirmed',data:{compactionId:'compact-1'}})
 assert.equal(recoveryState(events,'r').pending,false)
 events.push({id:'compact-2',at:5,sessionId:'r',source:'hook',type:'SessionStart',data:{source:'compact'}})
 assert.equal(recoveryState(events,'r').pending,true)
 assert.equal(recoveryState(events,'other').compactionId,null)
})

test('完成与独立验收分离，结果和证据须齐全；旧调用保留结果，内容变化清除旧验收',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'agent-teams-acceptance-'));t.after(()=>rm(dir,{recursive:true,force:true}))
 const store=new WorkStore(dir)
 const completed={...fields,status:'completed',evidence:'执行检查记录'}
 const first=await store.update('root',completed,'child')
 assert.equal(first.acceptanceStatus,'pending','执行完成不是验收通过')
 const passed={...completed,expectedRevision:1,acceptanceStatus:'passed',acceptanceConclusion:'通过',acceptanceEvidence:'测试记录'}
 await assert.rejects(store.update('root',passed,'child'),/由主控/)
 await assert.rejects(store.update('root',passed,'root'),/任务结果/)
 const result={...passed,result:'本任务交付',evidenceRefs:[{kind:'verification',reference:'outputs/check-1.md',note:'本任务检查报告'}]}
 const accepted=await store.update('root',result,'root')
 assert.equal(accepted.acceptanceBy,'root');assert.equal(accepted.acceptanceRevision,2)
 assert.ok(accepted.acceptanceAt>0)
 const unchanged=await store.update('root',{...completed,expectedRevision:2,next:'交付安装包'},'child')
 assert.equal(unchanged.result,'本任务交付');assert.equal(unchanged.acceptanceStatus,'passed')
 const reopened=await store.update('root',{...fields,expectedRevision:3,goal:'用户追加新目标'},'child')
 assert.equal(reopened.acceptanceStatus,'pending');assert.equal(reopened.acceptanceBy,undefined);assert.equal(reopened.acceptanceConclusion,'')
 assert.equal(reopened.result,'','目标改变时不能把旧目标结果带入当前工作');assert.deepEqual(reopened.evidenceRefs,[])
 const messageEvidence={...fields,expectedRevision:4,result:'结果',evidenceRefs:[{kind:'message',reference:'other-task-message',note:'不属于本任务'}]}
 await assert.rejects(store.update('root',messageEvidence,'root',{messages:[{id:'other-task-message',workId:'different-work'}]}),/关联当前工作/)
})
test('恢复资料字符预算、原文与省略标记；优先本人进行中工作，不改变完整记录',()=>{
 const tasks=Array.from({length:25},(_,i)=>({...fields,id:`w${i}`,ownerId:i===0?'me':'other',revision:1,updatedAt:i,goal:'{{原文}}\n'+('长内容'.repeat(1000)),constraints:'原始约束'.repeat(1000)}))
 const original=JSON.stringify(tasks)
 const context=recoveryContext({sessionId:'r',members:Array.from({length:30},(_,i)=>({id:`m${i}`,name:`成员${i}`,parentId:'r',state:'running',stale:false})),plans:[],tasks,recovery:{compactionId:'c',pending:true}},'me')
 assert.ok(JSON.stringify(context).length<=10000)
 assert.equal(context.tasks[0].id,'w0')
 assert.ok(context.tasks[0].goal.startsWith('{{原文}}\n'))
 assert.ok(context.tasks[0].truncatedFields.includes('goal'))
 assert.ok(context.omittedMembers>0);assert.ok(context.omittedTasks>0)
 assert.equal(JSON.stringify(tasks),original)
})
