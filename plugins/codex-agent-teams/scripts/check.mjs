import { readdir, readFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
for (const folder of ['src','scripts','tests']) for (const file of await readdir(folder)) if (file.endsWith('.mjs')) {
  const result = spawnSync(process.execPath,['--check',`${folder}/${file}`],{encoding:'utf8'})
  if (result.status !== 0) throw new Error(result.stderr)
}
for (const file of ['.codex-plugin/plugin.json','.mcp.json','hooks/hooks.json']) JSON.parse(await readFile(file,'utf8'))
console.log('JavaScript 语法与插件 JSON 检查通过。')
