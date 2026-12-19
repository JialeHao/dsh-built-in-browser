export function validate(action) {
    if (action.kind === 'open') {
        const url = new URL(action.url);
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
            url.href.length > 4096)
            throw new Error('只允许无凭据的 HTTP(S) 网址');
        return { kind: 'open', url: url.href };
    }
    if (!['click', 'type'].includes(action.kind) || !/^e[1-9]\d{0,2}$/.test(action.ref)) {
        throw new Error('请使用最新快照中的元素编号');
    }
    if (action.kind === 'type' && (typeof action.text !== 'string' || action.text.length > 1000)) {
        throw new Error('输入内容过长');
    }
    return action;
}
// Runs inside the guest. Keep this function self-contained and pass data as JSON.
function page(request) {
    const selector = 'a[href],button,input,textarea,[role="button"]';
    const controls = [...document.querySelectorAll(selector)].filter(element => {
        if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
            element.closest('[inert],[hidden],[aria-disabled=true]') || element.matches(':disabled'))
            return false;
        if (element instanceof HTMLInputElement && !['text', 'search', 'button', 'submit'].includes(element.type))
            return false;
        if (element instanceof HTMLAnchorElement && !/^https?:$/.test(element.protocol))
            return false;
        return !element.matches('[autocomplete*="password"],[autocomplete="one-time-code"],[autocomplete^="cc-"]');
    }).slice(0, 100);
    const items = controls.map((element, index) => {
        const label = element.getAttribute('aria-label') || element.getAttribute('placeholder') ||
            element.innerText || (element.matches('input[type=submit],input[type=button]') ? element.getAttribute('value') : '') || element.id;
        const name = (label || '').replace(/\s+/g, ' ').slice(0, 100);
        const key = JSON.stringify([performance.timeOrigin, location.href, index, element.tagName,
            element.id, element.getAttribute('type'), element.getAttribute('href'), name]);
        return { key, label: element.tagName.toLowerCase() + ' ' + name };
    });
    if (!request)
        return { items, text: document.body?.innerText.slice(0, 8000) ?? '' };
    const index = items.findIndex(item => item.key === request.key);
    const element = controls[index];
    if (!element)
        return false;
    if (request.action.kind === 'click') {
        element.click();
        return true;
    }
    if (!(element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement &&
        ['text', 'search'].includes(element.type)) || element.readOnly)
        return false;
    const proto = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, request.action.text);
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
}
const references = new WeakMap();
export async function inspect(view) {
    references.delete(view);
    const data = await view.executeJavaScript('(' + page.toString() + ')()');
    if (typeof data.text !== 'string' || !Array.isArray(data.items))
        throw new Error('快照异常');
    const items = [];
    let listing = '';
    for (const item of data.items.slice(0, 100)) {
        if (typeof item.label !== 'string' || typeof item.key !== 'string')
            throw new Error('元素格式异常');
        const line = '[e' + (items.length + 1) + '] ' + item.label + '\n';
        if (listing.length + line.length > 4500)
            break;
        listing += line;
        items.push(item);
    }
    return {
        text: (listing + data.text).slice(0, 8000),
        accept() { references.set(view, items); },
    };
}
export function prepare(view, action) {
    const valid = validate(action);
    if (valid.kind === 'open') {
        return { prompt: '打开 ' + valid.url, run: async () => {
                references.delete(view);
                await view.loadURL(valid.url);
            } };
    }
    const items = references.get(view);
    const item = items?.[Number(valid.ref.slice(1)) - 1];
    if (!item)
        throw new Error('快照已失效');
    return {
        prompt: (valid.kind === 'click' ? '点击 ' : '填写 ' + JSON.stringify(valid.text) + ' 到 ') +
            valid.ref + ' ' + item.label + '\n' + new URL(view.getURL()).origin,
        run: async () => {
            if (references.get(view) !== items)
                throw new Error('快照已失效');
            if (valid.kind === 'click')
                references.delete(view);
            const args = JSON.stringify({ key: item.key, action: valid });
            if (await view.executeJavaScript('(' + page.toString() + ')(' + args + ')') !== true) {
                throw new Error('元素已变化或不可操作');
            }
        },
    };
}
