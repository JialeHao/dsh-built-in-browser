import { build } from 'esbuild'
import manifest from './package.json' with { type: 'json' }

await build({
  entryPoints: ['src/client.ts'],
  outfile: 'dist/client.js',
  bundle: true,
  sourcemap: 'linked',
  external: ['react', '@deepseek-ai/dsh-client-ui-primitives/client'],
  format: 'cjs',
  banner: {
    js: `window.__ModuleLoader__.load({ id: ${JSON.stringify(manifest.name)}, factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;`,
  },
  footer: { js: 'return module.exports; } });' },
})
