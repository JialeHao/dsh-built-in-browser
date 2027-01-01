// DSH keeps the host document language in sync with its locale setting.
// Host-side tools have no document and keep the Chinese fallback.
export function ui(zh, en) {
    return typeof document !== 'undefined' && /^en(?:-|$)/i.test(document.documentElement.lang) ? en : zh;
}
// Only errors constructed here with fixed guidance may pass through to the model.
export class BrowserError extends Error {
    constructor(zh, en) {
        super(ui(zh, en));
    }
}
//# sourceMappingURL=messages.js.map