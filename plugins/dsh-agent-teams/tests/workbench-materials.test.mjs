import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { JSDOM } from 'jsdom'
const output = await build({ entryPoints: [fileURLToPath(new URL('../ui/workbench-materials.ts', import.meta.url))], bundle: true, write: false, platform: 'node', format: 'esm' })
const { observeWorkbenchMaterials } = await import(`data:text/javascript;base64,${Buffer.from(output.outputFiles[0].text).toString('base64')}`)
const settle = () => new Promise(resolve => setImmediate(resolve))

test('原生模型菜单按 aria-controls 换肤，解除归属／卸载时恢复，无关菜单不受影响', async () => {
  const dom = new JSDOM('<body><section><button aria-controls="model"></button></section><div id="model" data-menu-material></div><div id="other" data-menu-material></div></body>')
  const document = dom.window.document
  const stop = observeWorkbenchMaterials(document.querySelector('section'), 'office')
  assert.equal(document.getElementById('model').className, 'office')
  assert.equal(document.getElementById('other').className, '')
  document.querySelector('button').removeAttribute('aria-controls')
  await settle()
  assert.equal(document.getElementById('model').className, '')
  document.querySelector('button').setAttribute('aria-controls', 'model')
  await settle()
  assert.equal(document.getElementById('model').className, 'office')
  stop()
  assert.equal(document.getElementById('model').className, '')
  dom.window.close()
})

test('原生权限与嵌套菜单按实际 CSS anchor 归属，保留已有主题类', async () => {
  const dom = new JSDOM('<body><section><span style="anchor-name: --permission"></span></section></body>')
  const document = dom.window.document
  const stop = observeWorkbenchMaterials(document.querySelector('section'), 'office')
  const menu = document.createElement('div')
  menu.setAttribute('data-menu-material', ''); menu.style.setProperty('position-anchor', '--permission')
  menu.innerHTML = '<span style="anchor-name: --nested"></span>'
  const nested = document.createElement('div')
  nested.className = 'office'; nested.setAttribute('data-menu-material', ''); nested.style.setProperty('position-anchor', '--nested')
  document.body.append(menu, nested)
  await settle()
  assert.equal(menu.className, 'office')
  assert.equal(nested.className, 'office')
  stop()
  assert.equal(menu.className, '')
  assert.equal(nested.className, 'office')
  dom.window.close()
})
