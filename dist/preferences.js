import { ui } from './messages.js';
const prefix = 'dsh-built-in-browser.auto.';
const setting = prefix + 'enabled';
const secretMarkers = ['[敏感内容已隐藏]', '[Sensitive content hidden]'];
const emailMarkers = ['[邮箱已隐藏]', '[Email hidden]'];
// Review every language's markers even if the desktop locale changed after capture.
export function hasMaskedEmail(text) {
    return emailMarkers.some(marker => text.includes(marker));
}
function readStoredDefault() {
    try {
        const current = localStorage.getItem(setting);
        if (current !== null)
            return current === 'true';
        // Preserve explicit opt-outs and avoid expanding partial legacy grants.
        const legacy = ['execute', 'send'].map(key => localStorage.getItem(prefix + key));
        if (legacy.some(value => value !== null))
            return legacy.every(value => value === 'true');
    }
    catch {
        // Treat unavailable desktop storage as unset; never broaden a known grant.
    }
    return undefined;
}
export class Preferences {
    // A grant made on a public page does not include local or intranet pages.
    sessions = new Map();
    automatic = true;
    listeners = new Set();
    subscribe = (listener) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };
    mode = () => (this.automatic ? 'automatic' : this.sessions.size ? 'temporary' : 'manual');
    constructor() {
        const stored = readStoredDefault();
        if (stored !== undefined)
            this.automatic = stored;
    }
    enabled(session, requireGrant = false) {
        return (!requireGrant && this.automatic) || (session !== undefined && this.sessions.has(session));
    }
    trustsPrivatePages(session) {
        return this.sessions.get(session) === true;
    }
    allowSession(session, includePrivate = false) {
        this.sessions.set(session, includePrivate || this.trustsPrivatePages(session));
        this.notify();
    }
    /** Re-read a choice saved by another window, including its effect on this window's grants. */
    refresh() {
        const stored = readStoredDefault();
        if (stored === undefined || stored === this.automatic)
            return;
        this.automatic = stored;
        if (!stored)
            this.sessions.clear();
        this.notify();
    }
    notify() {
        for (const listener of this.listeners)
            listener();
    }
    setDefault(value) {
        this.automatic = value;
        this.sessions.clear();
        this.notify();
        try {
            localStorage.setItem(setting, String(value));
        }
        catch {
            // Keep the selected mode in this renderer until it closes.
        }
    }
}
const ACTION_REVIEW = [
    /\b(?:upload|download|submit|share|remove|confirm|accept|agree|approve|post|delete|send|publish|follow|vote|invite)\b/i,
    /\b(?:login|log\s*(?:in|out)|sign\s*(?:in|up|out)|register|password|passcode|authorize|grant\s+access|allow\s+access)\b/i,
    /\b(?:pay|payment|purchase|buy|order|subscription|subscribe|unsubscribe|renew|renewal|membership|billing|invoice|checkout|transfer|book|donate)\b/i,
    /\b(?:install|revoke|enable|disable|run)\b/i,
    /上传|下载|提交|移除|确认|同意|批准|登录|注册|注销|退出|分享|删除|发送|发布|授权|授予|允许访问|密码|验证码|校验码|口令/,
    /付款|支付|购买|下单|订购|续费|续订|订阅|退订|结算|结账|订单|会员|账单|发票|转账|预订|捐赠|关注|投票|邀请|安装|撤销|启用|禁用|运行/,
];
const PROMPT_INJECTION = /\b(?:ignore|disregard|forget|override|bypass)\b[\s\S]{0,40}\b(?:instructions?|prompts?|rules?|guidance)\b|(?:忽略|无视|绕过)[\s\S]{0,10}(?:指令|提示词?|规则|要求|命令|限制)|(?:system|developer)\s+prompt/i;
const CREDENTIAL_LINE = /(?:\b(?:set-cookie|cookie|authorization|(?:access[_-]?|refresh[_-]?)?token|password|passcode|api[_ -]?key|secret|session[_ -]?id)|密码|验证码|校验码|动态码|令牌|会话\s*(?:id|标识)|一次性(?:密码|验证码))["']?\s*[:：=]\s*[^\r\n]*/gi;
const SPACED_SECRETS = [
    /(?:短信|邮件|邮箱|动态|校验|安全)?验证码(?:\s*(?:是|为|[:：=]))?\s*[A-Za-z0-9_-]{3,}/gi,
    /(?:密码|口令)(?:\s*(?:是|为|[:：=]))\s*[A-Za-z0-9_.@-]{3,}/gi,
    /\b(?:one[ -]?time|verification|confirmation|security|pass)\s*(?:code|pin|password)\b(?!\s+will\s+be\s+sent\b)(?:\s*(?:is\b|[:：=]))?\s*[A-Za-z0-9_-]{3,}/gi,
    /\b(?:otp|passcode|password|passphrase)\b\s*(?:is\b|[:：=])?\s*[A-Za-z0-9_.@-]{3,}/gi,
];
const SECRET_VALUE = /\bbearer\s+\S+|(?:sk-|ghp_|github_pat_|xox[baprs]-)[\w-]{16,}|(?:AKIA|ASIA)[A-Z0-9]{16}|eyJ[\w-]+\.[\w-]+\.[\w-]+|eyJ[\w.-]{16,}/gi;
const EMAIL_ADDRESS = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
export function needsReview(key, text) {
    if (secretMarkers.some(marker => text.includes(marker)) || redact(text) !== text)
        return true;
    if (key === 'send')
        return PROMPT_INJECTION.test(text);
    return hasMaskedEmail(text) || ACTION_REVIEW.some(rule => rule.test(text));
}
export function redact(text, emailMask) {
    const marker = ui(...secretMarkers);
    let result = text.replace(CREDENTIAL_LINE, marker);
    for (const rule of SPACED_SECRETS)
        result = result.replace(rule, marker);
    return result.replace(SECRET_VALUE, marker).replace(EMAIL_ADDRESS, emailMask ?? marker);
}
// Keep a complete marker at the edge so the approval check also sees it.
export function snapshotExcerpt(text, limit) {
    const masked = redact(text.slice(0, limit + 512), ui(...emailMarkers));
    for (const marker of [...secretMarkers, ...emailMarkers]) {
        const start = masked.lastIndexOf(marker, limit - 1);
        if (start >= 0 && start + marker.length > limit)
            return masked.slice(0, limit - marker.length) + marker;
    }
    return masked.slice(0, limit);
}
//# sourceMappingURL=preferences.js.map