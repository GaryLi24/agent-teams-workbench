import { build } from 'esbuild'
import { mkdir, rm, writeFile } from 'node:fs/promises'
await mkdir('dist', {recursive:true})
for (const old of ['server.js','hook.js']) await rm(`dist/${old}`,{force:true})
await build({ entryPoints:['src/server.mjs','src/hook.mjs'], outdir:'dist', outExtension:{'.js':'.mjs'}, bundle:true, platform:'node', target:'node22', format:'esm', packages:'bundle', sourcemap:false, banner:{js:"import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);"} })
const ui = await build({entryPoints:['ui/main.tsx'],bundle:true,write:false,outdir:'dist/ui',platform:'browser',target:'es2022',format:'iife',minify:true,define:{'process.env.NODE_ENV':'"production"'},loader:{'.module.css':'local-css'},legalComments:'eof'})
const js = ui.outputFiles.find(f => f.path.endsWith('.js')).text.replace(/<\/script/gi,'<\\/script')
const css = ui.outputFiles.find(f => f.path.endsWith('.css')).text
await writeFile('dist/workbench.html', `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Agent Teams</title><style>${css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`)
console.log('已生成 MCP 服务、观察 Hook 和独立工作台 HTML。')
