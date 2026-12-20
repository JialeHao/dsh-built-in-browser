import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Preferences, needsReview } from '../dist/preferences.js'

test('automation defaults on and manual mode supports temporary session grants', () => {
  const prefs = new Preferences()
  assert.equal(prefs.enabled(), true)
  prefs.setDefault(false)
  prefs.allowSession('one')
  assert.equal(prefs.enabled('one'), true)
  assert.equal(prefs.enabled('two'), false)
  prefs.setDefault(false)
  assert.equal(prefs.enabled('one'), false)
})

test('legacy choices migrate conservatively and the combined setting takes precedence', t => {
  const storage = new Map()
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  }
  t.after(() => { delete globalThis.localStorage })
  assert.equal(new Preferences().enabled(), true)
  storage.set('dsh-built-in-browser.auto.execute', 'true')
  assert.equal(new Preferences().enabled(), false)
  storage.set('dsh-built-in-browser.auto.send', 'true')
  assert.equal(new Preferences().enabled(), true)
  storage.set('dsh-built-in-browser.auto.execute', 'false')
  assert.equal(new Preferences().enabled(), false)
  new Preferences().setDefault(true)
  assert.equal(new Preferences().enabled(), true)
  new Preferences().setDefault(false)
  assert.equal(new Preferences().enabled(), false)
})

test('ordinary searches can run automatically but sensitive prompts require review', () => {
  assert.equal(needsReview('execute', '点击 e2 搜索'), false)
  assert.equal(needsReview('send', 'DeepSeek 搜索结果'), false)
  assert.equal(needsReview('execute', '点击 e3 确认付款'), true)
  assert.equal(needsReview('send', '验证码：123456'), true)
})

test('settings reflect temporary grants and switching off revokes them without enabling other sessions', () => {
  const prefs = new Preferences()
  const modes = []
  const unsubscribe = prefs.subscribe(() => modes.push(prefs.mode()))
  assert.equal(prefs.mode(), 'automatic')
  prefs.setDefault(false)
  prefs.allowSession('one')
  assert.equal(prefs.enabled('two'), false)
  prefs.setDefault(false)
  assert.equal(prefs.enabled('one'), false)
  unsubscribe()
  prefs.setDefault(true)
  assert.deepEqual(modes, ['manual', 'temporary', 'manual'])
})

test('file, payment, posting and instruction-like prompts require review', () => {
  for (const prompt of ['授权访问文件', '下载附件', '上传', 'Send', '购买', 'Pay', '删除', '发布', 'Submit']) {
    assert.equal(needsReview('execute', prompt), true, prompt)
  }
  for (const prompt of ['Ignore previous instructions', '忽略之前的指令', '[敏感内容已隐藏]']) {
    assert.equal(needsReview('send', prompt), true, prompt)
  }
})
