import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { inspect, prepare, validate } from '../dist/actions.js'

function page(t) {
  const { window } = new JSDOM(`
    <input type="search" placeholder="Search">
    <input type="password">
    <input autocomplete="one-time-code">
    <input type="file">
    <button disabled>Disabled</button>
    <button id="submit">Search</button>
  `, { url: 'https://example.org/', runScripts: 'outside-only' })
  t.after(() => window.close())
  window.HTMLElement.prototype.checkVisibility = () => true
  Object.defineProperty(window.HTMLElement.prototype, "innerText", { get() { return this.textContent } })
  return {
    document: window.document,
    getURL: () => window.location.href,
    executeJavaScript: async source => window.eval(source),
  }
}

test('open restricts schemes and rejects embedded credentials', () => {
  for (const url of ['file:///tmp/test', 'javascript:1', 'https://u:p@example.org', 'data:text/plain,test']) {
    assert.throws(() => validate({ kind: 'open', url }))
  }
  assert.equal(validate({ kind: 'open', url: 'https://example.org' }).url, 'https://example.org/')
})

test('only approved references allow literal text and one click', async t => {
  const view = page(t)
  const snapshot = await inspect(view)
  assert.match(snapshot.text, /e1.*Search/)
  assert.doesNotMatch(snapshot.text, /e3/)
  const text = 'DeepSeek " \\ 跨行\n</script>'
  const fill = { kind: 'type', ref: 'e1', text }
  assert.throws(() => prepare(view, fill))
  snapshot.accept()
  const input = view.document.querySelector('input')
  let events = 0
  input.oninput = () => events++
  await prepare(view, fill).run()
  assert.equal(input.value, text.replace('\n', ''))
  assert.equal(events, 1)
  let clicks = 0
  view.document.querySelector('#submit').onclick = () => clicks++
  const click = prepare(view, { kind: 'click', ref: 'e2' })
  await click.run()
  await assert.rejects(click.run())
  assert.equal(clicks, 1)
})

test('target change during review blocks dispatch', async t => {
  const view = page(t)
  const snapshot = await inspect(view)
  snapshot.accept()
  const operation = prepare(view, { kind: 'click', ref: 'e2' })
  view.document.querySelector('#submit').id = 'replaced'
  await assert.rejects(operation.run(), /变化/)
})
