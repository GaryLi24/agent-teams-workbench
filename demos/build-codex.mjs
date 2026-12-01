import { fileURLToPath } from 'node:url'
import { build } from '../plugins/codex-agent-teams/node_modules/esbuild/lib/main.js'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
const plugin = new URL('../plugins/codex-agent-teams/', import.meta.url)
await mkdir(new URL('../dist/demo/codex/',import.meta.url),{recursive:true})
const result = await build({absWorkingDir:fileURLToPath(plugin),entryPoints:['ui/main.tsx'],bundle:true,write:false,outdir:'dist/showcase',format:'iife',platform:'browser',target:'es2022',minify:true,define:{'process.env.NODE_ENV':'"production"'},loader:{'.module.css':'local-css'},plugins:[{name:'preview-providers',setup(b){b.onLoad({filter:/ui\/main\.tsx$/},async args=>{let contents=await readFile(args.path,'utf8');contents="import { OfficeDaylightPreview } from './office/OfficeTime'\nimport { OfficeCatPreview } from './office/OfficeCat'\n"+contents;contents=contents.replace('render(<Workbench/> )',"render(<OfficeCatPreview.Provider value={true}><OfficeDaylightPreview.Provider value={Number(new URLSearchParams(location.search).get('hour') || 12)}><Workbench/></OfficeDaylightPreview.Provider></OfficeCatPreview.Provider>)");return {contents,loader:'tsx'}})}}]})
const css=result.outputFiles.find(x=>x.path.endsWith('.css')).text
const js=result.outputFiles.find(x=>x.path.endsWith('.js')).text.replace(/<\/script/gi,'<\\/script')
await writeFile(new URL('../dist/demo/codex/workbench.html',import.meta.url),`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Codex Agent Teams 1.0.0 · 本地演示</title><style>${css}</style><body><div id="root"></div><script>${js}</script></body></html>`)
let host=await readFile(new URL('scripts/preview-host.ts',plugin),'utf8')
const start=host.indexOf('const snapshot = async () =>'), end=host.indexOf('\nbridge.oncalltool',start)
host=host.slice(0,start)+"const snapshot = async () => ({content:[],structuredContent:await fetch('/snapshot.json'+location.search).then(r=>r.json())})"+host.slice(end)
host=host.replace("frame.src='/workbench.html'","frame.src='/codex/workbench.html'+location.search")
const bundled=await build({stdin:{contents:host,resolveDir:fileURLToPath(new URL('scripts/',plugin)),loader:'ts'},bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'})
await writeFile(new URL('../dist/demo/codex/host.js',import.meta.url),bundled.outputFiles[0].text)
console.log('Codex 当前源码演示已生成')
