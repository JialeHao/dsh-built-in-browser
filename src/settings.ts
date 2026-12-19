import type { Preferences } from './preferences.js'

// The desktop module loader supplies the same React instance as the host.
declare function require(id: 'react'): {
  createElement(tag: string, props: object | null, ...children: unknown[]): unknown
  useSyncExternalStore<T>(subscribe: Preferences['subscribe'], snapshot: () => T): T
}

interface Slots {
  inject(name: string, register: () => unknown): unknown
  register(options: { name: string; key: string }, component: () => unknown): unknown
}

export function registerSettings(slots: Slots, preferences: Preferences) {
  const name = 'plugins.bundle.config'
  slots.inject(name, () => slots.register({ name, key: '@jialehao/dsh-built-in-browser' }, function Settings() {
    const { createElement: h, useSyncExternalStore } = require('react')
    const mode = useSyncExternalStore(preferences.subscribe, preferences.mode)
    return h('section', null,
      h('style', null, `
        input.dsh-browser-switch {
          appearance: none;
          box-sizing: border-box;
          flex: none;
          width: 36px;
          height: 20px;
          margin: 0;
          padding: 2px;
          border: 0;
          border-radius: 10px;
          color: inherit;
          background: color-mix(in srgb, currentColor 22%, transparent);
          cursor: pointer;
        }
        input.dsh-browser-switch:checked { background: currentColor; }
        input.dsh-browser-switch::before {
          content: "";
          display: block;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: white;
        }
        input.dsh-browser-switch:checked::before {
          transform: translateX(16px);
          background: light-dark(white, #101114);
        }
        input.dsh-browser-switch:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
        @media (prefers-reduced-motion: no-preference) {
          input.dsh-browser-switch::before { transition: transform 150ms ease; }
        }
      `),
      h('label', { style: { display: 'flex', alignItems: 'center', gap: 16, cursor: 'pointer', paddingBlock: 10 } },
        h('span', { style: { flex: 1, fontSize: 14, fontWeight: 500 } },
          '自动执行浏览器操作并发送网页内容',
          h('span', { style: { display: 'block', marginTop: 4, fontSize: 12, fontWeight: 400, opacity: 0.65, lineHeight: 1.6 } },
            mode === 'temporary' ? '仅临时授权的会话已开启。关闭将清除本窗口的临时授权。' : '',
            '开启后，浏览器会自动打开网页、输入、点击，并将页面正文和元素列表发送给模型。仅在可信页面使用。')),
        h('input', {
          className: 'dsh-browser-switch',
          type: 'checkbox',
          role: 'switch',
          checked: mode !== 'manual',
          onChange(event: { currentTarget: HTMLInputElement }) {
            preferences.setDefault(event.currentTarget.checked)
          },
        })))
  }))
}
