import { redact, snapshotExcerpt } from './preferences.js';
import { BrowserError, language, ui } from './messages.js';
import { isMainFrameNavigation } from './sidebar.js';
export function validateURL(value) {
    const invalid = () => new BrowserError('请提供不含凭据的有效 HTTP(S) 网址', 'Provide a valid HTTP(S) URL without credentials.');
    if (typeof value !== 'string' || value.length > 4096)
        throw invalid();
    let url;
    try {
        url = new URL(value);
    }
    catch {
        throw invalid();
    }
    if (!['http:', 'https:'].includes(url.protocol) ||
        url.username ||
        url.password ||
        redact(url.href) !== url.href ||
        url.href.length > 4096)
        throw invalid();
    return url.href;
}
export function validate(action) {
    switch (action.kind) {
        case 'open':
            return { kind: 'open', url: validateURL(action.url) };
        case 'back':
        case 'forward':
        case 'reload':
        case 'screenshot':
            return action;
        case 'scroll':
            if (!Number.isInteger(action.pixels) || !action.pixels || Math.abs(action.pixels) > 5000)
                throw new BrowserError('滚动距离须为非零整数，最多 5000 像素', 'Scroll by a nonzero integer up to 5000 pixels.');
            return action;
        case 'wait':
            if (!Number.isInteger(action.ms) || action.ms < 1 || action.ms > 15000)
                throw new BrowserError('等待时间须为 1 至 15000 毫秒的整数', 'Wait for 1 to 15000 milliseconds.');
            return action;
        case 'press':
            if (!['Enter', 'Escape', 'ArrowUp', 'ArrowDown'].includes(action.key))
                throw new BrowserError('不支持该按键', 'Unsupported key.');
            break;
    }
    if (!('ref' in action) ||
        !['click', 'type', 'press', 'select', 'hover'].includes(action.kind) ||
        typeof action.ref !== 'string' ||
        !/^e[1-9]\d{0,14}$/.test(action.ref)) {
        throw new BrowserError('请使用最新快照中的元素编号', 'Use a control ID from the latest snapshot.');
    }
    if (action.kind === 'select' &&
        (typeof action.option !== 'string' || !action.option.trim() || action.option.length > 100))
        throw new BrowserError('请指定唯一的下拉选项文字', 'Specify a unique option by its label.');
    if (action.kind === 'type' &&
        (typeof action.text !== 'string' || redact(action.text) !== action.text || action.text.length > 1000)) {
        throw new BrowserError('请只填写不超过 1000 字符的非敏感内容', 'Enter non-sensitive text up to 1000 characters.');
    }
    return action;
}
function privateRange(a, b) {
    return (a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        a >= 224);
}
/**
 * Whether a URL points at the user's own machine or network. Such pages are reached
 * with the user's own sessions and services, so the renderer confirms every operation
 * and text send unless the user trusts the session.
 */
export function isPrivateHost(url) {
    let host;
    try {
        host = new URL(url).hostname;
    }
    catch {
        return true;
    }
    // WHATWG normalises odd IPv4 spellings (127.1, 0x7f.0.0.1, 2130706433) for us.
    if (host.startsWith('[')) {
        const ip = host.slice(1, -1);
        const mapped = /^::ffff:([0-9a-f]{1,4}):[0-9a-f]{1,4}$/.exec(ip);
        if (mapped) {
            const high = parseInt(mapped[1], 16);
            return privateRange(high >> 8, high & 255);
        }
        return ip.startsWith('::') || /^(?:f[cd][0-9a-f]{2}|fe[89ab][0-9a-f]|ff[0-9a-f]{2}):/.test(ip);
    }
    const name = host.replace(/\.+$/, '');
    if (!name.includes('.') || /(?:^|\.)(?:localhost|local|lan|internal|home\.arpa)$/.test(name))
        return true;
    const v4 = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(name);
    return !!v4 && privateRange(Number(v4[1]), Number(v4[2]));
}
// Runs inside the guest. Keep this function self-contained and pass data as JSON.
function page(english, request) {
    const visible = (el) => !el.closest('[hidden],[inert]') && el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    // biome-ignore lint/performance/useDomNodeTextContent: textContent would expose hidden descendants and script text.
    const renderedText = (el) => (el && visible(el) ? el.innerText : '');
    // Only use the direct text of an already-visible, plain leaf. Nested controls
    // can contain hidden descendants, scripts and styles that must stay out.
    const controlText = (el) => {
        if (el.matches('input,textarea,select,[contenteditable]'))
            return '';
        return !el.childElementCount && el.matches('a,button,summary,label') ? el.textContent : renderedText(el);
    };
    const credentials = 'input[type=password],input[autocomplete~="one-time-code" i],input[name*="captcha" i]';
    const widgets = '.g-recaptcha,.h-captcha,.cf-turnstile,iframe[src*="captcha" i],iframe[src*="challenges.cloudflare.com" i]';
    const challenge = [...document.querySelectorAll(credentials)].some(visible) ||
        [...document.querySelectorAll(widgets)].some(el => visible(el) && !el.closest('.grecaptcha-badge,[data-size="invisible"]'));
    if (challenge)
        return { blocked: true };
    const roles = ['button', 'tab', 'option', 'menuitem', 'link', 'checkbox', 'radio'];
    const selector = [
        'a[href]',
        'button',
        'input',
        'select',
        'textarea',
        'summary',
        'label[for]',
        '[contenteditable=""]',
        '[contenteditable="true"]',
        '[contenteditable="plaintext-only"]',
        ...roles.map(role => '[role="' + role + '"]'),
    ].join(',');
    const eligible = (element) => {
        if (!(element instanceof HTMLElement) ||
            !visible(element) ||
            element.closest('[aria-disabled=true],[aria-hidden=true]') ||
            element.matches(':disabled,iframe,object,embed'))
            return false;
        // A label (or a control nested inside it) may activate a hidden file input.
        const label = element.closest('label');
        if (label && label.control !== element) {
            const control = label.control;
            if (!control?.matches('input[type=checkbox],input[type=radio]') ||
                control.matches(':disabled') ||
                control.closest('[inert],[aria-disabled=true]'))
                return false;
        }
        if (element instanceof HTMLInputElement &&
            !['text', 'search', 'button', 'submit', 'checkbox', 'radio'].includes(element.type))
            return false;
        const link = element.closest('a[href]');
        if (link &&
            (!(link instanceof HTMLAnchorElement) || !/^https?:$/.test(link.protocol) || link.username || link.password))
            return false;
        if (element instanceof HTMLSelectElement && element.multiple)
            return false;
        return !element.matches('[autocomplete*="password" i],[autocomplete~="one-time-code" i],[autocomplete*="cc-" i]');
    };
    const main = [...document.querySelectorAll('main,[role=main]')].find(visible);
    const controls = [];
    for (const root of main ? [main, document] : [document]) {
        if (controls.length >= 100)
            break;
        for (const element of root.querySelectorAll(selector)) {
            if (root === document && main?.contains(element) && main !== element)
                continue;
            if (eligible(element))
                controls.push(element);
            if (controls.length >= 100)
                break;
        }
    }
    const slot = Symbol.for('dsh-built-in-browser.snapshot');
    const scope = window;
    // Keep the latest bounded set of DOM wrappers alive across guest GC.
    // A WeakRef can disappear even while the underlying node remains attached.
    const previous = scope[slot];
    const id = request ? previous?.id : crypto.getRandomValues(new Uint32Array(4)).join('-');
    const describe = (element, index) => {
        const role = element.getAttribute('role') || '';
        const link = element.closest('a[href]');
        const associated = element.closest('label')?.control;
        const label = element.getAttribute('aria-label') ||
            element.getAttribute('placeholder') ||
            controlText(element) ||
            (element.matches('input[type=submit],input[type=button]') ? element.getAttribute('value') : '') ||
            (element instanceof HTMLInputElement ? renderedText(element.labels?.[0]) : '') ||
            element.id;
        const checked = element instanceof HTMLInputElement && ['checkbox', 'radio'].includes(element.type)
            ? String(element.checked)
            : (element.getAttribute('aria-checked') ?? element.getAttribute('aria-selected'));
        const state = element instanceof HTMLSelectElement
            ? (english ? ' Options ' : ' 选项 ') +
                Array.from({ length: Math.min(element.options.length, 30) }, (_, i) => {
                    const o = element.options[i];
                    return (o.selected ? '✓' : '') + (o.matches(':disabled') ? (english ? 'Disabled ' : '禁用 ') : '') + o.label;
                }).join(' / ')
            : checked === 'true'
                ? english
                    ? ' Selected'
                    : ' 已选'
                : checked === 'false'
                    ? english
                        ? ' Unselected'
                        : ' 未选'
                    : '';
        // Include bounded context beyond the display limits so the client can mask
        // credentials spanning a cutoff. No raw guest text goes directly to RPC.
        const name = ((element instanceof HTMLSelectElement ? element.getAttribute('aria-label') || element.id : label || '') + state)
            .replace(/\s+/g, ' ')
            .slice(0, 500 + 512);
        const key = JSON.stringify([
            id,
            performance.timeOrigin,
            location.href,
            index,
            element.tagName,
            element.id,
            element.getAttribute('type'),
            role,
            link?.href,
            associated?.id,
            checked,
            name,
        ]);
        const kind = roles.includes(role) ? role : element.tagName.toLowerCase();
        return { key, label: kind + ' ' + name, destination: link?.origin };
    };
    const items = controls.map(describe);
    const text = renderedText(document.body).slice(0, 8000 + 512);
    // Compare visible text without keeping a second copy of the page between calls.
    let hash = 0;
    for (let i = 0; i < text.length; i++)
        hash = (Math.imul(hash, 31) + text.charCodeAt(i)) | 0;
    const signature = JSON.stringify([hash, items]);
    if (!request) {
        if (!id)
            return false;
        scope[slot] = { nodes: controls, signature, id };
        const content = renderedText(main).trim();
        const busy = main?.matches('[aria-busy=true]') ||
            /^(loading|加载中|正在加载)[.… ]*$/i.test(content || text.trim()) ||
            (!text.trim() && !items.length);
        return {
            items: items.map(({ label, destination }, index) => ({ label, destination, key: id + ':' + index })),
            text: (content || text).slice(0, 8000 + 512),
            busy,
        };
    }
    if (!previous || previous.signature !== signature || controls.some((node, i) => previous.nodes[i] !== node))
        return false;
    const index = items.findIndex((_, i) => id + ':' + i === request.key);
    const element = controls[index];
    if (!element)
        return false;
    if (request.action.kind === 'hover') {
        delete scope[slot];
        for (const type of ['mouseover', 'mouseenter'])
            element.dispatchEvent(new MouseEvent(type, { bubbles: type === 'mouseover' }));
        return true;
    }
    if (request.action.kind === 'select') {
        if (!(element instanceof HTMLSelectElement))
            return false;
        const option = request.action.option;
        const matches = [...element.options].filter(o => o.label === option);
        if (matches.length !== 1 || matches[0].matches(':disabled') || matches[0].index >= 30)
            return false;
        delete scope[slot];
        element.selectedIndex = matches[0].index;
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
    }
    if (request.action.kind === 'click') {
        delete scope[slot];
        const rect = element.getBoundingClientRect();
        const mouse = {
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window,
            button: 0,
            clientX: rect.left + rect.width / 2,
            clientY: rect.top + rect.height / 2,
            detail: 1,
        };
        const pointer = { ...mouse, pointerId: 1, pointerType: 'mouse', isPrimary: true };
        // Some menus open on pointerdown. Never activate a replacement or a changed target.
        const unchanged = () => element.isConnected && eligible(element) && describe(element, index).key === items[index].key;
        const compat = element.dispatchEvent(new PointerEvent('pointerdown', { ...pointer, buttons: 1 }));
        if (compat && unchanged())
            element.dispatchEvent(new MouseEvent('mousedown', { ...mouse, buttons: 1 }));
        if (unchanged())
            element.dispatchEvent(new PointerEvent('pointerup', pointer));
        if (compat && unchanged())
            element.dispatchEvent(new MouseEvent('mouseup', mouse));
        if (unchanged())
            element.dispatchEvent(new PointerEvent('click', pointer));
        return true;
    }
    if (!(element instanceof HTMLTextAreaElement ||
        (element instanceof HTMLInputElement && ['text', 'search'].includes(element.type))) ||
        element.readOnly)
        return false;
    if (request.action.kind === 'press') {
        delete scope[slot];
        const key = request.action.key;
        element.focus();
        if (document.activeElement !== element || !element.isConnected)
            return false;
        for (const type of ['keydown', 'keyup']) {
            element.dispatchEvent(new KeyboardEvent(type, { key, code: key, bubbles: true, cancelable: true }));
        }
        return true;
    }
    const proto = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setValue = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (!setValue)
        return false;
    setValue.call(element, request.action.text);
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
}
const guestSource = '(' + page.toString() + ')(';
function pageScript(request) {
    return guestSource + (language() === 'en') + (request ? ',' + JSON.stringify(request) : '') + ')';
}
export function invalidate(view) {
    references.delete(view);
}
const references = new WeakMap();
const watched = new WeakSet();
let sequence = 0;
export async function inspect(view, scope = '', lifetime) {
    references.delete(view);
    const data = (await view.executeJavaScript(pageScript()));
    if (data.blocked)
        throw new BrowserError('请在右侧栏手动完成登录或验证，再重新读取快照', 'Complete sign-in or verification in the sidebar, then take a new snapshot.');
    if (typeof data.text !== 'string' || !Array.isArray(data.items))
        throw new BrowserError('快照异常，请重新读取', 'Invalid snapshot. Take a new one.');
    const items = new Map();
    let listing = '';
    for (const item of data.items.slice(0, 100)) {
        if (typeof item.label !== 'string' || typeof item.key !== 'string')
            throw new BrowserError('元素格式异常，请重新读取快照', 'Invalid control data. Take a new snapshot.');
        const ref = 'e' + ++sequence;
        const label = snapshotExcerpt(item.label, 500);
        const line = '[' + ref + '] ' + label + '\n';
        if (listing.length + line.length > 4500)
            break;
        listing += line;
        const destination = typeof item.destination === 'string' && isPrivateHost(item.destination)
            ? new URL(item.destination).origin
            : undefined;
        items.set(ref, { key: item.key, label, destination });
    }
    return {
        busy: data.busy,
        text: listing + snapshotExcerpt(data.text, 8000 - listing.length),
        accept() {
            if (lifetime?.aborted)
                return;
            references.set(view, { scope, items, filled: new Set() });
            if (lifetime && !watched.has(view)) {
                watched.add(view);
                const clear = () => references.delete(view);
                const clearOnNavigation = (event) => {
                    if (isMainFrameNavigation(event))
                        clear();
                };
                const events = [
                    ['did-start-navigation', clearOnNavigation],
                    ['did-navigate-in-page', clearOnNavigation],
                    ['render-process-gone', clear],
                ];
                const dispose = () => {
                    clear();
                    watched.delete(view);
                    lifetime.removeEventListener('abort', dispose);
                    view.removeEventListener('destroyed', dispose);
                    for (const [event, listener] of events)
                        view.removeEventListener(event, listener);
                };
                lifetime.addEventListener('abort', dispose, { once: true });
                view.addEventListener('destroyed', dispose);
                for (const [event, listener] of events)
                    view.addEventListener(event, listener);
            }
        },
    };
}
export async function readReady(view, scope, lifetime, signal, current) {
    for (const delay of [0, 500, 1500]) {
        signal.throwIfAborted();
        if (delay)
            await new Promise((resolve, reject) => {
                const abort = () => {
                    clearTimeout(timer);
                    reject(signal.reason);
                };
                const timer = setTimeout(() => {
                    signal.removeEventListener('abort', abort);
                    resolve();
                }, delay);
                signal.addEventListener('abort', abort, { once: true });
            });
        signal.throwIfAborted();
        if (!current())
            throw new BrowserError('页面已变化，请重新读取快照', 'Page changed. Take a new snapshot.');
        const result = await inspect(view, scope, lifetime);
        signal.throwIfAborted();
        if (!result.busy)
            return result;
    }
    throw new BrowserError('页面仍在加载，请稍后重新读取快照，勿重复提交', 'Page still loading. Take another snapshot later without resubmitting.');
}
function expired() {
    return new BrowserError('快照已失效，请重新读取并使用新编号', 'Snapshot expired. Take a new snapshot and use the new ID.');
}
export function prepare(view, action, scope = '', signal = new AbortController().signal) {
    const origin = new URL(view.getURL()).origin;
    const valid = validate(action);
    if (valid.kind === 'open') {
        return {
            prompt: ui('打开 ', 'Open ') +
                valid.url +
                ui('\n将替换当前网页，未保存的内容可能丢失。', '\nThis replaces the current page. Unsaved changes may be lost.'),
            run: async () => {
                signal.throwIfAborted();
                references.delete(view);
                await view.loadURL(valid.url);
            },
        };
    }
    if (!('ref' in valid)) {
        const labels = {
            back: ui('后退', 'Back'),
            forward: ui('前进', 'Forward'),
            reload: ui('刷新', 'Reload'),
            screenshot: ui('截取可见区域，仅在本地预览，可保存图片', 'Capture the visible area for local preview and optional saving'),
            scroll: valid.kind === 'scroll' ? ui('垂直滚动 ' + valid.pixels + ' 像素', 'Scroll ' + valid.pixels + ' pixels') : '',
            wait: valid.kind === 'wait' ? ui('等待 ' + valid.ms + ' 毫秒', 'Wait ' + valid.ms + ' ms') : '',
        };
        return {
            prompt: labels[valid.kind] + '\n' + origin,
            run: async () => {
                signal.throwIfAborted();
                switch (valid.kind) {
                    case 'wait':
                        await new Promise((resolve, reject) => {
                            const timer = setTimeout(resolve, valid.ms);
                            signal.addEventListener('abort', () => {
                                clearTimeout(timer);
                                reject(signal.reason);
                            }, { once: true });
                        });
                        return;
                    case 'scroll':
                        await view.executeJavaScript('window.scrollBy({behavior:"instant",top:' + valid.pixels + '})');
                        return;
                    case 'screenshot': {
                        const image = await view.capturePage();
                        signal.throwIfAborted();
                        if (image.isEmpty())
                            throw new BrowserError('截图为空，请确认网页已加载', 'Empty screenshot. Check that the page has loaded.');
                        return image.toDataURL();
                    }
                    case 'back':
                        if (!view.canGoBack())
                            throw new BrowserError('没有上一页', 'No previous page.');
                        references.delete(view);
                        await view.executeJavaScript('window.history.back()');
                        return;
                    case 'forward':
                        if (!view.canGoForward())
                            throw new BrowserError('没有下一页', 'No next page.');
                        references.delete(view);
                        await view.executeJavaScript('window.history.forward()');
                        return;
                    case 'reload':
                        references.delete(view);
                        view.reload();
                }
            },
        };
    }
    const items = references.get(view);
    const item = items?.scope === scope && items.items.get(valid.ref);
    if (!item)
        throw expired();
    const destination = valid.kind === 'click' ? item.destination : undefined;
    return {
        destination,
        prompt: elementPrompt(valid) +
            valid.ref +
            ' ' +
            item.label +
            '\n' +
            origin +
            (destination ? ui('\n链接目标 ', '\nLink target ') + destination : ''),
        run: async () => {
            signal.throwIfAborted();
            if (references.get(view) !== items || (valid.kind === 'type' && items.filled.has(valid.ref)))
                throw expired();
            if (valid.kind === 'type')
                items.filled.add(valid.ref);
            else
                references.delete(view);
            if ((await view.executeJavaScript(pageScript({ key: item.key, action: valid }))) !== true) {
                references.delete(view);
                throw new BrowserError('网页或元素已变化或不可操作，请重新读取快照并核对结果', 'Page or control changed or is unavailable. Take a new snapshot to check the result.');
            }
        },
    };
}
function elementPrompt(action) {
    switch (action.kind) {
        case 'select':
            return ui('选择 ', 'Select ') + JSON.stringify(action.option) + ui(' 于 ', ' in ');
        case 'hover':
            return ui('悬停 ', 'Hover over ');
        case 'click':
            return ui('点击 ', 'Click ');
        case 'press':
            return ui('按下 ', 'Press ') + action.key + ui(' 于 ', ' in ');
        case 'type':
            return ui('填写 ', 'Type ') + JSON.stringify(action.text) + ui(' 到 ', ' in ');
    }
}
//# sourceMappingURL=actions.js.map