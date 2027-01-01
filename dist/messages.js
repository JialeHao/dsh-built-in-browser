// The desktop shell sets this on its own document. Never consult the guest language.
export function language() {
    return typeof document !== 'undefined' && /^en(?:-|$)/i.test(document.documentElement.lang) ? 'en' : 'zh';
}
export function ui(zh, en) {
    return language() === 'en' ? en : zh;
}
// The host can reject invalid arguments before any desktop client has polled.
export function hostText(locale, zh, en) {
    return locale === 'en' ? en : locale === 'zh' ? zh : zh + '\n' + en;
}
// Only errors constructed here with fixed guidance may pass through to the model.
export class BrowserError extends Error {
    zh;
    en;
    constructor(zh, en) {
        super(ui(zh, en));
        this.zh = zh;
        this.en = en;
    }
}
//# sourceMappingURL=messages.js.map