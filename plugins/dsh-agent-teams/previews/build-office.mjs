import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const output = resolve(root, 'dist/demo/dsh')
await mkdir(output, { recursive: true })
await build({ entryPoints: [fileURLToPath(new URL('office.tsx', import.meta.url))], bundle: true, outfile: resolve(output, 'office.js'),
  jsx: 'automatic', format: 'esm', platform: 'browser', target: 'chrome130', minify: true, define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.module.css': 'local-css', '.woff': 'file', '.woff2': 'file', '.ttf': 'file' },
  alias: { '@deepseek-ai/dsh-client-ui-primitives': fileURLToPath(new URL('office-primitives.tsx', import.meta.url)) },
})
await writeFile(resolve(output, 'index.html'), '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Agent Teams 完整工作台 · 独立设计预览</title><link rel="stylesheet" href="./office.css"></head><body><div id="root"></div><script type="module" src="./office.js"></script></body></html>')
console.log(output)
