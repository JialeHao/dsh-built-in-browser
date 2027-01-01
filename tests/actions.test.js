import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { isPrivateHost, readReady, inspect, prepare, validate } from '../dist/actions.js'

function page(t) {
  const { window } = new JSDOM(
    `
    <input type="search" placeholder="Search">
    <input hidden type="password">
    <input hidden autocomplete="one-time-code">
    <input type="file">
    <button disabled>Disabled</button>
    <button id="submit">Search</button>
  `,
    { url: 'https://example.org/', runScripts: 'outside-only' },
  )
  t.after(() => window.close())
  window.HTMLElement.prototype.checkVisibility = () => true
  Object.defineProperty(window.HTMLElement.prototype, 'innerText', {
    get() {
      return this.textContent
    },
  })
  return {
    document: window.document,
    getURL: () => window.location.href,
    executeJavaScript: async source => window.eval(source),
  }
}

test('open restricts schemes and rejects embedded credentials', () => {
  assert.throws(() => validate({ kind: 'open', url: 'bad URL' }), /有效 HTTP/)
  for (const url of ['file:///tmp/test', 'javascript:1', 'https://u:p@example.org', 'data:text/plain,test']) {
    assert.throws(() => validate({ kind: 'open', url }))
  }
  assert.equal(validate({ kind: 'open', url: 'https://example.org' }).url, 'https://example.org/')
})

test('loopback, private and link-local hosts are recognised; public ones are not', () => {
  for (const url of [
    'http://localhost:3000/',
    'http://LOCALHOST./',
    'http://app.localhost/',
    'http://printer.local/',
    'http://db.internal/',
    'http://127.0.0.1/',
    'http://127.1/',
    'http://2130706433/',
    'http://10.1.2.3/',
    'http://172.16.0.1/',
    'http://172.31.255.1/',
    'http://192.168.1.1/',
    'http://169.254.169.254/latest/meta-data/',
    'http://100.64.0.1/',
    'http://0.0.0.0/',
    'http://224.0.0.1/',
    'http://[::1]/',
    'http://[::ffff:127.0.0.1]/',
    'http://nas/',
    'http://router.lan/',
    'http://home.arpa/',
    'http://box.home.arpa/',
    'http://localhost../',
    'http://[fd00::1]/',
    'http://[fe80::1]/',
    'http://[ff02::1]/',
    'not a url',
  ]) {
    assert.equal(isPrivateHost(url), true, url)
  }
  for (const url of [
    'https://example.com/',
    'http://localhost.example.com/',
    'http://172.15.0.1/',
    'http://172.32.0.1/',
    'http://100.63.0.1/',
    'http://100.128.0.1/',
    'http://8.8.8.8/',
    'http://[2606:4700::1111]/',
    'https://fda.gov/',
    'https://fc.example/',
    'https://[::ffff:8.8.8.8]/',
    'https://[fc::1]/',
  ]) {
    assert.equal(isPrivateHost(url), false, url)
  }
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
  view.document.querySelector('#submit').onclick = () => {
    clicks++
    view.document.body.append('搜索完成')
  }
  const click = prepare(view, { kind: 'click', ref: 'e2' })
  await click.run()
  await assert.rejects(click.run())
  assert.equal(clicks, 1)
  assert.match((await inspect(view)).text, /搜索完成/)
})

test('target change during review blocks dispatch', async t => {
  const view = page(t)
  const snapshot = await inspect(view)
  snapshot.accept()
  const operation = prepare(view, { kind: 'click', ref: reference(snapshot, 'button') })
  view.document.querySelector('#submit').id = 'replaced'
  await assert.rejects(operation.run(), /变化/)
})

function reference(snapshot, tag) {
  return snapshot.text.match(new RegExp('\\[(e\\d+)\\] ' + tag))[1]
}

test('new snapshots, session changes and identical replacements reject old targets', async t => {
  const view = page(t)
  const first = await inspect(view, 'one')
  first.accept()
  const old = { kind: 'click', ref: reference(first, 'button') }
  assert.throws(() => prepare(view, old, 'two'), /失效/)
  const next = await inspect(view, 'one')
  next.accept()
  assert.throws(() => prepare(view, old, 'one'), /失效/)
  const button = view.document.querySelector('#submit')
  button.replaceWith(button.cloneNode(true))
  await assert.rejects(prepare(view, { kind: 'click', ref: reference(next, 'button') }, 'one').run(), /变化/)
})

test('subframe navigation keeps references while a main-frame navigation clears them', async t => {
  const view = page(t)
  const target = new EventTarget()
  view.addEventListener = target.addEventListener.bind(target)
  view.removeEventListener = target.removeEventListener.bind(target)
  const lifetime = new AbortController()
  const snapshot = await inspect(view, 'one', lifetime.signal)
  snapshot.accept()
  const ref = reference(snapshot, 'button')
  const navigation = (name, mainFrame) => {
    const event = new Event(name)
    Object.defineProperty(event, 'isMainFrame', { value: mainFrame })
    return event
  }
  target.dispatchEvent(navigation('did-start-navigation', false))
  target.dispatchEvent(navigation('did-navigate-in-page', false))
  assert.ok(prepare(view, { kind: 'click', ref }, 'one'))
  await prepare(view, { kind: 'click', ref }, 'one').run()
  const next = await inspect(view, 'one', lifetime.signal)
  next.accept()
  target.dispatchEvent(navigation('did-start-navigation', true))
  assert.throws(() => prepare(view, { kind: 'click', ref: reference(next, 'button') }, 'one'), /失效/)
  lifetime.abort()
})

test('open, inspect, fill, press, re-read and detect changed content', async t => {
  const view = page(t)
  view.loadURL = async url => assert.equal(url, 'https://example.org/')
  await prepare(view, { kind: 'open', url: view.getURL() }).run()
  const snapshot = await inspect(view)
  snapshot.accept()
  const ref = reference(snapshot, 'input')
  const input = view.document.querySelector('input')
  input.onkeydown = event => {
    if (event.key === 'Enter') view.document.body.append(input.value + ' 搜索结果')
  }
  await prepare(view, { kind: 'type', ref, text: 'DeepSeek' }).run()
  await prepare(view, { kind: 'press', ref, key: 'Enter' }).run()
  const result = await inspect(view)
  assert.match(result.text, /DeepSeek 搜索结果/)
  result.accept()
  view.document.body.append('changed')
  await assert.rejects(prepare(view, { kind: 'click', ref: reference(result, 'button') }).run(), /变化/)
})

test('bounded scrolling, key allowlist, cancellable wait and local capture', async t => {
  const view = page(t)
  for (const action of [
    { kind: 'wait', ms: 15001 },
    { kind: 'scroll', pixels: '1' },
    { kind: 'scroll', pixels: 5001 },
    { kind: 'press', ref: 'e1', key: 'F5' },
  ]) {
    assert.throws(() => validate(action))
  }
  let top
  view.document.defaultView.scrollBy = options => {
    top = options.top
  }
  await prepare(view, { kind: 'scroll', pixels: -200 }).run()
  assert.equal(top, -200)
  const controller = new AbortController()
  const waiting = prepare(view, { kind: 'wait', ms: 15000 }, '', controller.signal).run()
  controller.abort()
  await assert.rejects(waiting, { name: 'AbortError' })
  await prepare(view, { kind: 'wait', ms: 1 }).run()
  view.capturePage = async () => ({ isEmpty: () => false, toDataURL: () => 'data:image/png;base64,AAAA' })
  assert.match(await prepare(view, { kind: 'screenshot' }).run(), /^data:image\/png/)
})

test('navigation checks history and consumes references', async t => {
  const view = page(t)
  const calls = []
  view.canGoBack = () => false
  await assert.rejects(prepare(view, { kind: 'back' }).run(), /上一页/)
  view.canGoBack = view.canGoForward = () => true
  view.document.defaultView.history.back = () => calls.push('back')
  view.document.defaultView.history.forward = () => calls.push('forward')
  view.reload = () => calls.push('reload')
  for (const kind of ['back', 'forward', 'reload']) {
    const snapshot = await inspect(view)
    snapshot.accept()
    await prepare(view, { kind }).run()
    assert.throws(() => prepare(view, { kind: 'click', ref: reference(snapshot, 'button') }))
  }
  assert.deepEqual(calls, ['back', 'forward', 'reload'])
})

test('desktop sequence: fill, refresh snapshot, click latest search button and re-read', async t => {
  const view = page(t)
  const { document } = view
  const input = document.querySelector('input')
  let clicks = 0
  document.querySelector('#submit').onclick = () => {
    clicks++
    document.body.append('搜索结果 ' + input.value)
  }
  const first = await inspect(view, 'desktop')
  first.accept()
  await prepare(view, { kind: 'type', ref: reference(first, 'input'), text: 'DeepSeek' }, 'desktop').run()
  const second = await inspect(view, 'desktop')
  second.accept()
  const click = snapshot => prepare(view, { kind: 'click', ref: reference(snapshot, 'button') }, 'desktop')
  assert.throws(() => click(first), /失效/)
  await click(second).run()
  assert.throws(() => click(second), /失效/)
  assert.equal(clicks, 1)
  assert.match((await inspect(view, 'desktop')).text, /搜索结果 DeepSeek/)
})

test('dynamic main content replaces loading and duplicate filling is refused', async t => {
  const view = page(t)
  view.addEventListener = () => {}
  const main = view.document.createElement('main')
  view.document.body.append(main)
  main.textContent = 'Loading…'
  const execute = view.executeJavaScript
  let calls = 0
  view.executeJavaScript = script => {
    if (++calls === 2) {
      const widget = view.document.createElement('span')
      widget.setAttribute('aria-busy', 'true')
      main.replaceChildren('Release notes', widget)
    }
    return execute(script)
  }
  const { signal } = new AbortController()
  const snapshot = await readReady(view, '', signal, signal, () => true)
  assert.equal(calls, 2)
  assert.match(snapshot.text, /Release notes/)
  snapshot.accept()
  const fill = prepare(view, { kind: 'type', ref: snapshot.text.match(/e\d+/)[0], text: 'query' })
  await fill.run()
  await assert.rejects(fill.run(), /失效/)
  assert.equal(calls, 3)
})

test('content stays readable when the document readyState remains loading', async t => {
  const view = page(t)
  Object.defineProperty(view.document, 'readyState', { value: 'loading', configurable: true })
  const snapshot = await inspect(view)
  assert.equal(snapshot.busy, false)
  assert.match(snapshot.text, /Search/)
})

test('loading stops after two retries or cancellation', async () => {
  let calls = 0
  const view = {
    executeJavaScript: async () => {
      calls++
      return { busy: true, items: [], text: '' }
    },
  }
  const controller = new AbortController()
  const read = () => readReady(view, '', controller.signal, controller.signal, () => true)
  await assert.rejects(read(), /仍在加载/)
  assert.equal(calls, 3)
  const pending = read()
  setTimeout(() => controller.abort(), 20)
  await assert.rejects(pending, /abort/i)
  assert.equal(calls, 4)
})

test('login and CAPTCHA block reading, recovery requires fresh references', async t => {
  const view = page(t)
  const before = await inspect(view)
  before.accept()
  for (const field of view.document.querySelectorAll('[hidden]')) {
    field.hidden = false
    await assert.rejects(inspect(view), /手动完成/)
    field.hidden = true
  }
  assert.throws(() => prepare(view, { kind: 'click', ref: reference(before, 'button') }))
  assert.match((await inspect(view)).text, /Search/)
})

test('select, checkbox and hover have observable effects and consume references', async t => {
  const view = page(t)
  const { body } = view.document
  body.innerHTML =
    '<select><option>A</option><option>B</option><option disabled>C</option></select><input type="checkbox"><button>Help</button>'
  const act = async (tag, kind, option) => {
    const snapshot = await inspect(view)
    snapshot.accept()
    const op = prepare(view, { kind, option, ref: reference(snapshot, tag) })
    await op.run()
    await assert.rejects(op.run())
  }
  await assert.rejects(act('select', 'select', 'C'))
  await act('select', 'select', 'B')
  assert.match((await inspect(view)).text, /✓B/)
  await act('input', 'click')
  assert.match((await inspect(view)).text, /已选/)
  body.lastChild.onmouseenter = () => body.append('提示')
  await act('button', 'hover')
  assert.match((await inspect(view)).text, /提示/)
})

test('secrets removed from text and control labels, credentials rejected in navigation', async t => {
  const view = page(t)
  view.document.body.innerHTML = '<button>token=exampleSecret</button>\nCookie: sid=exampleSecret'
  const snapshot = await inspect(view)
  assert.doesNotMatch(snapshot.text, /exampleSecret/)
  assert.match(snapshot.text, /已隐藏/)
  assert.throws(() => validate({ kind: 'open', url: 'https://example.org/?access_token=exampleSecret' }))
})

test('passive site keys and badges allow reading, visible verification still blocks', async t => {
  const view = page(t)
  const { body } = view.document
  body.innerHTML =
    '<div data-sitekey="test">Article</div><div class="grecaptcha-badge" data-sitekey="test"><iframe src="/recaptcha"></iframe></div>'
  assert.match((await inspect(view)).text, /Article/)
  for (const html of [
    '<div class="g-recaptcha"></div>',
    '<div class="h-captcha"></div>',
    '<div class="cf-turnstile"></div>',
    '<iframe src="/captcha/start"></iframe>',
    '<input autocomplete="section-a one-time-code">',
    '<div class="grecaptcha-badge"><input type=password></div>',
  ]) {
    body.innerHTML = html
    await assert.rejects(inspect(view), /手动完成/)
  }
})

test('secrets spanning the body, main and element label limits are masked before truncation', async t => {
  const view = page(t)
  const { body } = view.document
  for (const secret of [
    'AKIAIOSFODNN7EXAMPLE',
    'eyJabc.def.ghijkl',
    'eyJabc.' + 'x'.repeat(1600) + '.end',
    'sk-' + 'Z'.repeat(40),
  ]) {
    for (const tag of ['div', 'main', 'button']) {
      const el = view.document.createElement(tag)
      const limit = tag === 'button' ? 488 : 7996
      el.textContent = 'a'.repeat(limit) + ' ' + secret
      body.replaceChildren(el)
      const snap = await inspect(view)
      assert.ok(snap.text.length <= 8000)
      assert.match(snap.text, /\[敏感内容已隐藏\]/)
      assert.ok(!snap.text.includes(secret.slice(0, 6)), tag)
      if (tag === 'button') {
        snap.accept()
        const prompt = prepare(view, { kind: 'click', ref: reference(snap, 'button') }).prompt
        assert.ok(!prompt.includes(secret.slice(0, 6)))
      }
    }
  }
})

test('file, nested frame, closed shadow and dialog boundaries, visible table text', async t => {
  const view = page(t)
  const { body } = view.document
  body.innerHTML =
    '<input type=file><iframe></iframe><div></div><table><tr><td>单元格</td></tr></table><dialog open><button>关闭</button></dialog>'
  body.querySelector('iframe').contentDocument.body.innerHTML = '<button>内部</button>'
  body.querySelector('div').attachShadow({ mode: 'closed' }).innerHTML = '<button>隐藏</button>'
  const snap = await inspect(view)
  assert.match(snap.text, /单元格/)
  assert.match(snap.text, /button 关闭/)
  assert.doesNotMatch(snap.text, /内部|隐藏|\] input/)
})

test('100 controls maximum and previous workspace cannot reuse a reference', async t => {
  const view = page(t)
  view.document.body.innerHTML = '<button>普通</button>'.repeat(500)
  const snapshot = await inspect(view, 'C:\\work\\A')
  assert.equal(snapshot.text.match(/\[e\d+\]/g).length, 100)
  snapshot.accept()
  const action = { kind: 'click', ref: reference(snapshot, 'button') }
  for (const scope of ['C:\\work\\B', '/Users/test/A']) assert.throws(() => prepare(view, action, scope))
})

test('main controls precede navigation and support ARIA states, summaries and safe labels', async t => {
  const view = page(t)
  const { body } = view.document
  body.innerHTML =
    '<nav>' +
    '<a href="/news">News</a>'.repeat(120) +
    '</nav>' +
    '<main><span role="tab" aria-selected="true">First</span><div role="option">Second</div>' +
    '<div role="menuitem">Menu</div><div role="link">More</div>' +
    '<div role="checkbox" aria-checked="false">Notify</div><span role="radio">Color</span>' +
    '<details><summary>Details</summary></details><div contenteditable="true" aria-label="Editor"></div>' +
    '<label for="cb">Switch</label><input id="cb" type="checkbox">' +
    '<input id="upload" type="file"><label for="upload"><span role="button">File</span></label>' +
    '<a href="javascript:void(0)"><span role="button">Unsupported</span></a>' +
    '<div role="tab" aria-disabled="true">Disabled</div></main>'
  const snap = await inspect(view)
  const controls = snap.text.split('\n').filter(line => /^\[e\d+\]/.test(line))
  assert.equal(controls.length, 100)
  assert.match(controls[0], /tab First 已选/)
  for (const label of [
    'option Second',
    'menuitem Menu',
    'link More',
    'checkbox Notify 未选',
    'radio Color',
    'summary Details',
    'div Editor',
    'label Switch',
    'input Switch 未选',
  ]) {
    assert.equal(controls.filter(line => line.endsWith(label)).length, 1, label)
  }
  assert.doesNotMatch(controls.join('\n'), /File|Unsupported|Disabled/)
  snap.accept()
  await prepare(view, { kind: 'click', ref: reference(snap, 'label') }).run()
  assert.equal(body.querySelector('#cb').checked, true)
})

test('a centered primary pointer sequence activates once, including a checkbox', async t => {
  const view = page(t)
  const { body } = view.document
  body.innerHTML = '<input type="checkbox">'
  const box = body.firstChild
  box.getBoundingClientRect = () => ({ left: 10, top: 20, width: 30, height: 40 })
  const events = []
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'change']) {
    body.addEventListener(type, e => events.push(e))
  }
  const snap = await inspect(view)
  snap.accept()
  await prepare(view, { kind: 'click', ref: reference(snap, 'input') }).run()
  assert.deepEqual(
    events.map(e => e.type),
    ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'change'],
  )
  assert.deepEqual(
    events.slice(0, 5).map(e => e.buttons),
    [1, 1, 0, 0, 0],
  )
  assert.equal(events[0].pointerType, 'mouse')
  assert.equal(events[0].isPrimary, true)
  assert.ok(events.slice(0, 5).every(e => e.clientX === 25 && e.clientY === 40 && e.cancelable))
  assert.equal(box.checked, true)
})

test('a changed, disabled or detached control receives no click after pointerdown', async t => {
  for (const change of [
    el => el.replaceWith(el.cloneNode(true)),
    el => {
      el.disabled = true
    },
    el => {
      el.textContent = 'Delete'
    },
  ]) {
    const view = page(t)
    const button = view.document.querySelector('#submit')
    let clicks = 0
    button.addEventListener('pointerdown', () => change(button))
    button.addEventListener('click', () => clicks++)
    const snap = await inspect(view)
    snap.accept()
    const op = prepare(view, { kind: 'click', ref: reference(snap, 'button') })
    await op.run()
    assert.equal(clicks, 0)
    await assert.rejects(op.run(), /失效/)
  }
})

test('direct local links prompt with their origin and changing a base URL invalidates the target', async t => {
  const view = page(t)
  view.document.body.innerHTML = '<base href="http://localhost:3000/"><a href="path?q=example">View</a>'
  const snap = await inspect(view)
  snap.accept()
  const op = prepare(view, { kind: 'click', ref: reference(snap, 'a') })
  assert.equal(op.destination, 'http://localhost:3000')
  assert.ok(!op.prompt.includes('path?q'))
  view.document.querySelector('base').href = 'http://127.0.0.1/'
  await assert.rejects(op.run(), /变化/)
})

test('destroy and disable release all observers, including after re-enable', async t => {
  const view = page(t)
  const target = new EventTarget()
  view.addEventListener = target.addEventListener.bind(target)
  view.removeEventListener = target.removeEventListener.bind(target)
  const { getEventListeners } = await import('node:events')
  for (let i = 0; i < 100; i++) {
    const lifetime = new AbortController()
    const snap = await inspect(view, '', lifetime.signal)
    snap.accept()
    const action = { kind: 'click', ref: reference(snap, 'button') }
    assert.ok(prepare(view, action))
    if (i % 2) lifetime.abort()
    else target.dispatchEvent(new Event('destroyed'))
    assert.throws(() => prepare(view, action))
    assert.equal(getEventListeners(lifetime.signal, 'abort').length, 0)
    for (const event of ['destroyed', 'did-start-navigation', 'render-process-gone', 'did-navigate-in-page'])
      assert.equal(getEventListeners(target, event).length, 0)
  }
})

test('plain control labels skip innerText and nested labels never use hidden or script text', async t => {
  const view = page(t)
  const { body } = view.document
  body.innerHTML =
    '<button>Visible<span hidden>Private</span><script>hiddenData()</script></button>' +
    '<button>Plain</button>'.repeat(99)
  let reads = 0
  for (const element of [body, ...body.children]) {
    Object.defineProperty(element, 'innerText', {
      get() {
        reads++
        return element === body ? 'Body' : element === body.firstElementChild ? 'Visible' : 'Plain'
      },
    })
  }
  const { text } = await inspect(view)
  assert.equal((text.match(/\] button /g) ?? []).length, 100)
  assert.match(text, /button Visible/)
  assert.doesNotMatch(text, /Private|hiddenData/)
  assert.equal(reads, 2)
})
