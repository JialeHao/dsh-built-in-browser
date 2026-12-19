import type { Preferences } from './preferences.js'

// The desktop module loader supplies the same React instance as the host.
declare function require(id: 'react'): {
  createElement(tag: string, props: object | null, ...children: unknown[]): unknown
  useState<T>(initial: T): [T, (next: T) => void]
}

interface Slots {
  inject(name: string, register: () => unknown): unknown
  register(options: { name: string; key: string }, component: () => unknown): unknown
}

export function registerSettings(slots: Slots, preferences: Preferences) {
  const name = 'plugins.bundle.config'
  slots.inject(name, () => slots.register({ name, key: 'dsh-built-in-browser' }, function Settings() {
    const { createElement: h, useState } = require('react')
    const [automatic, setAutomatic] = useState(preferences.enabled())
    return h('section', null,
      h('label', { style: { display: 'block', marginBlock: 10 } },
        h('input', {
          type: 'checkbox',
          checked: automatic,
          onChange(event: { currentTarget: HTMLInputElement }) {
            const checked = event.currentTarget.checked
            preferences.setDefault(checked)
            setAutomatic(checked)
          },
        }), ' 自动执行浏览器操作并发送网页内容'),
      h('p', null, '开启后，浏览器会自动打开网页、输入、点击，并将页面正文和元素列表发送给模型。仅在可信页面使用。'),
      h('button', { type: 'button', onClick() {
        preferences.setDefault(false)
        setAutomatic(false)
      } }, '恢复逐次确认并清除本窗口临时授权'))
  }))
}
