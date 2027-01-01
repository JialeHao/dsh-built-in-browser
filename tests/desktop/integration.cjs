// Opt-in Electron integration. All pages come from memory. Native click events
// are scoped to this test's WebContents and never sent to the operating system.
const { app, BrowserWindow, session } = require('electron')
const assert = require('node:assert/strict')
const { readFileSync, mkdtempSync, rmSync } = require('node:fs')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const { setTimeout: delay } = require('node:timers/promises')
const { buildSync } = require('esbuild')

const profile = mkdtempSync(join(tmpdir(), 'dsh-component-'))
app.setPath('userData', profile)
app.on('quit', () => rmSync(profile, { recursive: true, force: true, maxRetries: 3 }))
app.on('window-all-closed', () => {})
const shell = 'https://shell.invalid/'
const url = 'https://page.example/'
const page = readFileSync(join(__dirname, 'page.html'), 'utf8')
const client = readFileSync(join(__dirname, '../../dist/client.js'), 'utf8')
const driver = buildSync({
  entryPoints: [join(__dirname, 'fixture.js')],
  bundle: true,
  format: 'iife',
  globalName: 'Driver',
  loader: { '.css': 'local-css' },
  write: false,
  outdir: 'out',
}).outputFiles.find(file => file.path.endsWith('.js')).text

function isolate(partition, address, html) {
  const isolated = session.fromPartition(partition)
  isolated.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  isolated.protocol.handle('https', request =>
    request.url === address
      ? new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
      : new Response(null, { status: 404 }),
  )
}

async function exercise(manual) {
  const partition = 'dsh-sidebar-browser-' + crypto.randomUUID()
  const renderer = 'renderer-' + crypto.randomUUID()
  isolate(partition, url, page)
  isolate(
    renderer,
    shell,
    `<!doctype html><html lang="zh-CN">
    <style>webview{display:flex;width:720px;height:420px}</style>
    <button id="conversation">回到会话</button>
    <main data-sidebar-right-panel data-sidebar-right-open><div id="viewport" data-sidebar-right-tab="one"></div></main></html>`,
  )
  const win = new BrowserWindow({
    width: 850,
    height: 700,
    webPreferences: {
      partition: renderer,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
    },
  })
  const host = win.webContents
  host.setWindowOpenHandler(() => ({ action: 'deny' }))
  const evaluate = script => host.executeJavaScript(script)
  async function waitFor(script) {
    const end = Date.now() + 7000
    do {
      const value = await evaluate(script)
      if (value) return value
      await delay(50)
    } while (Date.now() < end)
    throw new Error('Timed out waiting for ' + script)
  }
  async function click(selector) {
    const target = await waitFor(`(() => {
      const element = document.querySelector(${JSON.stringify(selector)})
      if (!element) return null
      const rect = element.getBoundingClientRect()
      return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) }
    })()`)
    for (const type of ['mouseDown', 'mouseUp']) host.sendInputEvent({ type, ...target, button: 'left', clickCount: 1 })
  }
  async function request(action, choice = manual ? 'approve' : 'auto') {
    await evaluate('fixture.request(' + JSON.stringify(action) + ')')
    if (choice === 'approve') await click('dialog[open] button:nth-of-type(2)')
    if (choice === 'deny') await click('dialog[open] button')
    if (choice === 'switch' || choice === 'cancel') {
      await waitFor('!!document.querySelector("dialog[open]")')
      await evaluate(choice === 'switch' ? 'fixture.switchSession()' : 'fixture.cancel()')
    }
    return waitFor('fixture.reply')
  }
  try {
    await win.loadURL(shell)
    win.focus()
    await evaluate('window.__ModuleLoader__ = {load({factory}){window.client=factory()}}; void 0')
    await evaluate(client)
    await evaluate(
      driver + '\nDriver.start(' + [manual, JSON.stringify(partition), JSON.stringify(url)].join(',') + ')',
    )
    await waitFor('document.hasFocus()')
    assert.match((await request({ kind: 'open', url })).text, /已请求打开/)
    await waitFor('fixture.guest?.getURL() === ' + JSON.stringify(url) + ' && !fixture.guest.isLoading()')
    const initial = (await request()).text
    const input = initial.match(/\[(e\d+)\] input 测试词/)[1]
    const query = initial.match(/\[(e\d+)\] button 查询/)[1]
    assert.match((await request({ kind: 'type', ref: input, text: 'DeepSeek' })).text, /已执行/)
    assert.match((await request({ kind: 'click', ref: query })).text, /已执行/)
    const result = (await request()).text
    assert.match(result, /结果 DeepSeek，查询 1 次，按下 1 次/)
    assert.equal((await request({ kind: 'click', ref: query }, 'auto')).failed, true)
    const sensitive = result.match(/\[(e\d+)\] button 提交测试/)[1]
    assert.equal((await request({ kind: 'click', ref: sensitive }, 'deny')).text, null)
    await evaluate('fixture.guest.focus()')
    await waitFor('document.activeElement === fixture.guest')
    await click('#conversation')
    await waitFor('document.hasFocus() && document.activeElement !== fixture.guest')
    assert.match((await request(undefined, 'approve')).text, /结果 DeepSeek，查询 1 次/)
    await evaluate("fixture.request({kind:'screenshot'})")
    await click('dialog[open] button:nth-of-type(2)')
    await waitFor('document.querySelector("dialog[open] img")?.naturalWidth > 0')
    await click('dialog[open] button')
    assert.match((await waitFor('fixture.reply')).text, /^已在本地预览截图，图片未发送给模型$/)
    for (const choice of ['cancel', 'switch']) assert.equal((await request({ kind: 'reload' }, choice)).text, null)
    await evaluate('fixture.stop()')
    assert.ok(await evaluate('fixture.disposed()'))
    console.log(manual ? 'PASS manual' : 'PASS automatic')
  } finally {
    win.destroy()
  }
}

app
  .whenReady()
  .then(async () => {
    await exercise(false)
    await exercise(true)
    app.quit()
  })
  .catch(error => {
    console.error(error)
    app.exit(1)
  })
