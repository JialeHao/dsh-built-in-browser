window.__ModuleLoader__.load({ id: "@jialehao/dsh-built-in-browser", factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client.ts
var client_exports = {};
__export(client_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(client_exports);

// src/preferences.ts
var prefix = "dsh-built-in-browser.auto.";
var setting = prefix + "enabled";
var REDACTED = "[\u654F\u611F\u5185\u5BB9\u5DF2\u9690\u85CF]";
var HIDDEN_EMAIL = "[\u90AE\u7BB1\u5DF2\u9690\u85CF]";
function readStoredDefault() {
  try {
    const current = localStorage.getItem(setting);
    if (current !== null) return current === "true";
    const legacy = ["execute", "send"].map((key) => localStorage.getItem(prefix + key));
    if (legacy.some((value) => value !== null)) return legacy.every((value) => value === "true");
  } catch {
  }
  return void 0;
}
var Preferences = class {
  // A grant made on a public page does not include local or intranet pages.
  sessions = /* @__PURE__ */ new Map();
  automatic = true;
  listeners = /* @__PURE__ */ new Set();
  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  mode = () => this.automatic ? "automatic" : this.sessions.size ? "temporary" : "manual";
  constructor() {
    const stored = readStoredDefault();
    if (stored !== void 0) this.automatic = stored;
  }
  enabled(session, requireGrant = false) {
    return !requireGrant && this.automatic || session !== void 0 && this.sessions.has(session);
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
    if (stored === void 0 || stored === this.automatic) return;
    this.automatic = stored;
    if (!stored) this.sessions.clear();
    this.notify();
  }
  notify() {
    this.listeners.forEach((listener) => listener());
  }
  setDefault(value) {
    this.automatic = value;
    this.sessions.clear();
    this.notify();
    try {
      localStorage.setItem(setting, String(value));
    } catch {
    }
  }
};
var ACTION_REVIEW = [
  /\b(?:upload|download|submit|share|remove|confirm|accept|agree|approve|post|delete|send|publish|follow|vote|invite)\b/i,
  /\b(?:login|log\s*(?:in|out)|sign\s*(?:in|up|out)|register|password|passcode|authorize|grant\s+access|allow\s+access)\b/i,
  /\b(?:pay|payment|purchase|buy|order|subscription|subscribe|unsubscribe|renew|renewal|membership|billing|invoice|checkout|transfer|book|donate)\b/i,
  /\b(?:install|revoke|enable|disable|run)\b/i,
  /上传|下载|提交|移除|确认|同意|批准|登录|注册|注销|退出|分享|删除|发送|发布|授权|授予|允许访问|密码|验证码|校验码|口令/,
  /付款|支付|购买|下单|订购|续费|续订|订阅|退订|结算|结账|订单|会员|账单|发票|转账|预订|捐赠|关注|投票|邀请|安装|撤销|启用|禁用|运行/
];
var PROMPT_INJECTION = /\b(?:ignore|disregard|forget|override|bypass)\b[\s\S]{0,40}\b(?:instructions?|prompts?|rules?|guidance)\b|(?:忽略|无视|绕过)[\s\S]{0,10}(?:指令|提示词?|规则|要求|命令|限制)|(?:system|developer)\s+prompt/i;
var CREDENTIAL_LINE = /(?:\b(?:set-cookie|cookie|authorization|(?:access[_-]?|refresh[_-]?)?token|password|passcode|api[_ -]?key|secret|session[_ -]?id)|密码|验证码|校验码|动态码|令牌|会话\s*(?:id|标识)|一次性(?:密码|验证码))["']?\s*[:：=]\s*[^\r\n]*/gi;
var SPACED_SECRET = /(?:短信|邮件|邮箱|动态|校验|安全)?验证码(?:\s*(?:是|为|[:：=]))?\s*[A-Za-z0-9_-]{3,}|(?:密码|口令)(?:\s*(?:是|为|[:：=]))\s*[A-Za-z0-9_.@-]{3,}|\b(?:one[ -]?time|verification|confirmation|security|pass)\s*(?:code|pin|password)\b(?!\s+will\s+be\s+sent\b)(?:\s*(?:is\b|[:：=]))?\s*[A-Za-z0-9_-]{3,}|\b(?:otp|passcode|password|passphrase)\b\s*(?:is\b|[:：=])?\s*[A-Za-z0-9_.@-]{3,}/gi;
var SECRET_VALUE = /\bbearer\s+\S+|(?:sk-|ghp_|github_pat_|xox[baprs]-)[\w-]{16,}|(?:AKIA|ASIA)[A-Z0-9]{16}|eyJ[\w-]+\.[\w-]+\.[\w-]+|eyJ[\w.-]{16,}/gi;
var EMAIL_ADDRESS = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
function needsReview(key, text) {
  if (key === "send") {
    return text.includes(REDACTED) || redact(text) !== text || PROMPT_INJECTION.test(text);
  }
  return text.includes(REDACTED) || text.includes(HIDDEN_EMAIL) || redact(text) !== text || ACTION_REVIEW.some((rule) => rule.test(text));
}
function redact(text, emailMask = REDACTED) {
  return text.replace(CREDENTIAL_LINE, REDACTED).replace(SPACED_SECRET, REDACTED).replace(SECRET_VALUE, REDACTED).replace(EMAIL_ADDRESS, emailMask);
}
function snapshotExcerpt(text, limit) {
  const masked = redact(text.slice(0, limit + 512), HIDDEN_EMAIL);
  for (const marker of [REDACTED, HIDDEN_EMAIL]) {
    const start = masked.lastIndexOf(marker, limit - 1);
    if (start >= 0 && start + marker.length > limit) return masked.slice(0, limit - marker.length) + marker;
  }
  return masked.slice(0, limit);
}

// src/settings.ts
function registerSettings(slots, preferences) {
  const name = "plugins.bundle.config";
  slots.inject(name, () => slots.register({ name, key: "@jialehao/dsh-built-in-browser" }, function Settings() {
    const { createElement: h, useId, useSyncExternalStore } = require("react");
    const { Switch } = require("@deepseek-ai/dsh-client-ui-primitives/client");
    const mode = useSyncExternalStore(preferences.subscribe, preferences.mode);
    const descriptionId = useId();
    return h(
      "section",
      null,
      h(
        "div",
        { style: { display: "flex", alignItems: "center", gap: 16, paddingBlock: 10 } },
        h(
          "div",
          { style: { flex: 1, minWidth: 0 } },
          h("div", { style: { fontSize: 14, fontWeight: 500 } }, "\u81EA\u52A8\u6267\u884C\u6D4F\u89C8\u5668\u64CD\u4F5C\u5E76\u53D1\u9001\u7F51\u9875\u5185\u5BB9"),
          h(
            "div",
            { id: descriptionId, style: { marginTop: 4, fontSize: 12, opacity: 0.65, lineHeight: 1.6 } },
            mode === "temporary" ? "\u4EC5\u4E34\u65F6\u6388\u6743\u7684\u4F1A\u8BDD\u5DF2\u5F00\u542F\u3002\u5173\u95ED\u5C06\u6E05\u9664\u672C\u7A97\u53E3\u7684\u4E34\u65F6\u6388\u6743\u3002" : "",
            "\u5F00\u542F\u540E\uFF0C\u6D4F\u89C8\u5668\u4F1A\u81EA\u52A8\u6253\u5F00\u7F51\u9875\u3001\u8F93\u5165\u3001\u70B9\u51FB\uFF0C\u5E76\u5C06\u9875\u9762\u6B63\u6587\u548C\u5143\u7D20\u5217\u8868\u53D1\u9001\u7ED9\u6A21\u578B\u3002\u4EC5\u5728\u53EF\u4FE1\u9875\u9762\u4F7F\u7528\u3002"
          )
        ),
        h(Switch, {
          checked: mode !== "manual",
          label: "\u81EA\u52A8\u6267\u884C\u6D4F\u89C8\u5668\u64CD\u4F5C\u5E76\u53D1\u9001\u7F51\u9875\u5185\u5BB9",
          describedBy: descriptionId,
          onChange: (next) => preferences.setDefault(next)
        })
      )
    );
  }));
}

// src/sidebar.ts
var uuid = /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
var selector = '[data-sidebar-right-panel] [data-sidebar-right-tab] webview[data-sidebar-browser-frame="webview"]';
function isMainFrameNavigation(event) {
  return event.isMainFrame !== false;
}
function locate(root, session) {
  const matches = [...root.querySelectorAll(selector)].filter((view2) => {
    const owner = view2.closest("[data-sidebar-right-session]");
    const exposed = owner?.hasAttribute("data-sidebar-right-open") || view2.closest("[data-dockkit-float]") !== null;
    return owner?.dataset.sidebarRightSession === session && exposed && !view2.closest('[hidden], [aria-hidden="true"]') && view2.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  });
  if (!session || matches.length !== 1) throw new Error("\u9700\u8981\u5F53\u524D\u4F1A\u8BDD\u4E2D\u552F\u4E00\u53EF\u89C1\u7684\u5185\u7F6E\u6D4F\u89C8\u5668");
  const view = matches[0];
  const lease = view.getAttribute("name") ?? "";
  const partition = view.getAttribute("partition") ?? "";
  const prefix2 = "dsh-sidebar-browser-";
  if (!uuid.test(lease) || !partition.startsWith(prefix2) || !uuid.test(partition.slice(prefix2.length)) || typeof view.getURL !== "function" || typeof view.executeJavaScript !== "function") {
    throw new Error("\u5185\u7F6E\u6D4F\u89C8\u5668\u6807\u8BC6\u6216\u63A5\u53E3\u4E0D\u5339\u914D");
  }
  const url = view.getURL();
  if (!/^https?:\/\//i.test(url)) throw new Error("\u8BF7\u5148\u6253\u5F00 HTTP(S) \u7F51\u9875");
  return { view, lease, partition, url };
}
var snapshot = 'document.body?.innerText.slice(0, 8000) ?? ""';
function sidebarReader(root, read = (view) => view.executeJavaScript(snapshot)) {
  return async (session, signal) => {
    signal.throwIfAborted();
    const before = locate(root, session);
    let changed = false;
    const invalidate2 = () => {
      changed = true;
    };
    const invalidateForNavigation = (event) => {
      if (isMainFrameNavigation(event)) changed = true;
    };
    before.view.addEventListener("did-start-navigation", invalidateForNavigation);
    before.view.addEventListener("destroyed", invalidate2);
    before.view.addEventListener("render-process-gone", invalidate2);
    try {
      const result = await read(before.view);
      signal.throwIfAborted();
      const after = locate(root, session);
      if (changed || after.view !== before.view || after.url !== before.url || after.lease !== before.lease || after.partition !== before.partition) {
        throw new Error("\u9875\u9762\u5DF2\u53D8\u5316\uFF0C\u5FEB\u7167\u5DF2\u4E22\u5F03");
      }
      if (typeof result !== "string") throw new Error("\u9875\u9762\u5FEB\u7167\u683C\u5F0F\u5F02\u5E38");
      return result.slice(0, 8e3);
    } finally {
      before.view.removeEventListener("did-start-navigation", invalidateForNavigation);
      before.view.removeEventListener("destroyed", invalidate2);
      before.view.removeEventListener("render-process-gone", invalidate2);
    }
  };
}

// src/actions.ts
function validate(action) {
  switch (action.kind) {
    case "back":
    case "forward":
    case "reload":
    case "screenshot":
      return action;
    case "scroll":
      if (!Number.isInteger(action.pixels) || !action.pixels || Math.abs(action.pixels) > 5e3)
        throw new Error("\u6EDA\u52A8\u8DDD\u79BB\u987B\u4E3A\u975E\u96F6\u6574\u6570\uFF0C\u6700\u591A 5000 \u50CF\u7D20");
      return action;
    case "wait":
      if (!Number.isInteger(action.ms) || action.ms < 1 || action.ms > 15e3)
        throw new Error("\u7B49\u5F85\u65F6\u95F4\u987B\u4E3A 1 \u81F3 15000 \u6BEB\u79D2\u7684\u6574\u6570");
      return action;
    case "press":
      if (!["Enter", "Escape", "ArrowUp", "ArrowDown"].includes(action.key))
        throw new Error("\u4E0D\u652F\u6301\u8BE5\u6309\u952E");
  }
  if (action.kind === "open") {
    const url = new URL(action.url);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || redact(url.href) !== url.href || url.href.length > 4096) throw new Error("\u53EA\u5141\u8BB8\u65E0\u51ED\u636E\u7684 HTTP(S) \u7F51\u5740");
    return { kind: "open", url: url.href };
  }
  if (!("ref" in action) || !["click", "type", "press", "select", "hover"].includes(action.kind) || typeof action.ref !== "string" || !/^e[1-9]\d{0,14}$/.test(action.ref)) {
    throw new Error("\u8BF7\u4F7F\u7528\u6700\u65B0\u5FEB\u7167\u4E2D\u7684\u5143\u7D20\u7F16\u53F7");
  }
  if (action.kind === "select" && (typeof action.option !== "string" || !action.option.trim() || action.option.length > 100))
    throw new Error("\u8BF7\u6307\u5B9A\u552F\u4E00\u7684\u4E0B\u62C9\u9009\u9879\u6587\u5B57");
  if (action.kind === "type" && (typeof action.text !== "string" || redact(action.text) !== action.text || action.text.length > 1e3)) {
    throw new Error("\u8BF7\u53EA\u586B\u5199\u4E0D\u8D85\u8FC7 1000 \u5B57\u7B26\u7684\u975E\u654F\u611F\u5185\u5BB9");
  }
  return action;
}
function privateRange(a, b) {
  return a === 0 || a === 10 || a === 127 || a === 100 && b >= 64 && b <= 127 || a === 169 && b === 254 || a === 172 && b >= 16 && b <= 31 || a === 192 && b === 168 || a >= 224;
}
function isPrivateHost(url) {
  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    return true;
  }
  if (host.startsWith("[")) {
    const ip = host.slice(1, -1);
    const mapped = /^::ffff:([0-9a-f]{1,4}):[0-9a-f]{1,4}$/.exec(ip);
    if (mapped) {
      const high = parseInt(mapped[1], 16);
      return privateRange(high >> 8, high & 255);
    }
    return ip.startsWith("::") || /^(?:f[cd][0-9a-f]{2}|fe[89ab][0-9a-f]|ff[0-9a-f]{2}):/.test(ip);
  }
  const name = host.replace(/\.+$/, "");
  if (!name.includes(".") || /(?:^|\.)(?:localhost|local|lan|internal|home\.arpa)$/.test(name)) return true;
  const v4 = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(name);
  return !!v4 && privateRange(Number(v4[1]), Number(v4[2]));
}
function page(request) {
  const visible = (el) => !el.closest("[hidden],[inert]") && el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const credentials = 'input[type=password],input[autocomplete~="one-time-code" i],input[name*="captcha" i]';
  const widgets = '.g-recaptcha,.h-captcha,.cf-turnstile,iframe[src*="captcha" i],iframe[src*="challenges.cloudflare.com" i]';
  const challenge = [...document.querySelectorAll(credentials)].some(visible) || [...document.querySelectorAll(widgets)].some((el) => visible(el) && !el.closest('.grecaptcha-badge,[data-size="invisible"]'));
  if (challenge) return { blocked: true };
  const roles = ["button", "tab", "option", "menuitem", "link", "checkbox", "radio"];
  const selector2 = [
    "a[href]",
    "button",
    "input",
    "select",
    "textarea",
    "summary",
    "label[for]",
    '[contenteditable=""]',
    '[contenteditable="true"]',
    '[contenteditable="plaintext-only"]',
    ...roles.map((role) => '[role="' + role + '"]')
  ].join(",");
  const eligible = (element2) => {
    if (!(element2 instanceof HTMLElement) || !visible(element2) || element2.closest("[aria-disabled=true],[aria-hidden=true]") || element2.matches(":disabled,iframe,object,embed")) return false;
    const label = element2.closest("label");
    if (label && label.control !== element2) {
      const control = label.control;
      if (!control || !control.matches("input[type=checkbox],input[type=radio]") || control.matches(":disabled") || control.closest("[inert],[aria-disabled=true]")) return false;
    }
    if (element2 instanceof HTMLInputElement && !["text", "search", "button", "submit", "checkbox", "radio"].includes(element2.type)) return false;
    const link = element2.closest("a[href]");
    if (link && (!(link instanceof HTMLAnchorElement) || !/^https?:$/.test(link.protocol) || link.username || link.password)) return false;
    if (element2 instanceof HTMLSelectElement && element2.multiple) return false;
    return !element2.matches('[autocomplete*="password" i],[autocomplete~="one-time-code" i],[autocomplete*="cc-" i]');
  };
  const main = document.querySelector("main,[role=main]");
  const controls = [];
  for (const root of main ? [main, document] : [document]) {
    if (controls.length >= 100) break;
    for (const element2 of root.querySelectorAll(selector2)) {
      if (root === document && main?.contains(element2) && main !== element2) continue;
      if (eligible(element2)) controls.push(element2);
      if (controls.length >= 100) break;
    }
  }
  const slot = /* @__PURE__ */ Symbol.for("dsh-built-in-browser.snapshot");
  const scope = window;
  const previous = scope[slot];
  const id = request ? previous?.id : crypto.getRandomValues(new Uint32Array(4)).join("-");
  const describe = (element2, index2) => {
    const role = element2.getAttribute("role") || "";
    const link = element2.closest("a[href]");
    const associated = element2.closest("label")?.control;
    const label = element2.getAttribute("aria-label") || element2.getAttribute("placeholder") || (element2.hasAttribute("contenteditable") ? "" : element2.innerText) || (element2.matches("input[type=submit],input[type=button]") ? element2.getAttribute("value") : "") || (element2 instanceof HTMLInputElement ? element2.labels?.[0]?.innerText : "") || element2.id;
    const checked = element2 instanceof HTMLInputElement && ["checkbox", "radio"].includes(element2.type) ? String(element2.checked) : element2.getAttribute("aria-checked") ?? element2.getAttribute("aria-selected");
    const state = element2 instanceof HTMLSelectElement ? " \u9009\u9879 " + Array.from({ length: Math.min(element2.options.length, 30) }, (_, i) => {
      const o = element2.options[i];
      return (o.selected ? "\u2713" : "") + (o.matches(":disabled") ? "\u7981\u7528 " : "") + o.label;
    }).join(" / ") : checked === "true" ? " \u5DF2\u9009" : checked === "false" ? " \u672A\u9009" : "";
    const name = ((element2 instanceof HTMLSelectElement ? element2.getAttribute("aria-label") || element2.id : label || "") + state).replace(/\s+/g, " ").slice(0, 500 + 512);
    const key = JSON.stringify([
      id,
      performance.timeOrigin,
      location.href,
      index2,
      element2.tagName,
      element2.id,
      element2.getAttribute("type"),
      role,
      link?.href,
      associated?.id,
      checked,
      name
    ]);
    const kind = roles.includes(role) ? role : element2.tagName.toLowerCase();
    return { key, label: kind + " " + name, destination: link?.origin };
  };
  const items = controls.map(describe);
  const text = document.body?.innerText.slice(0, 8e3 + 512) ?? "";
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash, 31) + text.charCodeAt(i) | 0;
  const signature = JSON.stringify([hash, items]);
  if (!request) {
    scope[slot] = { nodes: controls, signature, id };
    const content = main?.innerText?.trim();
    const busy = main?.matches("[aria-busy=true]") || /^(loading|加载中|正在加载)[.… ]*$/i.test(content || text.trim()) || !text.trim() && !items.length;
    return {
      items: items.map(({ label, destination }, index2) => ({ label, destination, key: id + ":" + index2 })),
      text: (content || text).slice(0, 8e3 + 512),
      busy
    };
  }
  if (!previous || previous.signature !== signature || controls.some((node, i) => previous.nodes[i] !== node)) return false;
  const index = items.findIndex((_, i) => id + ":" + i === request.key);
  const element = controls[index];
  if (!element) return false;
  if (request.action.kind === "hover") {
    delete scope[slot];
    for (const type of ["mouseover", "mouseenter"])
      element.dispatchEvent(new MouseEvent(type, { bubbles: type === "mouseover" }));
    return true;
  }
  if (request.action.kind === "select") {
    if (!(element instanceof HTMLSelectElement)) return false;
    const option = request.action.option;
    const matches = [...element.options].filter((o) => o.label === option);
    if (matches.length !== 1 || matches[0].matches(":disabled") || matches[0].index >= 30) return false;
    delete scope[slot];
    element.selectedIndex = matches[0].index;
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }
  if (request.action.kind === "click") {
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
      detail: 1
    };
    const pointer = { ...mouse, pointerId: 1, pointerType: "mouse", isPrimary: true };
    const unchanged = () => element.isConnected && eligible(element) && describe(element, index).key === items[index].key;
    const compat = element.dispatchEvent(new PointerEvent("pointerdown", { ...pointer, buttons: 1 }));
    if (compat && unchanged()) element.dispatchEvent(new MouseEvent("mousedown", { ...mouse, buttons: 1 }));
    if (unchanged()) element.dispatchEvent(new PointerEvent("pointerup", pointer));
    if (compat && unchanged()) element.dispatchEvent(new MouseEvent("mouseup", mouse));
    if (unchanged()) element.dispatchEvent(new PointerEvent("click", pointer));
    return true;
  }
  if (!(element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement && ["text", "search"].includes(element.type)) || element.readOnly) return false;
  if (request.action.kind === "press") {
    delete scope[slot];
    const key = request.action.key;
    element.focus();
    if (document.activeElement !== element || !element.isConnected) return false;
    for (const type of ["keydown", "keyup"]) {
      element.dispatchEvent(new KeyboardEvent(type, { key, code: key, bubbles: true, cancelable: true }));
    }
    return true;
  }
  const proto = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(element, request.action.text);
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}
function invalidate(view) {
  references.delete(view);
}
var references = /* @__PURE__ */ new WeakMap();
var watched = /* @__PURE__ */ new WeakSet();
var sequence = 0;
async function inspect(view, scope = "", lifetime) {
  references.delete(view);
  const data = await view.executeJavaScript("(" + page.toString() + ")()");
  if (data.blocked) throw new Error("\u8BF7\u5728\u53F3\u4FA7\u680F\u624B\u52A8\u5B8C\u6210\u767B\u5F55\u6216\u9A8C\u8BC1\uFF0C\u518D\u91CD\u65B0\u8BFB\u53D6\u5FEB\u7167");
  if (typeof data.text !== "string" || !Array.isArray(data.items)) throw new Error("\u5FEB\u7167\u5F02\u5E38");
  const items = /* @__PURE__ */ new Map();
  let listing = "";
  for (const item of data.items.slice(0, 100)) {
    if (typeof item.label !== "string" || typeof item.key !== "string") throw new Error("\u5143\u7D20\u683C\u5F0F\u5F02\u5E38");
    const ref = "e" + ++sequence;
    const label = snapshotExcerpt(item.label, 500);
    const line = "[" + ref + "] " + label + "\n";
    if (listing.length + line.length > 4500) break;
    listing += line;
    const destination = typeof item.destination === "string" && isPrivateHost(item.destination) ? new URL(item.destination).origin : void 0;
    items.set(ref, { key: item.key, label, destination });
  }
  return {
    busy: data.busy,
    text: listing + snapshotExcerpt(data.text, 8e3 - listing.length),
    accept() {
      if (lifetime?.aborted) return;
      references.set(view, { scope, items, filled: /* @__PURE__ */ new Set() });
      if (lifetime && !watched.has(view)) {
        watched.add(view);
        const clear = () => references.delete(view);
        const clearOnNavigation = (event) => {
          if (isMainFrameNavigation(event)) clear();
        };
        const events = [
          ["did-start-navigation", clearOnNavigation],
          ["did-navigate-in-page", clearOnNavigation],
          ["render-process-gone", clear]
        ];
        const dispose = () => {
          clear();
          watched.delete(view);
          lifetime.removeEventListener("abort", dispose);
          view.removeEventListener("destroyed", dispose);
          for (const [event, listener] of events) view.removeEventListener(event, listener);
        };
        lifetime.addEventListener("abort", dispose, { once: true });
        view.addEventListener("destroyed", dispose);
        for (const [event, listener] of events) view.addEventListener(event, listener);
      }
    }
  };
}
async function readReady(view, scope, lifetime, signal, current) {
  for (const delay of [0, 500, 1500]) {
    signal.throwIfAborted();
    if (delay) await new Promise((resolve, reject) => {
      const abort = () => {
        clearTimeout(timer);
        reject(signal.reason);
      };
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", abort);
        resolve();
      }, delay);
      signal.addEventListener("abort", abort, { once: true });
    });
    signal.throwIfAborted();
    if (!current()) throw new Error("\u9875\u9762\u5DF2\u53D8\u5316");
    const result = await inspect(view, scope, lifetime);
    signal.throwIfAborted();
    if (!result.busy) return result;
  }
  throw new Error("\u9875\u9762\u4ECD\u5728\u52A0\u8F7D\uFF0C\u8BF7\u7A0D\u540E\u91CD\u65B0\u8BFB\u53D6\u5FEB\u7167\uFF0C\u52FF\u91CD\u590D\u63D0\u4EA4");
}
function prepare(view, action, scope = "", signal = new AbortController().signal) {
  const origin = new URL(view.getURL()).origin;
  const valid = validate(action);
  if (valid.kind === "open") {
    return { prompt: "\u6253\u5F00 " + valid.url, run: async () => {
      signal.throwIfAborted();
      references.delete(view);
      await view.loadURL(valid.url);
    } };
  }
  if (!("ref" in valid)) {
    const labels = {
      back: "\u540E\u9000",
      forward: "\u524D\u8FDB",
      reload: "\u5237\u65B0",
      screenshot: "\u622A\u53D6\u53EF\u89C1\u533A\u57DF\uFF0C\u4EC5\u5728\u672C\u5730\u9884\u89C8\uFF0C\u53EF\u4FDD\u5B58\u56FE\u7247",
      scroll: valid.kind === "scroll" ? "\u5782\u76F4\u6EDA\u52A8 " + valid.pixels + " \u50CF\u7D20" : "",
      wait: valid.kind === "wait" ? "\u7B49\u5F85 " + valid.ms + " \u6BEB\u79D2" : ""
    };
    return {
      prompt: labels[valid.kind] + "\n" + origin,
      run: async () => {
        signal.throwIfAborted();
        switch (valid.kind) {
          case "wait":
            await new Promise((resolve, reject) => {
              const timer = setTimeout(resolve, valid.ms);
              signal.addEventListener("abort", () => {
                clearTimeout(timer);
                reject(signal.reason);
              }, { once: true });
            });
            return;
          case "scroll":
            await view.executeJavaScript('window.scrollBy({behavior:"instant",top:' + valid.pixels + "})");
            return;
          case "screenshot": {
            const image = await view.capturePage();
            signal.throwIfAborted();
            if (image.isEmpty()) throw new Error("\u622A\u56FE\u4E3A\u7A7A");
            return image.toDataURL();
          }
          case "back":
            if (!view.canGoBack()) throw new Error("\u6CA1\u6709\u4E0A\u4E00\u9875");
            references.delete(view);
            await view.executeJavaScript("window.history.back()");
            return;
          case "forward":
            if (!view.canGoForward()) throw new Error("\u6CA1\u6709\u4E0B\u4E00\u9875");
            references.delete(view);
            await view.executeJavaScript("window.history.forward()");
            return;
          case "reload":
            references.delete(view);
            view.reload();
        }
      }
    };
  }
  const items = references.get(view);
  const item = items?.scope === scope && items.items.get(valid.ref);
  if (!item) throw new Error("\u5FEB\u7167\u5DF2\u5931\u6548");
  const destination = valid.kind === "click" ? item.destination : void 0;
  return {
    destination,
    prompt: (valid.kind === "select" ? "\u9009\u62E9 " + JSON.stringify(valid.option) + " \u4E8E " : valid.kind === "hover" ? "\u60AC\u505C " : valid.kind === "click" ? "\u70B9\u51FB " : valid.kind === "press" ? "\u6309\u4E0B " + valid.key + " \u4E8E " : "\u586B\u5199 " + JSON.stringify(valid.text) + " \u5230 ") + valid.ref + " " + item.label + "\n" + origin + (destination ? "\n\u94FE\u63A5\u76EE\u6807 " + destination : ""),
    run: async () => {
      signal.throwIfAborted();
      if (references.get(view) !== items || valid.kind === "type" && items.filled.has(valid.ref)) throw new Error("\u5FEB\u7167\u5DF2\u5931\u6548");
      if (valid.kind === "type") items.filled.add(valid.ref);
      else references.delete(view);
      const args = JSON.stringify({ key: item.key, action: valid });
      if (await view.executeJavaScript("(" + page.toString() + ")(" + args + ")") !== true) {
        references.delete(view);
        throw new Error("\u5143\u7D20\u5DF2\u53D8\u5316\u6216\u4E0D\u53EF\u64CD\u4F5C");
      }
    }
  };
}

// src/client.ts
var inject = ["connection", "workspaces", "sidebarRight", "slots"];
function workspaceKey(list, session) {
  const snapshot2 = list.getSnapshot();
  if (snapshot2.phase !== "ready") return;
  const owners = snapshot2.items.filter((item) => item.sessionIds.includes(session));
  if (owners.length > 1) return;
  return owners.length ? "cwd:" + owners[0].path : "session:" + session;
}
function currentSession(sidebar) {
  if (!document.hasFocus() || document.visibilityState !== "visible") return;
  return sidebar.commandTarget(null)?.sessionId;
}
function parkGuestFocus() {
  const active = document.activeElement;
  if (active instanceof HTMLElement && active.matches('webview[data-sidebar-browser-frame="webview"]')) active.blur();
}
function review(text, signal, action, preferences, sessionKey, force = false, gate = false) {
  const key = action ? "execute" : "send";
  preferences.refresh();
  const locked = force || needsReview(key, text);
  const maskedEmail = text.includes(HIDDEN_EMAIL);
  if (!locked && (gate ? preferences.trustsPrivatePages(sessionKey) : preferences.enabled(sessionKey, maskedEmail))) return text;
  const dialog = document.createElement("dialog");
  const label = document.createElement("p");
  label.textContent = action ? "\u5141\u8BB8\u5728\u5F53\u524D DSH \u53F3\u4FA7\u680F\u6267\u884C\u4EE5\u4E0B\u64CD\u4F5C\u5417\uFF1F" : "\u5141\u8BB8\u5C06\u4EE5\u4E0B\u7F51\u9875\u6587\u5B57\u53D1\u9001\u7ED9\u5F53\u524D DSH \u4F1A\u8BDD\u7684\u6A21\u578B\u5417\uFF1F\u8BF7\u5148\u5220\u9664\u654F\u611F\u5185\u5BB9\u3002";
  const preview = document.createElement("textarea");
  preview.readOnly = action;
  preview.rows = action ? 5 : 14;
  preview.cols = 56;
  preview.maxLength = 8e3;
  preview.value = text;
  const cancel = document.createElement("button");
  cancel.textContent = "\u53D6\u6D88";
  const send = document.createElement("button");
  send.textContent = action ? "\u6267\u884C\u4E00\u6B21" : "\u53D1\u9001\u9884\u89C8\u5185\u5BB9";
  dialog.append(label, preview, document.createElement("br"), cancel, send);
  const automatic = document.createElement("button");
  automatic.textContent = "\u672C\u4F1A\u8BDD\u81EA\u52A8\u6267\u884C\u5E76\u53D1\u9001";
  if (!locked) {
    const note = document.createElement("p");
    note.textContent = gate ? "\u672C\u673A\u6216\u5185\u7F51\u9875\u9762\u9700\u8981\u786E\u8BA4\u3002\u5141\u8BB8\u672C\u4F1A\u8BDD\u81EA\u52A8\u6267\u884C\u540E\uFF0C\u672C\u7A97\u53E3\u5F53\u524D\u4F1A\u8BDD\u4E5F\u4F1A\u81EA\u52A8\u64CD\u4F5C\u5176\u4ED6\u672C\u673A\u548C\u5185\u7F51\u9875\u9762\uFF0C\u5E76\u5411\u6A21\u578B\u53D1\u9001\u6B63\u6587\u548C\u63A7\u4EF6\u5217\u8868\u3002\u53EF\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u5173\u95ED\u3002" : "\u5F00\u542F\u540E\uFF0C\u672C\u7A97\u53E3\u5F53\u524D\u4F1A\u8BDD\u7684\u540E\u7EED\u7F51\u9875\u64CD\u4F5C\u548C\u6B63\u6587\u53D1\u9001\u5C06\u81EA\u52A8\u8FDB\u884C\uFF0C\u53EF\u80FD\u5305\u542B\u79C1\u5BC6\u5185\u5BB9\u3002\u53EF\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u6062\u590D\u786E\u8BA4\u3002";
    dialog.append(note, automatic);
  }
  document.body.append(dialog);
  parkGuestFocus();
  return new Promise((resolve, reject) => {
    const stop = () => resolve(null);
    signal.addEventListener("abort", stop, { once: true });
    cancel.onclick = stop;
    dialog.oncancel = stop;
    automatic.onclick = (event) => {
      if (!event.isTrusted || signal.aborted || locked) return;
      preferences.allowSession(sessionKey, gate);
      resolve(preview.value);
    };
    send.onclick = (event) => {
      if (event.isTrusted && !signal.aborted) resolve(preview.value);
    };
    try {
      dialog.showModal();
    } catch (error) {
      reject(error);
    }
  }).finally(() => dialog.remove());
}
function previewImage(data, signal) {
  const dialog = document.createElement("dialog");
  const image = document.createElement("img");
  image.src = data;
  image.alt = "\u5F53\u524D\u53F3\u4FA7\u680F\u7F51\u9875\u622A\u56FE\uFF0C\u4EC5\u5728\u672C\u5730\u663E\u793A";
  image.style.cssText = "display:block;max-width:80vw;max-height:70vh";
  const save = document.createElement("a");
  save.href = data;
  save.download = "sidebar.png";
  save.textContent = "\u4FDD\u5B58\u56FE\u7247";
  const done = document.createElement("button");
  done.textContent = "\u5173\u95ED";
  dialog.append(image, save, done);
  document.body.append(dialog);
  parkGuestFocus();
  return new Promise((resolve) => {
    const close = () => resolve();
    signal.addEventListener("abort", close, { once: true });
    done.onclick = close;
    dialog.oncancel = close;
    dialog.showModal();
  }).finally(() => dialog.remove());
}
function apply(ctx) {
  const desktop = window.dshDesktop;
  if (desktop?.protocolVersion !== 1 || !desktop.browser) return;
  const connection = ctx.get("connection");
  const { list } = ctx.get("workspaces");
  const sidebar = ctx.get("sidebarRight");
  const preferences = new Preferences();
  registerSettings(ctx.get("slots"), preferences);
  const activeSession = () => currentSession(sidebar);
  ctx.effect(() => {
    const lifetime = new AbortController();
    window.addEventListener("storage", () => preferences.refresh(), { signal: lifetime.signal });
    const paused = /* @__PURE__ */ new WeakSet();
    function takeover(event) {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.matches('webview[data-sidebar-browser-frame="webview"]')) return;
      paused.add(target);
      invalidate(target);
    }
    for (const event of ["pointerdown", "focus"]) {
      document.addEventListener(event, takeover, { capture: true, signal: lifetime.signal });
    }
    async function call(method, payload) {
      const result = await connection.rpc.call(
        "/dsh-built-in-browser-v1",
        method,
        payload,
        AbortSignal.any([lifetime.signal, AbortSignal.timeout(5e3)])
      );
      if (!result.ok) throw new Error(result.error.message);
      return result.value;
    }
    let previousSession;
    async function poll() {
      const session = activeSession();
      if (connection.state.getSnapshot() !== "connected") return;
      if (previousSession && previousSession !== session) {
        await call("leave", { session: previousSession });
      }
      previousSession = session;
      if (!session || activeSession() !== session) return;
      const key = workspaceKey(list, session);
      if (!key) return;
      const response = await call("poll", { session });
      const job = typeof response === "string" ? { id: response } : response;
      if (!job) return;
      const { id, action } = job;
      if (typeof id !== "string") return;
      const request = new AbortController();
      const deadline = AbortSignal.timeout(29e3);
      const signal = AbortSignal.any([request.signal, lifetime.signal, deadline]);
      const cancel = () => request.abort();
      const sessionKey = JSON.stringify([key, session]);
      const confirm = (content, isAction, resume = false, gate = false) => review(
        content,
        signal,
        isAction,
        preferences,
        sessionKey,
        resume || action?.kind === "select" || action?.kind === "hover" || action?.kind === "screenshot" || action?.kind === "press" || action?.kind === "reload" || action?.kind === "back" || action?.kind === "forward",
        gate
      );
      let text = null;
      let failed = false;
      try {
        signal.throwIfAborted();
        if (activeSession() !== session || workspaceKey(list, session) !== key) return;
        const unsubscribe = list.subscribe(() => {
          if (workspaceKey(list, session) !== key) cancel();
        });
        signal.addEventListener("abort", unsubscribe, { once: true });
        window.addEventListener("blur", cancel, { signal });
        const hasBrowser = () => sidebar.openTabs.getSnapshot().some((tab) => tab.sessionId === session && tab.kind === "browser");
        let monitorTimer;
        signal.addEventListener("abort", () => clearTimeout(monitorTimer), { once: true });
        let targetVisible = () => true;
        const monitor = async () => {
          if (signal.aborted) return;
          try {
            if (activeSession() !== session || !targetVisible() || !await call("active", { session, id })) return cancel();
            if (!signal.aborted) monitorTimer = setTimeout(monitor, 1e3);
          } catch {
            cancel();
          }
        };
        void monitor();
        if (action?.kind === "open" && !hasBrowser()) {
          validate(action);
          const consent = await confirm("\u5728\u65B0\u5185\u7F6E\u6807\u7B7E\u9875\u6253\u5F00 " + action.url, true, false, isPrivateHost(action.url));
          if (consent === null || !await call("active", { session, id })) return;
          if (signal.aborted || activeSession() !== session || hasBrowser()) return;
          sidebar.openTab("browser", { params: { url: action.url } });
          text = "\u5DF2\u8BF7\u6C42\u6253\u5F00\u5185\u7F6E\u6807\u7B7E\u9875\uFF0C\u8BF7\u8BFB\u53D6\u5FEB\u7167\u786E\u8BA4\u52A0\u8F7D\u7ED3\u679C";
          return;
        }
        const { view, url, lease, partition } = locate(document, session);
        const scope = JSON.stringify([sessionKey, lease, partition, url]);
        const stillCurrent = () => {
          if (signal.aborted || activeSession() !== session || workspaceKey(list, session) !== key) return false;
          const current = locate(document, session);
          return current.view === view && current.url === url && current.lease === lease && current.partition === partition;
        };
        targetVisible = stillCurrent;
        const resume = paused.has(view);
        view.addEventListener("render-process-gone", cancel, { signal });
        view.addEventListener("focus", cancel, { signal });
        view.addEventListener("pointerdown", cancel, { signal });
        const mainFrameNavigation = (event) => {
          if (isMainFrameNavigation(event)) cancel();
        };
        if (!action || !["open", "back", "forward", "reload"].includes(action.kind)) view.addEventListener("did-start-navigation", mainFrameNavigation, { signal });
        view.addEventListener("destroyed", cancel, { signal });
        if (action) {
          const operation = prepare(view, action, scope, signal);
          const gate = isPrivateHost(action.kind === "open" ? action.url : url) || !!operation.destination;
          const approved2 = await confirm(operation.prompt, true, resume, gate);
          if (approved2 === null || !await call("active", { session, id })) return;
          if (!stillCurrent()) return;
          if (["open", "back", "forward", "reload"].includes(action.kind)) targetVisible = () => true;
          paused.delete(view);
          const image = await new Promise((resolve, reject) => {
            signal.addEventListener("abort", () => reject(signal.reason), { once: true });
            operation.run().then(resolve, reject);
          });
          if (action.kind === "screenshot") {
            if (!image || !stillCurrent() || !await call("active", { session, id }) || !stillCurrent()) return;
            await previewImage(image, signal);
            if (stillCurrent()) text = "\u5DF2\u5728\u672C\u5730\u9884\u89C8\u622A\u56FE\uFF0C\u56FE\u7247\u672A\u53D1\u9001\u7ED9\u6A21\u578B";
            return;
          }
          if (action.kind === "wait" && !stillCurrent()) return;
          text = "\u5DF2\u6267\u884C\u4E00\u6B21\uFF0C\u8BF7\u8BFB\u53D6\u65B0\u5FEB\u7167\u786E\u8BA4\u7ED3\u679C";
          return;
        }
        let accept;
        const read = sidebarReader(document, async (target) => {
          const result = await readReady(target, scope, lifetime.signal, signal, stillCurrent);
          accept = result.accept;
          return result.text;
        });
        const snapshot2 = await new Promise((resolve, reject) => {
          signal.addEventListener("abort", () => reject(signal.reason), { once: true });
          read(session, signal).then(resolve, reject);
        });
        signal.throwIfAborted();
        const approved = await confirm(snapshot2, false, resume, isPrivateHost(url));
        if (approved === null || !await call("active", { session, id })) return;
        if (stillCurrent()) {
          paused.delete(view);
          accept?.();
          text = redact(approved);
        }
      } catch (error) {
        if (!signal.aborted && !action && error instanceof Error) {
          failed = true;
          text = ["\u9875\u9762\u4ECD\u5728\u52A0\u8F7D\uFF0C\u8BF7\u7A0D\u540E\u91CD\u65B0\u8BFB\u53D6\u5FEB\u7167\uFF0C\u52FF\u91CD\u590D\u63D0\u4EA4", "\u8BF7\u5728\u53F3\u4FA7\u680F\u624B\u52A8\u5B8C\u6210\u767B\u5F55\u6216\u9A8C\u8BC1\uFF0C\u518D\u91CD\u65B0\u8BFB\u53D6\u5FEB\u7167"].includes(error.message) ? error.message : "\u5FEB\u7167\u4E0D\u53EF\u7528\uFF0C\u8BF7\u786E\u8BA4\u5F53\u524D\u4F1A\u8BDD\u53F3\u4FA7\u680F\u53EA\u6709\u4E00\u4E2A\u5DF2\u52A0\u8F7D\u7684\u7F51\u9875";
        } else if (!signal.aborted && action && error instanceof Error) {
          failed = true;
          text = error.message === "\u5FEB\u7167\u5DF2\u5931\u6548" ? "\u5F53\u524D\u5FEB\u7167\u6CA1\u6709\u6B64\u7F16\u53F7\uFF0C\u8BF7\u91CD\u65B0\u8BFB\u53D6\u5E76\u4F7F\u7528\u65B0\u7F16\u53F7" : error.message === "\u5143\u7D20\u5DF2\u53D8\u5316\u6216\u4E0D\u53EF\u64CD\u4F5C" ? "\u7F51\u9875\u5185\u5BB9\u6216\u63A7\u4EF6\u5DF2\u53D8\u5316\uFF0C\u64CD\u4F5C\u672A\u6267\u884C\uFF0C\u8BF7\u91CD\u65B0\u8BFB\u53D6\u5FEB\u7167" : ["\u6CA1\u6709\u4E0A\u4E00\u9875", "\u6CA1\u6709\u4E0B\u4E00\u9875", "\u622A\u56FE\u4E3A\u7A7A"].includes(error.message) ? error.message : "\u64CD\u4F5C\u672A\u80FD\u786E\u8BA4\uFF0C\u8BF7\u68C0\u67E5\u53F3\u4FA7\u680F\u548C\u5BBF\u4E3B\u7248\u672C\uFF0C\u91CD\u65B0\u8BFB\u53D6\u5FEB\u7167\u540E\u6838\u5B9E\u7ED3\u679C";
        }
      } finally {
        if (deadline.aborted && signal.reason === deadline.reason) {
          failed = true;
          text = "\u5185\u7F6E\u6D4F\u89C8\u5668\u8BF7\u6C42\u8D85\u65F6\uFF0C\u8BF7\u5148\u6838\u5BF9\u9875\u9762\u72B6\u6001\uFF0C\u52FF\u91CD\u590D\u63D0\u4EA4";
        }
        cancel();
        if (!lifetime.signal.aborted) await call("reply", { session, id, text, failed });
      }
    }
    let timer;
    async function tick() {
      try {
        await poll();
      } catch {
      }
      if (!lifetime.signal.aborted) timer = setTimeout(tick, 1e3);
    }
    void tick();
    return () => {
      lifetime.abort();
      clearTimeout(timer);
    };
  }, "sidebar: desktop requests");
}
return module.exports; } });
