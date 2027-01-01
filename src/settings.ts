import type { Preferences } from './preferences.js'
import { ui } from './messages.js'

import type { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'

// Load the renderer's React instance lazily when the settings panel mounts.
export function registerSettings(slots: Pick<SlotRegistry, 'register' | 'inject'>, preferences: Preferences) {
  const name = 'plugins.bundle.config'
  slots.inject(name, () =>
    slots.register({ name, key: '@jialehao/dsh-built-in-browser' }, function Settings() {
      const { createElement: h, useId, useSyncExternalStore } = require('react') as typeof import('react')
      const { Switch } =
        require('@deepseek-ai/dsh-client-ui-primitives/client') as typeof import('@deepseek-ai/dsh-client-ui-primitives/client')
      const mode = useSyncExternalStore(preferences.subscribe, preferences.mode)
      const descriptionId = useId()
      const label = ui(
        '自动执行浏览器操作并发送网页内容',
        'Automatically perform browser actions and send page content',
      )
      return h(
        'section',
        null,
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 16, paddingBlock: 10 } },
          h(
            'div',
            { style: { flex: 1, minWidth: 0 } },
            h('div', { style: { fontSize: 14, fontWeight: 500 } }, label),
            h(
              'div',
              { id: descriptionId, style: { marginTop: 4, fontSize: 12, opacity: 0.65, lineHeight: 1.6 } },
              mode === 'temporary'
                ? ui(
                    '仅临时授权的会话已开启。关闭将清除本窗口的临时授权。',
                    'Only granted sessions are active. Turning this off clears all grants in this window. ',
                  )
                : '',
              ui(
                '开启后，浏览器会自动打开网页、输入、点击，并将页面正文和控件列表发送给模型。本机和内网页面需另行确认。仅在可信页面使用。',
                'Automatically opens pages, types, clicks and sends page text and controls to the model. Local and intranet pages require separate approval. Use only on trusted pages.',
              ),
            ),
          ),
          h(Switch, {
            checked: mode !== 'manual',
            label,
            describedBy: descriptionId,
            onChange: (next: boolean) => preferences.setDefault(next),
          }),
        ),
      )
    }),
  )
}
