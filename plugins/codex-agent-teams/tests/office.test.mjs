import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

test('办公室保留身份工位，增量入场和通信不重播历史，未知状态不休闲', async t => {
 const dir=await mkdtemp(resolve('outputs/.office-'));t.after(()=>rm(dir,{recursive:true,force:true}))
 await build({entryPoints:['ui/office/state.ts','ui/office/office-layout.ts','ui/office/office-motion.ts','ui/office/message-motion.ts'],outdir:dir,bundle:true,platform:'node',format:'esm',logLevel:'silent'})
 const load=name=>import(pathToFileURL(join(dir,`${name}.js`)).href)
 const {officeState}=await load('state'),{officeSeats}=await load('office-layout'),{planOfficeArrivals,canOfficeLeisure}=await load('office-motion'),{planMessageMotion}=await load('message-motion')
 const lead={id:'r',name:'主控',role:'lead',state:'running'},worker={id:'a',name:'同名',role:'default',state:'completed'},other={...worker,id:'b',state:'running'}
 assert.equal(officeState({...worker,stale:true}),'unknown');assert.equal(officeState({...worker,state:'future'}),'unknown');assert.equal(officeState({...worker,state:'waitingApproval'}),'awaiting')
 assert.equal(canOfficeLeisure('unknown',true,false),false);assert.equal(canOfficeLeisure('completed',false,false),false)
 const first=officeSeats([lead,worker],new Map()),next=officeSeats([other,worker,lead],first)
 assert.deepEqual(next.get('a'),first.get('a'));assert.notEqual(next.get('a').slot,next.get('b').slot,'同名成员按 ID 独立占座')
 const actor=m=>({...m,seat:next.get(m.id)}),baseline=planOfficeArrivals(undefined,[actor(lead),actor(worker)],1000,false)
 assert.equal(baseline.entries.size,0)
 const arriving=planOfficeArrivals(baseline,[actor(lead),actor(worker),actor(other)],2000,false)
 assert.equal(arriving.entries.has('b'),true);assert.equal(planOfficeArrivals(arriving,[actor(other)],2100,true).entries.size,0)
 assert.equal(planOfficeArrivals(baseline,[actor(lead),actor(worker),{...actor(other),stationary:true}],2000,false).entries.size,0)
 const history=planMessageMotion(undefined,[{id:'old'}],1000,false)
 assert.equal(history.flights.size,0)
 const incremental=planMessageMotion(history,[{id:'old'},{id:'new'}],2000,false)
 assert.deepEqual([...incremental.flights.keys()],['new'])
 assert.equal(planMessageMotion(incremental,[{id:'old'},{id:'new'}],2100,true).flights.size,0,'减少动态或隐藏后不播放信封')
 assert.equal(planMessageMotion(incremental,[{id:'old'},{id:'new'}],5000,false).flights.size,0,'到期不重播')
})
