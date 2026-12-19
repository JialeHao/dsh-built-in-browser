export function registerSettings(slots, preferences) {
    const name = 'plugins.bundle.config';
    slots.inject(name, () => slots.register({ name, key: 'dsh-built-in-browser' }, function Settings() {
        const { createElement: h, useState } = require('react');
        const [revision, refresh] = useState(0);
        function toggle(key, title) {
            return h('label', { style: { display: 'block', marginBlock: 10 } }, h('input', {
                type: 'checkbox',
                checked: preferences.enabled(key),
                onChange(event) {
                    preferences.setDefault(key, event.currentTarget.checked);
                    refresh(revision + 1);
                },
            }), ' ' + title);
        }
        return h('section', null, h('strong', null, '浏览器自动化 · 所有会话默认设置'), toggle('execute', '自动执行打开网页、输入和点击'), toggle('send', '自动将网页正文和元素列表发送给模型'), h('p', null, '自动发送可能包含私密页面内容。仅在可信页面使用。'), h('button', { type: 'button', onClick() {
                preferences.reset();
                refresh(revision + 1);
            } }, '恢复逐次确认（包括本窗口临时授权）'));
    }));
}
