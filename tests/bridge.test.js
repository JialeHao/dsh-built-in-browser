import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { apply } from '../dist/index.js'

function setup() {
  let handle, dispose
  const tools = new Map()
  const rpc = { handle(channel, fn) {
    assert.equal(channel, '/dsh-built-in-browser-020')
    handle = fn
  } }
  apply({
    get: () => ({ rpc }),
    tools: { register(value) { tools.set(value.name, value) } },
    effect(init) { dispose = init() },
  })
  const controller = new AbortController()
  const run = (name = 'browser_snapshot', args = {}) => tools.get(name).execute(args, {
    agent: { session: { id: 's1' } }, signal: controller.signal,
  })
  const call = (method, body = {}, kind = 'owner', peerId = 'local') =>
    handle(method, { session: 's1', ...body }, new AbortController().signal, { id: peerId, principal: { kind } })
  return { run, call, dispose, controller, tools }
}

test('owner claim is session scoped and can only be answered once', async () => {
  const { run, call } = setup()
  const pending = run()
  await assert.rejects(run, /等待/)
  assert.equal((await call('poll', {}, 'viewer')).ok, false)
  assert.equal((await call('poll', { session: 's2' })).value, null)
  const { value: id } = await call('poll')
  assert.equal(typeof id, 'string')
  assert.equal((await call('poll')).value, null)
  assert.equal((await call('reply', { id: 'wrong', text: 'wrong' })).ok, false)
  assert.equal((await call('reply', { id, text: 'other' }, 'owner', 'other')).ok, false)
  await call('reply', { id, text: 'approved' })
  assert.equal(await pending, 'approved')
  assert.equal((await call('reply', { id, text: 'late' })).ok, false)
})

for (const action of ['cancel', 'dispose']) {
  test(action + ' invalidates pending requests', async () => {
    const { run, call, controller, dispose } = setup()
    const result = run()
    const { value: id } = await call('poll')
    if (action === 'cancel') controller.abort()
    else dispose()
    await assert.rejects(result, /取消|停用/)
    assert.equal((await call('active', { id })).ok, false)
  })
}

test('all eleven tools register through the host', () => {
  const { tools, dispose } = setup()
  assert.deepEqual([...tools.keys()].sort(), 'back click forward open press reload screenshot scroll snapshot type wait'.split(' ').map(name => 'browser_' + name))
  dispose()
})

for (const [manual, name] of [[true, 'browser_snapshot'], [false, 'browser_snapshot'], [false, 'browser_screenshot'], [false, 'browser_wait']])
test('packaged desktop client ' + name + ', manual=' + manual, async t => {
  const { run, call, dispose } = setup()
  t.after(dispose)
  const { window } = new JSDOM(`
    <div data-sidebar-right-session="s1" data-sidebar-right-open data-sidebar-right-panel>
      <div data-sidebar-right-tab="one">
        <webview data-sidebar-browser-frame="webview" name="${crypto.randomUUID()}"
          partition="dsh-sidebar-browser-${crypto.randomUUID()}"></webview>
      </div>
    </div>`, { url: 'https://example.test', runScripts: 'outside-only', pretendToBeVisual: true })
  t.after(() => window.close())
  if (manual) window.localStorage.setItem('dsh-built-in-browser.auto.enabled', 'false')
  window.document.hasFocus = () => true
  window.HTMLElement.prototype.checkVisibility = () => true
  window.HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  const guest = window.document.querySelector('webview')
  guest.getURL = () => 'https://example.org'
  guest.executeJavaScript = async () => ({ items: [], text: 'private sample' })
  let client
  window.__ModuleLoader__ = { load({ factory }) { client = factory() } }
  window.eval(readFileSync('dist/client.js', 'utf8'))
  window.dshDesktop = { protocolVersion: 1, browser: {} }
  let captures = 0
  guest.capturePage = () => { captures++ }
  const pending = run(name, { ms: 10000 })
  const connection = {
    state: { getSnapshot: () => 'connected' },
    rpc: { call: (path, method, payload) => { assert.equal(path, '/dsh-built-in-browser-020'); return call(method, payload) } },
  }
  const list = {
    getSnapshot: () => ({ phase: 'ready', items: [] }),
    subscribe: () => () => {},
  }
  client.apply({
    get: name => name === 'connection' ? connection : { list, inject() {}, commandTarget: () => ({ sessionId: 's1' }) },
    effect(init) { t.after(init()) },
  })
  await new Promise(resolve => setImmediate(resolve))
  if (name === 'browser_screenshot') {
    assert.match(window.document.querySelector('dialog[open] textarea').value, /仅在本地/)
    assert.equal(window.document.querySelectorAll('dialog button').length, 2)
    window.document.querySelector('dialog button').click()
    await assert.rejects(pending, /用户取消/)
    assert.equal(captures, 0)
    return
  }
  if (name === 'browser_wait') {
    guest.dispatchEvent(new window.Event('focus'))
    await assert.rejects(pending, /用户取消/)
    return
  }
  if (!manual) {
    assert.equal(window.document.querySelector('dialog'), null)
    assert.equal(await pending, 'private sample')
    return
  }
  assert.equal(window.document.querySelector('dialog[open] textarea')?.value, 'private sample')
  window.document.querySelector('dialog button').click()
  await assert.rejects(pending, /用户取消/)
  assert.equal(window.document.querySelector('dialog'), null)
})

test('timeout clears the claim and permits a fresh request', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { run, call, dispose } = setup()
  const pending = run()
  const first = await call('poll')
  t.mock.timers.tick(30000)
  await assert.rejects(pending, /超时/)
  const retry = run()
  assert.notEqual((await call('poll')).value, first.value)
  assert.equal((await call('reply', { id: first.value, text: 'late' })).ok, false)
  dispose()
  await assert.rejects(retry, /停用/)
})
