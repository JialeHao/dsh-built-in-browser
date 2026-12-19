const prefix = 'dsh-built-in-browser.auto.';
export class Preferences {
    sessions = new Map();
    defaults = new Set();
    constructor() {
        for (const key of ['execute', 'send']) {
            try {
                if (localStorage.getItem(prefix + key) === 'true')
                    this.defaults.add(key);
            }
            catch {
                // Storage may be disabled in an isolated desktop profile.
            }
        }
    }
    enabled(key, session) {
        return this.defaults.has(key) || Boolean(session && this.sessions.get(session)?.has(key));
    }
    allowSession(session) {
        this.sessions.set(session, new Set(['execute', 'send']));
    }
    setDefault(key, value) {
        if (value)
            this.defaults.add(key);
        else
            this.defaults.delete(key);
        for (const permissions of this.sessions.values())
            permissions.delete(key);
        try {
            localStorage.setItem(prefix + key, String(value));
        }
        catch {
            // Retain the selected mode in this renderer until it closes.
        }
    }
    reset() {
        this.sessions.clear();
        this.setDefault('execute', false);
        this.setDefault('send', false);
    }
}
export function needsReview(key, text) {
    if (key === 'send') {
        return /(?:bearer\s+\S+|sk-[\w-]{16,}|(?:密码|验证码|password|token|api[_ -]?key)\s*[:：=]\s*\S+)/i.test(text);
    }
    return /付款|支付|购买|下单|删除|发送|发布|转账|授权|密码|验证码|\b(pay|purchase|buy|delete|send|publish|transfer|password|authorize|checkout)\b/i.test(text);
}
