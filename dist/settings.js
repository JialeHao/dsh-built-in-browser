export function registerSettings(slots, preferences) {
    const name = 'plugins.bundle.config';
    slots.inject(name, () => slots.register({ name, key: '@jialehao/dsh-built-in-browser' }, function Settings() {
        const { createElement: h, useId, useSyncExternalStore } = require('react');
        const { Switch } = require('@deepseek-ai/dsh-client-ui-primitives/client');
        const mode = useSyncExternalStore(preferences.subscribe, preferences.mode);
        const descriptionId = useId();
        return h('section', null, h('div', { style: { display: 'flex', alignItems: 'center', gap: 16, paddingBlock: 10 } }, h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { style: { fontSize: 14, fontWeight: 500 } }, '自动执行浏览器操作并发送网页内容'), h('div', { id: descriptionId, style: { marginTop: 4, fontSize: 12, opacity: 0.65, lineHeight: 1.6 } }, mode === 'temporary' ? '仅临时授权的会话已开启。关闭将清除本窗口的临时授权。' : '', '开启后，浏览器会自动打开网页、输入、点击，并将页面正文和元素列表发送给模型。仅在可信页面使用。')), h(Switch, {
            checked: mode !== 'manual',
            label: '自动执行浏览器操作并发送网页内容',
            describedBy: descriptionId,
            onChange: (next) => preferences.setDefault(next),
        })));
    }));
}
