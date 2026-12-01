import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
// build.mjs 只是构建脚本，client-actions.mjs 已打进 client.js；二者不是安装期运行文件。
const NON_RUNTIME = new Set(['build.mjs', 'client-actions.mjs'])
const HOST_ENTRIES = ['index.mjs', 'activation.mjs', 'authorization.mjs', 'bridge.mjs', 'brief.mjs', 'context.mjs', 'dispatch-templates.mjs', 'goals.mjs', 'members.mjs', 'scope-conflict.mjs', 'view.mjs', 'wait.mjs']
const runtimeMjs = readdirSync(root).filter(name => name.endsWith('.mjs') && !NON_RUNTIME.has(name)).sort()

const run = (command, args, options) => {
  const result = spawnSync(command, args, { encoding: 'utf8', ...options })
  assert.equal(result.status, 0, `${command} ${args.join(' ')} 失败：${result.stderr || result.stdout}`)
  return result.stdout
}

/** 递归收集相对 ./xxx.mjs import，确保间接依赖也进包。 */
function relativeImports(file, seen = new Set()) {
  if (seen.has(file)) return seen
  seen.add(file)
  const source = readFileSync(path.join(root, file), 'utf8')
  for (const match of source.matchAll(/(?:from\s+|import\(\s*)['"]\.\/([^'"]+\.mjs)['"]/g)) {
    const target = match[1]
    relativeImports(target, seen)
  }
  return seen
}

test('打包清单包含所有运行期根模块与它们的相对 import，且解包后真实 import 成功', () => {
  const temp = mkdtempSync(path.join(tmpdir(), 'gary-team-pack-'))
  try {
    const packed = run('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', temp], { cwd: root })
    const info = JSON.parse(packed.trim())[0]
    const tarPath = path.join(temp, info.filename)
    const listed = new Set(info.files.map(file => file.path))
    const missing = runtimeMjs.filter(name => !listed.has(name))
    assert.deepEqual(missing, [], `files[] 漏打运行期根模块：${missing.join(', ')}`)
    assert.ok(listed.has('scope-conflict.mjs'), '0.1.151/0.1.152 漏打的 scope-conflict.mjs 必须在包内')

    const needed = new Set()
    for (const entry of HOST_ENTRIES) for (const file of relativeImports(entry)) needed.add(file)
    const absent = [...needed].filter(name => !listed.has(name)).sort()
    assert.deepEqual(absent, [], `静态/动态 import 的文件未进包：${absent.join(', ')}`)

    const extracted = path.join(temp, 'unpacked')
    mkdirSync(extracted)
    run('tar', ['-xzf', tarPath, '-C', extracted])
    const packageDir = path.join(extracted, 'package')
    const extractedPkg = JSON.parse(readFileSync(path.join(packageDir, 'package.json'), 'utf8'))
    assert.equal(extractedPkg.version, pkg.version)
    // 安装态依赖来自官方应用；链接仓库根依赖（工作区 hoist 位置）以验证模块解析。
    const hoisted = path.join(root, '..', '..', 'node_modules')
    symlinkSync(hoisted, path.join(packageDir, 'node_modules'), 'dir')
    // 用当前（桌面）Node 实际加载包内入口，模块缺失会在这里直接失败。
    run(process.execPath, ['--input-type=module', '-e', "await import('./context.mjs'); await import('./index.mjs')"], { cwd: packageDir })
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
})
