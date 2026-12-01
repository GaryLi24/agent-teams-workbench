import { cp, mkdir, readFile, readdir, rm, writeFile, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
const {version} = JSON.parse(await readFile('package.json','utf8'))
// 保留构建所用依赖的原始许可；发布目录无需 node_modules。
await mkdir('assets/licenses',{recursive:true})
const packages = []
for (const entry of await readdir('node_modules',{withFileTypes:true})) {
  if (!entry.isDirectory() || entry.name.startsWith('.')) continue
  if (entry.name.startsWith('@')) for (const child of await readdir(join('node_modules',entry.name))) packages.push(`${entry.name}/${child}`)
  else packages.push(entry.name)
}
for (const name of packages) {
  for (const file of await readdir(join('node_modules',name))) if (/^(license|licence|notice)(\.|$)/iu.test(file) && (await stat(join('node_modules',name,file))).isFile()) {
    await cp(join('node_modules',name,file),join('assets/licenses',`${name.replaceAll('/','__')}-${file}`))
  }
}
const base = resolve('release/codex-agent-teams'), plugin = join(base,'plugins/codex-agent-teams')
await rm(base,{recursive:true,force:true}); await mkdir(plugin,{recursive:true})
for (const file of ['.codex-plugin','.mcp.json','hooks','skills','assets','README.md','INSTALL.md','LICENSE','THIRD_PARTY_NOTICES.md','VALIDATION.md','docs']) await cp(file,join(plugin,file),{recursive:true,filter:source=>!(/\.(?:png|jpe?g)$/i.test(source)&&/(^|[/\\])docs[/\\]/.test(source))})
await mkdir(join(plugin,'dist'),{recursive:true})
for (const file of ['server.mjs','hook.mjs','workbench.html']) await cp(join('dist',file),join(plugin,'dist',file))
await mkdir(join(base,'.agents/plugins'),{recursive:true})
await writeFile(join(base,'.agents/plugins/marketplace.json'),JSON.stringify({name:'codex-agent-teams-local',interface:{displayName:'Codex Agent Teams'},plugins:[{name:'codex-agent-teams',source:{source:'local',path:'./plugins/codex-agent-teams'},policy:{installation:'AVAILABLE',authentication:'ON_INSTALL'},category:'Productivity'}]},null,2)+'\n')
await writeFile(join(base,'INSTALL.md'),(await readFile('INSTALL.md','utf8')).replaceAll('](docs/','](plugins/codex-agent-teams/docs/'))
for (const file of ['dist/server.mjs','dist/hook.mjs','dist/workbench.html','hooks/hooks.json','skills/agent-teams/SKILL.md','skills/agent-teams/references/workflow.md','skills/agent-teams/references/orchestration.md','skills/agent-teams/agents/openai.yaml','skills/agent-teams/assets/logo.svg','.codex-plugin/plugin.json','.mcp.json','assets/logo.svg']) if (!(await stat(join(plugin,file))).size) throw new Error(`缺少资源：${file}`)
const manifest=JSON.parse(await readFile(join(plugin,'.codex-plugin/plugin.json'),'utf8'))
if(manifest.version!==version) throw new Error('插件版本不一致')
const avatars=JSON.parse(await readFile(join(plugin,'assets/native-agents/source.json'),'utf8'))
if(avatars.palette.length!==28)throw new Error('原生头像集合不完整')
const workbench=await readFile(join(plugin,'dist/workbench.html'),'utf8')
for(const item of avatars.palette)for(const theme of ['light','dark']){
  const resource=item[theme],svg=await readFile(join(plugin,'assets/native-agents',resource.file))
  if(createHash('sha256').update(svg).digest('hex')!==resource.sha256)throw new Error(`原生头像哈希不一致：${resource.file}`)
  if(!workbench.includes(svg.toString('base64')))throw new Error(`工作台缺少内联头像：${resource.file}`)
}
if(workbench.includes('main-composer')||workbench.includes('与主 Agent 协作'))throw new Error('发布资源残留自建输入栏')
const archive=resolve(`dist/codex-agent-teams-${version}.zip`)
await rm(archive,{force:true})
const zip=spawnSync('/usr/bin/zip',['-qr',archive,'codex-agent-teams'],{cwd:resolve('release'),encoding:'utf8'})
if(zip.status!==0) throw new Error(zip.stderr)
console.log(`安装目录：${base}\n安装包：${archive}`)
