import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import manifest from '../package.json' with { type: 'json' }

test('npm package, Cordis patch and desktop client share one module id', () => {
  const name = JSON.stringify(manifest.name)
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
  assert.ok(read(manifest.dsh.bundle.patch).includes('name: ' + name))
  assert.ok(read(manifest.exports['./client']).includes('load({ id: ' + name + ','))
  assert.equal(manifest.peerDependencies['@deepseek-ai/dsh-tools'], manifest.engines.dsh)
  assert.equal(manifest.dependencies?.['@deepseek-ai/dsh-tools'], undefined)
})
