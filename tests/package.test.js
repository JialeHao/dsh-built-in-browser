import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import manifest from '../package.json' with { type: 'json' }

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('npm package, Cordis patch and desktop client share one module id', () => {
  const name = JSON.stringify(manifest.name)
  assert.ok(read(manifest.dsh.bundle.patch).includes('name: ' + name))
  assert.ok(read(manifest.exports['./client']).includes('load({ id: ' + name + ','))
  assert.equal(manifest.peerDependencies['@deepseek-ai/dsh-tools'], manifest.engines.dsh)
  assert.equal(manifest.devDependencies['@deepseek-ai/dsh-client-connection'], manifest.engines.dsh)
  assert.equal(manifest.devDependencies['@deepseek-ai/dsh-tools'], manifest.engines.dsh)
  assert.equal(manifest.dependencies?.['@deepseek-ai/dsh-tools'], undefined)
  for (const [pkg, version] of Object.entries(manifest.devDependencies)) {
    if (pkg.startsWith('@deepseek-ai/dsh-')) assert.equal(version, manifest.engines.dsh, pkg)
  }
})

test('every generated module has a linked source map for the checked-in source', () => {
  for (const file of readdirSync(new URL('../src/', import.meta.url)).filter(name => name.endsWith('.ts'))) {
    const js = file.replace(/\.ts$/, '.js')
    assert.ok(
      read('dist/' + js)
        .trimEnd()
        .endsWith('//# sourceMappingURL=' + js + '.map'),
      js,
    )
    const map = JSON.parse(read('dist/' + js + '.map'))
    assert.equal(map.version, 3)
    assert.ok(map.mappings.length > 0)
    assert.ok(map.sources.includes('../src/' + file))
    for (const [index, path] of map.sources.entries()) {
      assert.match(path, /^\.\.\/src\/[\w-]+\.ts$/)
      assert.equal(map.sourcesContent[index], read('dist/' + path), path)
    }
  }
})

test('client inject names the host client modules it reads', () => {
  // DSH silently skips unknown inject names, so a wrong entry never fails at
  // runtime. `@deepseek-ai/dsh-api-workspace-controller` is the client module
  // that provides the `workspaces` service; the `ui-workspace` package is not.
  assert.deepEqual([...manifest.dsh.client.inject].sort(), [
    '@deepseek-ai/dsh-api-workspace-controller',
    '@deepseek-ai/dsh-client-connection',
    '@deepseek-ai/dsh-client-ui-sidebar-browser',
  ])
})

test('package exposes its license, display metadata and icon', () => {
  assert.equal(manifest.license, 'MIT')
  assert.match(read('LICENSE'), /^MIT License/)
  assert.equal(manifest.exports['./icon'], './icon.svg')
  assert.equal(manifest.exports['./locale/*.json'], './locale/*.json')
  assert.ok(manifest.files.includes('icon.svg'))
  assert.ok(manifest.files.includes('locale/*.json'))
  assert.ok(manifest.files.includes('LICENSE'))
  assert.match(read('icon.svg'), /^<svg width="36" height="36" viewBox="0 0 36 36"/)
  for (const locale of ['en', 'zh']) {
    const meta = JSON.parse(read('locale/' + locale + '.json')).meta
    assert.equal(typeof meta.title, 'string')
    assert.equal(typeof meta.description, 'string')
  }
})

test('Discover points at the released npm package and the storefront images exist', () => {
  const index = JSON.parse(read('index.json'))
  assert.equal(index.format, 1)
  const [entry] = index.plugins
  assert.equal(entry.name, manifest.name)
  assert.equal(entry.homepage, manifest.homepage)
  assert.equal(entry.icon, manifest.icon.replace(/^\.\//, ''))
  // The working version may not have been published to npm yet.
  assert.ok(entry.versions.length)
  for (const release of entry.versions) {
    assert.match(release.version, /^\d+\.\d+\.\d+$/)
    const notes = read('releases/v' + release.version + '.md')
    assert.ok(notes.includes(manifest.name + '@' + release.version))
    assert.ok(notes.includes('Desktop ' + release.engines.dsh))
    assert.deepEqual(release.source, { type: 'npm', registry: manifest.publishConfig.registry })
  }
  const screenshots = JSON.parse(read('screenshots.json'))
  assert.ok(screenshots.length >= 1 && screenshots.length <= 8)
  for (const path of screenshots) {
    assert.match(path, /^media\/[\w-]+\.png$/)
    assert.equal(readFileSync(new URL('../' + path, import.meta.url)).toString('ascii', 1, 4), 'PNG')
  }
})

test('both guides link to the packaged reference for all thirteen tools', () => {
  for (const guide of ['README.md', 'README.en.md']) assert.ok(read(guide).includes('(docs/behavior.md#工具)'))
  assert.ok(manifest.files.includes('docs'))
  assert.ok(manifest.files.includes('CHANGELOG.md'))
  assert.ok(read('CHANGELOG.md').includes('## ' + manifest.version))
  assert.ok(!read('README.md').includes('3.5 秒'))
  const readme = read('docs/behavior.md')
  for (const name of [
    'open',
    'snapshot',
    'select',
    'hover',
    'click',
    'type',
    'press',
    'scroll',
    'wait',
    'back',
    'forward',
    'reload',
    'screenshot',
  ]) {
    assert.ok(readme.includes('| browser_' + name + ' |'), name)
  }
})

test('README installation and host requirements match the package manifest', () => {
  const lock = JSON.parse(read('package-lock.json'))
  assert.equal(lock.version, manifest.version)
  assert.equal(lock.packages[''].version, manifest.version)
  assert.deepEqual(lock.packages[''].engines, manifest.engines)
  assert.deepEqual(lock.packages[''].devDependencies, manifest.devDependencies)
  const readme = read('README.md')
  assert.ok(readme.includes('DSH Desktop ' + manifest.engines.dsh))
  assert.ok(readme.includes('@jialehao/dsh-built-in-browser@' + manifest.version))
  assert.ok(readme.includes('/releases/tag/v' + manifest.version))
  assert.ok(readme.includes('jialehao-dsh-built-in-browser-' + manifest.version + '.tgz'))
  const english = read('README.en.md')
  assert.ok(english.includes('DSH Desktop ' + manifest.engines.dsh))
  assert.ok(english.includes('jialehao-dsh-built-in-browser-' + manifest.version + '.tgz'))
  const release = read('releases/v' + manifest.version + '.md')
  for (const ext of ['tgz', 'zip']) assert.ok(release.includes('dsh-built-in-browser-' + manifest.version + '.' + ext))
})
