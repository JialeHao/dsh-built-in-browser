import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Preferences, needsReview } from '../dist/preferences.js'

test('temporary approval is isolated by session and clears on reset', () => {
  const prefs = new Preferences()
  prefs.allowSession('one')
  for (const key of ['send', 'execute']) {
    assert.equal(prefs.enabled(key, 'one'), true)
    assert.equal(prefs.enabled(key, 'two'), false)
  }
  prefs.reset()
  assert.equal(prefs.enabled('send', 'one'), false)
  assert.equal(prefs.enabled('execute', 'one'), false)
})

test('independent default switches survive recreation and reset', t => {
  const storage = new Map()
  globalThis.localStorage = {
    getItem: key => storage.get(key),
    setItem: (key, value) => storage.set(key, value),
  }
  t.after(() => { delete globalThis.localStorage })
  const prefs = new Preferences()
  prefs.setDefault('execute', true)
  assert.equal(new Preferences().enabled('execute'), true)
  assert.equal(new Preferences().enabled('send'), false)
  prefs.setDefault('send', true)
  prefs.setDefault('execute', false)
  assert.equal(new Preferences().enabled('execute'), false)
  assert.equal(new Preferences().enabled('send'), true)
  prefs.reset()
  assert.equal(new Preferences().enabled('send'), false)
})

test('ordinary searches can run automatically but sensitive prompts require review', () => {
  assert.equal(needsReview('execute', '点击 e2 搜索'), false)
  assert.equal(needsReview('send', 'DeepSeek 搜索结果'), false)
  assert.equal(needsReview('execute', '点击 e3 确认付款'), true)
  assert.equal(needsReview('send', '验证码：123456'), true)
})
