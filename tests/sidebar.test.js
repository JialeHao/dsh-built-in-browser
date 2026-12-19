import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { sidebarReader } from '../dist/sidebar.js'
import { snapshotTool } from '../dist/tool.js'

function fixture() {
  const { window } = new JSDOM(`
    <div data-sidebar-right-session="current" data-sidebar-right-panel="push" data-sidebar-right-open="true">
      <div data-sidebar-right-tab="tab">
        <webview data-sidebar-browser-frame="webview" name="${crypto.randomUUID()}"
          partition="dsh-sidebar-browser-${crypto.randomUUID()}"></webview>
      </div>
    </div>`)
  const view = window.document.querySelector('webview')
  view.checkVisibility = () => true
  view.getURL = () => 'https://example.org/'
  const controller = new AbortController()
  const tool = snapshotTool(sidebarReader(window.document))
  const run = () => tool.execute({}, {
    agent: { session: { id: 'current' } }, signal: controller.signal,
  })
  return { view, run, controller, window }
}

test('DSH tool reads only a bounded text snapshot', async () => {
  const { view, run } = fixture()
  view.executeJavaScript = async script => {
    assert.match(script, /innerText/)
    return '文'.repeat(9000)
  }
  assert.equal((await run()).length, 8000)
})

for (const [name, change] of Object.entries({
  'other session': view => view.parentElement.parentElement.dataset.sidebarRightSession = 'other',
  'hidden tab': view => view.hidden = true,
  'foreign partition': view => view.setAttribute('partition', 'persist:other'),
  'unloaded page': view => view.getURL = () => 'about:blank',
  'ambiguous panes': view => {
    const other = view.cloneNode()
    other.checkVisibility = () => true
    view.after(other)
  },
})) {
  test('refuses ' + name, async () => {
    const { view, run } = fixture()
    let called = false
    view.executeJavaScript = async () => { called = true }
    change(view)
    await assert.rejects(run, /需要当前会话|标识|HTTP/)
    assert.equal(called, false)
  })
}

test('drops results after same-URL reload', async () => {
  const { view, run, window } = fixture()
  view.executeJavaScript = async () => {
    view.dispatchEvent(new window.Event('did-start-navigation'))
    return 'old'
  }
  await assert.rejects(run, /丢弃/)
})

test('drops cancelled results', async () => {
  const { view, run, controller } = fixture()
  view.executeJavaScript = async () => {
    controller.abort()
    return 'old'
  }
  await assert.rejects(run, { name: 'AbortError' })
})
