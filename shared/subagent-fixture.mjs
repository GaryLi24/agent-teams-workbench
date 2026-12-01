import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

// 仅向测试暴露官方源码中的真实投影与目录读取器；Node 不直接执行 node_modules 内的 TS。
const require = createRequire(import.meta.url)
const source = [
  ['subagentCatalogProjectionDefinition', 'catalog'],
  ['subagentIdentityProjectionDefinition', 'projection'],
  ['listDescendants', 'list-children'],
].map(([name, file]) => `export { ${name} } from ${JSON.stringify(require.resolve(`@deepseek-ai/dsh-subagent/src/${file}.ts`))}`).join('\n')
const outfile = resolve(import.meta.dirname, '../node_modules/.cache/gary-subagent-fixture.mjs')
await build({ stdin: { contents: source, resolveDir: import.meta.dirname }, outfile,
  bundle: true, platform: 'node', format: 'esm', packages: 'external' })
export const { subagentCatalogProjectionDefinition, subagentIdentityProjectionDefinition, listDescendants } = await import(pathToFileURL(outfile).href)
