import { createServer } from 'node:http'
import { readFile, mkdtemp, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
const previewDirectory=await mkdtemp(resolve('outputs/.plan-preview-'))
process.on('SIGINT',async()=>{await rm(previewDirectory,{recursive:true,force:true});process.exit(0)})
import { build } from 'esbuild'
const host = await build({entryPoints:['scripts/preview-host.ts'],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'})
const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Agent Teams 本地预览</title><style>body{margin:0;background:#202020}iframe{display:block;width:100%;height:100vh;border:0}.isolated-draft{box-sizing:border-box;height:110px;padding:8px 16px;background:#eee;font:12px sans-serif}.isolated-draft textarea{display:block;width:96%;height:28px}.isolated-draft output{display:block;overflow:auto;white-space:nowrap}</style><iframe id="workbench" title="Agent Teams 工作台"></iframe><script type="module" src="/host.js"></script></html>'
const server=createServer(async(req,res)=>{
 try{
  let body,type
  const route=new URL(req.url,'http://127.0.0.1').pathname
  if(route==='/'){body=html;type='text/html'}
  else if(route==='/host.js'){body=host.outputFiles[0].text;type='text/javascript'}
  else if(route==='/workbench.html'){body=await readFile(process.env.AGENT_TEAMS_PREVIEW_HTML||'dist/workbench.html');type='text/html'}
  else if(route==='/snapshot.json'){const fixtures={plan:'outputs/plan-fixture-0.1.37.json',empty:'outputs/plan-empty-fixture-0.1.37.json',many:'outputs/plan-many-fixture-0.1.37.json',layout:'outputs/layout-fixture-0.1.25.json',execution:'outputs/execution-fixture-0.1.36.json'};body=await readFile(fixtures[new URL(req.url,'http://127.0.0.1').searchParams.get('fixture')]||process.env.AGENT_TEAMS_PREVIEW_SNAPSHOT||'outputs/observed-team.json');type='application/json';const data=JSON.parse(body);delete data.requests;delete data.recovery;for(const member of data.members||[])delete member.workGap;body=JSON.stringify(data)}
  else{res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':`${type}; charset=utf-8`,'Cache-Control':'no-store'});res.end(body)
 }catch(error){res.writeHead(500);res.end(error.message)}
})
server.listen(4177,'127.0.0.1',()=>console.log('隔离本地预览 http://127.0.0.1:4177'))
