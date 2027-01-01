import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { sidebarReader } from '../dist/sidebar.js'
import { snapshotTool } from '../dist/tool.js'

const read = view => view.executeJavaScript('document.body?.innerText')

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
  const tool = snapshotTool(sidebarReader(window.document, read))
  const run = () =>
    tool.execute(
      {},
      {
        agent: { session: { id: 'current' } },
        signal: controller.signal,
      },
    )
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
  'other session': view => (view.parentElement.parentElement.dataset.sidebarRightSession = 'other'),
  'hidden tab': view => (view.hidden = true),
  'foreign partition': view => view.setAttribute('partition', 'persist:other'),
  'unloaded page': view => (view.getURL = () => 'about:blank'),
  'collapsed dock': view => view.closest('[data-sidebar-right-open]')?.removeAttribute('data-sidebar-right-open'),
  'hidden from accessibility': view =>
    view.closest('[data-sidebar-right-session]')?.setAttribute('aria-hidden', 'true'),
  'ambiguous panes': view => {
    const other = view.cloneNode()
    other.checkVisibility = () => true
    view.after(other)
  },
})) {
  test('refuses ' + name, async () => {
    const { view, run } = fixture()
    let called = false
    view.executeJavaScript = async () => {
      called = true
    }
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

test('ignores subframe navigation while reading', async () => {
  const { view, run, window } = fixture()
  view.executeJavaScript = async () => {
    const event = new window.Event('did-start-navigation')
    Object.defineProperty(event, 'isMainFrame', { value: false })
    view.dispatchEvent(event)
    return 'fresh'
  }
  assert.equal(await run(), 'fresh')
})

test('reads a visible floating browser while the docked column is collapsed', async () => {
  const { window } = new JSDOM(`
    <div data-sidebar-right-session="current" data-sidebar-right-panel="push">
      <div data-dockkit-float="floating">
        <div data-sidebar-right-tab="tab">
          <webview data-sidebar-browser-frame="webview" name="${crypto.randomUUID()}"
            partition="dsh-sidebar-browser-${crypto.randomUUID()}"></webview>
        </div>
      </div>
    </div>`)
  const view = window.document.querySelector('webview')
  view.checkVisibility = () => true
  view.getURL = () => 'https://example.org/'
  view.executeJavaScript = async () => 'floating page'
  const tool = snapshotTool(sidebarReader(window.document, read))
  const result = await tool.execute(
    {},
    {
      agent: { session: { id: 'current' } },
      signal: new AbortController().signal,
    },
  )
  assert.equal(result, 'floating page')
})

test('drops cancelled results', async () => {
  const { view, run, controller } = fixture()
  view.executeJavaScript = async () => {
    controller.abort()
    return 'old'
  }
  await assert.rejects(run, { name: 'AbortError' })
})
