import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
const result = await build({
  entryPoints: [fileURLToPath(new URL('./client-entry.tsx', import.meta.url))],
  outfile: fileURLToPath(new URL('./client.js', import.meta.url)),
  bundle: true, format: 'cjs', platform: 'browser', target: 'chrome130', jsx: 'automatic',
  // 3D 渲染器随包分发；生产压缩同时移除开发渲染器，避免放大安装包与运行开销。
  minify: true, legalComments: 'eof',
  external: ['react', 'react-dom', 'react/jsx-runtime', '@deepseek-ai/*'],
  loader: { '.module.css': 'local-css' },
  write: false,
})
// CSS 随本插件 effect 注入和释放；无需假设桌面客户端提供静态 CSS 加载入口。
const css = result.outputFiles.find(file => file.path.endsWith('.css')).text
// Three 内嵌着色器保留多行文本；去除无语义的行尾空白，保持生成物可检查。
const js = result.outputFiles.find(file => file.path.endsWith('.js')).text.replace(/[\t ]+$/gm, '')
const { writeFile } = await import('node:fs/promises')
await writeFile(new URL('./client.css', import.meta.url), css)
await writeFile(new URL('./client.js', import.meta.url),
  "window.__ModuleLoader__.load({ id: '@gary/dsh-agent-teams', factory: (require) => { const module = { exports: {} }; const exports = module.exports;\n"
  + js.replaceAll('__GARY_TEAM_CSS__', JSON.stringify(css).slice(1, -1))
  + '\nreturn module.exports; } });\n')
