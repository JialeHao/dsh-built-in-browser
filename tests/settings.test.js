import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerSettings } from '../dist/settings.js'

test('plugin settings reuse the shared DSH Switch and keep preference wiring', t => {
  const previousRequire = globalThis.require
  t.after(() => {
    if (previousRequire === undefined) delete globalThis.require
    else globalThis.require = previousRequire
  })

  function NativeSwitch() {
    return null
  }
  globalThis.require = id => {
    if (id === 'react') {
      return {
        createElement: (type, props, ...children) => ({ type, props, children }),
        useId: () => 'dsh-browser-auto-description',
        useSyncExternalStore: (_subscribe, snapshot) => snapshot(),
      }
    }
    if (id === '@deepseek-ai/dsh-client-ui-primitives/client') return { Switch: NativeSwitch }
    throw new Error('unexpected module request: ' + id)
  }

  let automatic = true
  const preferences = {
    subscribe: () => () => {},
    mode: () => (automatic ? 'automatic' : 'manual'),
    setDefault(next) {
      automatic = next
    },
  }
  let registration
  const slots = {
    inject(name, callback) {
      assert.equal(name, 'plugins.bundle.config')
      return callback()
    },
    register(options, component) {
      registration = { options, component }
      return () => {}
    },
  }

  registerSettings(slots, preferences)
  assert.deepEqual(registration.options, { name: 'plugins.bundle.config', key: '@jialehao/dsh-built-in-browser' })

  const tree = registration.component()
  const nodes = []
  const walk = node => {
    if (Array.isArray(node)) return node.forEach(walk)
    if (!node || typeof node !== 'object') return
    nodes.push(node)
    walk(node.children)
  }
  walk(tree)

  assert.ok(!nodes.some(node => node.type === 'style'), 'the plugin must not ship a custom toggle stylesheet')
  assert.ok(!nodes.some(node => node.type === 'input'), 'the plugin must not render a custom checkbox')
  const toggle = nodes.find(node => node.type === NativeSwitch)
  assert.ok(toggle, 'the native Switch component is rendered')
  assert.equal(toggle.props.checked, true)
  assert.equal(toggle.props.label, '自动执行浏览器操作并发送网页内容')
  const description = nodes.find(node => node.props?.id === toggle.props.describedBy)
  assert.ok(description, 'the description is associated with the switch')
  assert.match(description.children.join(''), /开启后，浏览器会自动打开网页/)

  toggle.props.onChange(false)
  assert.equal(automatic, false)
  const unchecked = registration.component()
  const nextNodes = []
  const collect = node => {
    if (Array.isArray(node)) return node.forEach(collect)
    if (!node || typeof node !== 'object') return
    nextNodes.push(node)
    collect(node.children)
  }
  collect(unchecked)
  assert.equal(nextNodes.find(node => node.type === NativeSwitch).props.checked, false)

  globalThis.document = { documentElement: { lang: 'en-US' } }
  t.after(() => {
    delete globalThis.document
  })
  nodes.length = 0
  walk(registration.component())
  assert.match(nodes.find(node => node.type === NativeSwitch).props.label, /send page content/)
  assert.match(nodes.find(node => node.props?.id === toggle.props.describedBy).children.join(''), /intranet/)
})
