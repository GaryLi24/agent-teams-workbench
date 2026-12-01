import { mkdir, writeFile } from 'node:fs/promises'
import { TranscriptReader } from '../src/transcripts.mjs'
import { project } from '../src/project.mjs'
const [sessionId,path] = process.argv.slice(2)
if (!sessionId || !path) throw new Error('用法：node scripts/capture-observation.mjs <真实 sessionId> <Hook 定位的转录路径>')
const reader = new TranscriptReader()
const logs = await reader.collect([{sessionId,data:{transcriptPath:path}}])
const snapshot = {...project(logs.events,sessionId),warnings:logs.warnings,sessions:[{id:sessionId,cwd:'只读转录预览',lastAt:Date.now()}]}
await mkdir('outputs',{recursive:true,mode:0o700})
await writeFile('outputs/observed-team.json',JSON.stringify(snapshot,null,2),{mode:0o600})
console.log(JSON.stringify({members:snapshot.members.map(m=>({name:m.name,path:m.path,state:m.state,stale:m.stale})),warnings:logs.warnings},null,2))
