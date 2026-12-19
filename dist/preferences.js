const prefix = 'dsh-built-in-browser.auto.';
const setting = prefix + 'enabled';
export class Preferences {
    sessions = new Set();
    automatic = true;
    listeners = new Set();
    subscribe = (listener) => {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    };
    mode = () => this.automatic ? 'automatic' : this.sessions.size ? 'temporary' : 'manual';
    constructor() {
        try {
            const current = localStorage.getItem(setting);
            if (current !== null) {
                this.automatic = current === 'true';
                return;
            }
            // Preserve explicit opt-outs and avoid expanding partial legacy grants.
            const legacy = ['execute', 'send'].map(key => localStorage.getItem(prefix + key));
            if (legacy.some(value => value !== null)) {
                this.automatic = legacy.every(value => value === 'true');
            }
        }
        catch {
            // Use the built-in default when desktop storage is unavailable.
        }
    }
    enabled(session) {
        return this.automatic || (session !== undefined && this.sessions.has(session));
    }
    allowSession(session) {
        this.sessions.add(session);
        this.listeners.forEach(listener => listener());
    }
    setDefault(value) {
        this.automatic = value;
        this.sessions.clear();
        this.listeners.forEach(listener => listener());
        try {
            localStorage.setItem(setting, String(value));
        }
        catch {
            // Keep the selected mode in this renderer until it closes.
        }
    }
}
export function needsReview(key, text) {
    if (key === 'send') {
        return /(?:bearer\s+\S+|sk-[\w-]{16,}|(?:密码|验证码|password|token|api[_ -]?key)\s*[:：=]\s*\S+)/i.test(text);
    }
    return /付款|支付|购买|下单|删除|发送|发布|转账|授权|密码|验证码|\b(pay|purchase|buy|delete|send|publish|transfer|password|authorize|checkout)\b/i.test(text);
}
