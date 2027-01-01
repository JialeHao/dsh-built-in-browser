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

// src/messages.ts
function language() {
  return typeof document !== "undefined" && /^en(?:-|$)/i.test(document.documentElement.lang) ? "en" : "zh";
}
function ui(zh, en) {
  return language() === "en" ? en : zh;
}
var BrowserError = class extends Error {
  constructor(zh, en) {
    super(ui(zh, en));
    this.zh = zh;
    this.en = en;
  }
  zh;
  en;
};

// src/preferences.ts
var prefix = "dsh-built-in-browser.auto.";
var setting = prefix + "enabled";
var secretMarkers = ["[\u654F\u611F\u5185\u5BB9\u5DF2\u9690\u85CF]", "[Sensitive content hidden]"];
var emailMarkers = ["[\u90AE\u7BB1\u5DF2\u9690\u85CF]", "[Email hidden]"];
function hasMaskedEmail(text) {
  return emailMarkers.some((marker) => text.includes(marker));
}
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
    for (const listener of this.listeners) listener();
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
var SPACED_SECRETS = [
  /(?:短信|邮件|邮箱|动态|校验|安全)?验证码(?:\s*(?:是|为|[:：=]))?\s*[A-Za-z0-9_-]{3,}/gi,
  /(?:密码|口令)(?:\s*(?:是|为|[:：=]))\s*[A-Za-z0-9_.@-]{3,}/gi,
  /\b(?:one[ -]?time|verification|confirmation|security|pass)\s*(?:code|pin|password)\b(?!\s+will\s+be\s+sent\b)(?:\s*(?:is\b|[:：=]))?\s*[A-Za-z0-9_-]{3,}/gi,
  /\b(?:otp|passcode|password|passphrase)\b\s*(?:is\b|[:：=])?\s*[A-Za-z0-9_.@-]{3,}/gi
];
var SECRET_VALUE = /\bbearer\s+\S+|(?:sk-|ghp_|github_pat_|xox[baprs]-)[\w-]{16,}|(?:AKIA|ASIA)[A-Z0-9]{16}|eyJ[\w-]+\.[\w-]+\.[\w-]+|eyJ[\w.-]{16,}/gi;
var EMAIL_ADDRESS = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
function needsReview(key, text) {
  if (secretMarkers.some((marker) => text.includes(marker)) || redact(text) !== text) return true;
  if (key === "send") return PROMPT_INJECTION.test(text);
  return hasMaskedEmail(text) || ACTION_REVIEW.some((rule) => rule.test(text));
}
function redact(text, emailMask) {
  const marker = ui(...secretMarkers);
  let result = text.replace(CREDENTIAL_LINE, marker);
  for (const rule of SPACED_SECRETS) result = result.replace(rule, marker);
  return result.replace(SECRET_VALUE, marker).replace(EMAIL_ADDRESS, emailMask ?? marker);
}
function snapshotExcerpt(text, limit) {
  const masked = redact(text.slice(0, limit + 512), ui(...emailMarkers));
  for (const marker of [...secretMarkers, ...emailMarkers]) {
    const start = masked.lastIndexOf(marker, limit - 1);
    if (start >= 0 && start + marker.length > limit) return masked.slice(0, limit - marker.length) + marker;
  }
  return masked.slice(0, limit);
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
  if (!session || matches.length !== 1)
    throw new BrowserError(
      "\u9700\u8981\u5F53\u524D\u4F1A\u8BDD\u4E2D\u552F\u4E00\u53EF\u89C1\u7684\u5185\u7F6E\u6D4F\u89C8\u5668\uFF0C\u8BF7\u5728\u53F3\u4FA7\u680F\u53EA\u663E\u793A\u4E00\u4E2A\u7F51\u9875",
      "Show exactly one browser page in the current session\u2019s sidebar."
    );
  const view = matches[0];
  const lease = view.getAttribute("name") ?? "";
  const partition = view.getAttribute("partition") ?? "";
  const prefix2 = "dsh-sidebar-browser-";
  if (!uuid.test(lease) || !partition.startsWith(prefix2) || !uuid.test(partition.slice(prefix2.length)) || typeof view.getURL !== "function" || typeof view.executeJavaScript !== "function") {
    throw new BrowserError(
      "\u5185\u7F6E\u6D4F\u89C8\u5668\u6807\u8BC6\u6216\u63A5\u53E3\u4E0D\u5339\u914D\uFF0C\u8BF7\u6838\u5BF9 DSH \u7248\u672C\u5E76\u91CD\u65B0\u6253\u5F00\u7F51\u9875",
      "Incompatible sidebar browser. Check the DSH version and reopen the page."
    );
  }
  const url = view.getURL();
  if (!/^https?:\/\//i.test(url))
    throw new BrowserError("\u8BF7\u5148\u6253\u5F00 HTTP(S) \u7F51\u9875\u5E76\u7B49\u5F85\u52A0\u8F7D\u5B8C\u6210", "Open an HTTP(S) page and wait for it to load.");
  return { view, lease, partition, url };
}
function sidebarReader(root, read) {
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
        throw new BrowserError(
          "\u9875\u9762\u5DF2\u53D8\u5316\uFF0C\u5FEB\u7167\u5DF2\u4E22\u5F03\uFF0C\u8BF7\u91CD\u65B0\u8BFB\u53D6",
          "Page changed. Discarded the snapshot. Take a new one."
        );
      }
      if (typeof result !== "string")
        throw new BrowserError("\u9875\u9762\u5FEB\u7167\u683C\u5F0F\u5F02\u5E38\uFF0C\u8BF7\u91CD\u65B0\u8BFB\u53D6", "Invalid page snapshot. Take a new one.");
      return result.slice(0, 8e3);
    } finally {
      before.view.removeEventListener("did-start-navigation", invalidateForNavigation);
      before.view.removeEventListener("destroyed", invalidate2);
      before.view.removeEventListener("render-process-gone", invalidate2);
    }
  };
}

// src/actions.ts
function validateURL(value) {
  const invalid = () => new BrowserError("\u8BF7\u63D0\u4F9B\u4E0D\u542B\u51ED\u636E\u7684\u6709\u6548 HTTP(S) \u7F51\u5740", "Provide a valid HTTP(S) URL without credentials.");
  if (typeof value !== "string" || value.length > 4096) throw invalid();
  let url;
  try {
    url = new URL(value);
  } catch {
    throw invalid();
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || redact(url.href) !== url.href || url.href.length > 4096)
    throw invalid();
  return url.href;
}
function validate(action) {
  switch (action.kind) {
    case "open":
      return { kind: "open", url: validateURL(action.url) };
    case "back":
    case "forward":
    case "reload":
    case "screenshot":
      return action;
    case "scroll":
      if (!Number.isInteger(action.pixels) || !action.pixels || Math.abs(action.pixels) > 5e3)
        throw new BrowserError("\u6EDA\u52A8\u8DDD\u79BB\u987B\u4E3A\u975E\u96F6\u6574\u6570\uFF0C\u6700\u591A 5000 \u50CF\u7D20", "Scroll by a nonzero integer up to 5000 pixels.");
      return action;
    case "wait":
      if (!Number.isInteger(action.ms) || action.ms < 1 || action.ms > 15e3)
        throw new BrowserError("\u7B49\u5F85\u65F6\u95F4\u987B\u4E3A 1 \u81F3 15000 \u6BEB\u79D2\u7684\u6574\u6570", "Wait for 1 to 15000 milliseconds.");
      return action;
    case "press":
      if (!["Enter", "Escape", "ArrowUp", "ArrowDown"].includes(action.key))
        throw new BrowserError("\u4E0D\u652F\u6301\u8BE5\u6309\u952E", "Unsupported key.");
      break;
  }
  if (!("ref" in action) || !["click", "type", "press", "select", "hover"].includes(action.kind) || typeof action.ref !== "string" || !/^e[1-9]\d{0,14}$/.test(action.ref)) {
    throw new BrowserError("\u8BF7\u4F7F\u7528\u6700\u65B0\u5FEB\u7167\u4E2D\u7684\u5143\u7D20\u7F16\u53F7", "Use a control ID from the latest snapshot.");
  }
  if (action.kind === "select" && (typeof action.option !== "string" || !action.option.trim() || action.option.length > 100))
    throw new BrowserError("\u8BF7\u6307\u5B9A\u552F\u4E00\u7684\u4E0B\u62C9\u9009\u9879\u6587\u5B57", "Specify a unique option by its label.");
  if (action.kind === "type" && (typeof action.text !== "string" || redact(action.text) !== action.text || action.text.length > 1e3)) {
    throw new BrowserError("\u8BF7\u53EA\u586B\u5199\u4E0D\u8D85\u8FC7 1000 \u5B57\u7B26\u7684\u975E\u654F\u611F\u5185\u5BB9", "Enter non-sensitive text up to 1000 characters.");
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
function page(english, request) {
  const visible = (el) => !el.closest("[hidden],[inert]") && el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const renderedText = (el) => el && visible(el) ? el.innerText : "";
  const controlText = (el) => {
    if (el.matches("input,textarea,select,[contenteditable]")) return "";
    return !el.childElementCount && el.matches("a,button,summary,label") ? el.textContent : renderedText(el);
  };
  const credentials = 'input[type=password],input[autocomplete~="one-time-code" i],input[name*="captcha" i]';
  const widgets = '.g-recaptcha,.h-captcha,.cf-turnstile,iframe[src*="captcha" i],iframe[src*="challenges.cloudflare.com" i]';
  const challenge = [...document.querySelectorAll(credentials)].some(visible) || [...document.querySelectorAll(widgets)].some(
    (el) => visible(el) && !el.closest('.grecaptcha-badge,[data-size="invisible"]')
  );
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
    if (!(element2 instanceof HTMLElement) || !visible(element2) || element2.closest("[aria-disabled=true],[aria-hidden=true]") || element2.matches(":disabled,iframe,object,embed"))
      return false;
    const label = element2.closest("label");
    if (label && label.control !== element2) {
      const control = label.control;
      if (!control?.matches("input[type=checkbox],input[type=radio]") || control.matches(":disabled") || control.closest("[inert],[aria-disabled=true]"))
        return false;
    }
    if (element2 instanceof HTMLInputElement && !["text", "search", "button", "submit", "checkbox", "radio"].includes(element2.type))
      return false;
    const link = element2.closest("a[href]");
    if (link && (!(link instanceof HTMLAnchorElement) || !/^https?:$/.test(link.protocol) || link.username || link.password))
      return false;
    if (element2 instanceof HTMLSelectElement && element2.multiple) return false;
    return !element2.matches('[autocomplete*="password" i],[autocomplete~="one-time-code" i],[autocomplete*="cc-" i]');
  };
  const main = [...document.querySelectorAll("main,[role=main]")].find(visible);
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
    const label = element2.getAttribute("aria-label") || element2.getAttribute("placeholder") || controlText(element2) || (element2.matches("input[type=submit],input[type=button]") ? element2.getAttribute("value") : "") || (element2 instanceof HTMLInputElement ? renderedText(element2.labels?.[0]) : "") || element2.id;
    const checked = element2 instanceof HTMLInputElement && ["checkbox", "radio"].includes(element2.type) ? String(element2.checked) : element2.getAttribute("aria-checked") ?? element2.getAttribute("aria-selected");
    const state = element2 instanceof HTMLSelectElement ? (english ? " Options " : " \u9009\u9879 ") + Array.from({ length: Math.min(element2.options.length, 30) }, (_, i) => {
      const o = element2.options[i];
      return (o.selected ? "\u2713" : "") + (o.matches(":disabled") ? english ? "Disabled " : "\u7981\u7528 " : "") + o.label;
    }).join(" / ") : checked === "true" ? english ? " Selected" : " \u5DF2\u9009" : checked === "false" ? english ? " Unselected" : " \u672A\u9009" : "";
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
  const text = renderedText(document.body).slice(0, 8e3 + 512);
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash, 31) + text.charCodeAt(i) | 0;
  const signature = JSON.stringify([hash, items]);
  if (!request) {
    if (!id) return false;
    scope[slot] = { nodes: controls, signature, id };
    const content = renderedText(main).trim();
    const busy = main?.matches("[aria-busy=true]") || /^(loading|加载中|正在加载)[.… ]*$/i.test(content || text.trim()) || !text.trim() && !items.length;
    return {
      items: items.map(({ label, destination }, index2) => ({ label, destination, key: id + ":" + index2 })),
      text: (content || text).slice(0, 8e3 + 512),
      busy
    };
  }
  if (!previous || previous.signature !== signature || controls.some((node, i) => previous.nodes[i] !== node))
    return false;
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
  if (!(element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement && ["text", "search"].includes(element.type)) || element.readOnly)
    return false;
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
  const setValue = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  if (!setValue) return false;
  setValue.call(element, request.action.text);
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}
var guestSource = "(" + page.toString() + ")(";
function pageScript(request) {
  return guestSource + (language() === "en") + (request ? "," + JSON.stringify(request) : "") + ")";
}
function invalidate(view) {
  references.delete(view);
}
var references = /* @__PURE__ */ new WeakMap();
var watched = /* @__PURE__ */ new WeakSet();
var sequence = 0;
async function inspect(view, scope = "", lifetime) {
  references.delete(view);
  const data = await view.executeJavaScript(pageScript());
  if (data.blocked)
    throw new BrowserError(
      "\u8BF7\u5728\u53F3\u4FA7\u680F\u624B\u52A8\u5B8C\u6210\u767B\u5F55\u6216\u9A8C\u8BC1\uFF0C\u518D\u91CD\u65B0\u8BFB\u53D6\u5FEB\u7167",
      "Complete sign-in or verification in the sidebar, then take a new snapshot."
    );
  if (typeof data.text !== "string" || !Array.isArray(data.items))
    throw new BrowserError("\u5FEB\u7167\u5F02\u5E38\uFF0C\u8BF7\u91CD\u65B0\u8BFB\u53D6", "Invalid snapshot. Take a new one.");
  const items = /* @__PURE__ */ new Map();
  let listing = "";
  for (const item of data.items.slice(0, 100)) {
    if (typeof item.label !== "string" || typeof item.key !== "string")
      throw new BrowserError("\u5143\u7D20\u683C\u5F0F\u5F02\u5E38\uFF0C\u8BF7\u91CD\u65B0\u8BFB\u53D6\u5FEB\u7167", "Invalid control data. Take a new snapshot.");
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
    if (delay)
      await new Promise((resolve, reject) => {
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
    if (!current()) throw new BrowserError("\u9875\u9762\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u8BFB\u53D6\u5FEB\u7167", "Page changed. Take a new snapshot.");
    const result = await inspect(view, scope, lifetime);
    signal.throwIfAborted();
    if (!result.busy) return result;
  }
  throw new BrowserError(
    "\u9875\u9762\u4ECD\u5728\u52A0\u8F7D\uFF0C\u8BF7\u7A0D\u540E\u91CD\u65B0\u8BFB\u53D6\u5FEB\u7167\uFF0C\u52FF\u91CD\u590D\u63D0\u4EA4",
    "Page still loading. Take another snapshot later without resubmitting."
  );
}
function expired() {
  return new BrowserError(
    "\u5FEB\u7167\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u8BFB\u53D6\u5E76\u4F7F\u7528\u65B0\u7F16\u53F7",
    "Snapshot expired. Take a new snapshot and use the new ID."
  );
}
function prepare(view, action, scope = "", signal = new AbortController().signal) {
  const origin = new URL(view.getURL()).origin;
  const valid = validate(action);
  if (valid.kind === "open") {
    return {
      prompt: ui("\u6253\u5F00 ", "Open ") + valid.url + ui(
        "\n\u5C06\u66FF\u6362\u5F53\u524D\u7F51\u9875\uFF0C\u672A\u4FDD\u5B58\u7684\u5185\u5BB9\u53EF\u80FD\u4E22\u5931\u3002",
        "\nThis replaces the current page. Unsaved changes may be lost."
      ),
      run: async () => {
        signal.throwIfAborted();
        references.delete(view);
        await view.loadURL(valid.url);
      }
    };
  }
  if (!("ref" in valid)) {
    const labels = {
      back: ui("\u540E\u9000", "Back"),
      forward: ui("\u524D\u8FDB", "Forward"),
      reload: ui("\u5237\u65B0", "Reload"),
      screenshot: ui(
        "\u622A\u53D6\u53EF\u89C1\u533A\u57DF\uFF0C\u4EC5\u5728\u672C\u5730\u9884\u89C8\uFF0C\u53EF\u4FDD\u5B58\u56FE\u7247",
        "Capture the visible area for local preview and optional saving"
      ),
      scroll: valid.kind === "scroll" ? ui("\u5782\u76F4\u6EDA\u52A8 " + valid.pixels + " \u50CF\u7D20", "Scroll " + valid.pixels + " pixels") : "",
      wait: valid.kind === "wait" ? ui("\u7B49\u5F85 " + valid.ms + " \u6BEB\u79D2", "Wait " + valid.ms + " ms") : ""
    };
    return {
      prompt: labels[valid.kind] + "\n" + origin,
      run: async () => {
        signal.throwIfAborted();
        switch (valid.kind) {
          case "wait":
            await new Promise((resolve, reject) => {
              const timer = setTimeout(resolve, valid.ms);
              signal.addEventListener(
                "abort",
                () => {
                  clearTimeout(timer);
                  reject(signal.reason);
                },
                { once: true }
              );
            });
            return;
          case "scroll":
            await view.executeJavaScript('window.scrollBy({behavior:"instant",top:' + valid.pixels + "})");
            return;
          case "screenshot": {
            const image = await view.capturePage();
            signal.throwIfAborted();
            if (image.isEmpty())
              throw new BrowserError("\u622A\u56FE\u4E3A\u7A7A\uFF0C\u8BF7\u786E\u8BA4\u7F51\u9875\u5DF2\u52A0\u8F7D", "Empty screenshot. Check that the page has loaded.");
            return image.toDataURL();
          }
          case "back":
            if (!view.canGoBack()) throw new BrowserError("\u6CA1\u6709\u4E0A\u4E00\u9875", "No previous page.");
            references.delete(view);
            await view.executeJavaScript("window.history.back()");
            return;
          case "forward":
            if (!view.canGoForward()) throw new BrowserError("\u6CA1\u6709\u4E0B\u4E00\u9875", "No next page.");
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
  if (!item) throw expired();
  const destination = valid.kind === "click" ? item.destination : void 0;
  return {
    destination,
    prompt: elementPrompt(valid) + valid.ref + " " + item.label + "\n" + origin + (destination ? ui("\n\u94FE\u63A5\u76EE\u6807 ", "\nLink target ") + destination : ""),
    run: async () => {
      signal.throwIfAborted();
      if (references.get(view) !== items || valid.kind === "type" && items.filled.has(valid.ref)) throw expired();
      if (valid.kind === "type") items.filled.add(valid.ref);
      else references.delete(view);
      if (await view.executeJavaScript(pageScript({ key: item.key, action: valid })) !== true) {
        references.delete(view);
        throw new BrowserError(
          "\u7F51\u9875\u6216\u5143\u7D20\u5DF2\u53D8\u5316\u6216\u4E0D\u53EF\u64CD\u4F5C\uFF0C\u8BF7\u91CD\u65B0\u8BFB\u53D6\u5FEB\u7167\u5E76\u6838\u5BF9\u7ED3\u679C",
          "Page or control changed or is unavailable. Take a new snapshot to check the result."
        );
      }
    }
  };
}
function elementPrompt(action) {
  switch (action.kind) {
    case "select":
      return ui("\u9009\u62E9 ", "Select ") + JSON.stringify(action.option) + ui(" \u4E8E ", " in ");
    case "hover":
      return ui("\u60AC\u505C ", "Hover over ");
    case "click":
      return ui("\u70B9\u51FB ", "Click ");
    case "press":
      return ui("\u6309\u4E0B ", "Press ") + action.key + ui(" \u4E8E ", " in ");
    case "type":
      return ui("\u586B\u5199 ", "Type ") + JSON.stringify(action.text) + ui(" \u5230 ", " in ");
  }
}

// src/review.ts
function show(dialog, signal, guest) {
  signal.throwIfAborted();
  document.body.append(dialog);
  if (guest && document.activeElement === guest) guest.blur();
  signal.throwIfAborted();
  dialog.showModal();
}
async function review(text, options) {
  const { signal, permission, preferences, sessionKey, oneTime: oneTime2, privatePage, origin } = options;
  signal.throwIfAborted();
  preferences.refresh();
  const locked = oneTime2 || needsReview(permission, text);
  const automatic = privatePage ? preferences.trustsPrivatePages(sessionKey) : preferences.enabled(sessionKey, hasMaskedEmail(text));
  if (!locked && automatic) return { text, grant: false };
  const action = permission === "execute";
  const dialog = document.createElement("dialog");
  const label = document.createElement("p");
  label.textContent = action ? ui("\u5141\u8BB8\u5728\u5F53\u524D DSH \u53F3\u4FA7\u680F\u6267\u884C\u4EE5\u4E0B\u64CD\u4F5C\u5417\uFF1F", "Allow this action in the current DSH sidebar?") : ui(
    "\u5141\u8BB8\u5C06\u4EE5\u4E0B\u7F51\u9875\u6587\u5B57\u53D1\u9001\u7ED9\u5F53\u524D DSH \u4F1A\u8BDD\u7684\u6A21\u578B\u5417\uFF1F\u8BF7\u5148\u5220\u9664\u654F\u611F\u5185\u5BB9\u3002",
    "Send this page text to the model in the current DSH session? Remove any sensitive information first."
  );
  if (origin) label.textContent += " " + origin;
  const preview = document.createElement("textarea");
  preview.readOnly = action;
  preview.rows = action ? 5 : 14;
  preview.cols = 56;
  preview.maxLength = 8e3;
  preview.value = text;
  const cancel = document.createElement("button");
  cancel.textContent = ui("\u53D6\u6D88", "Cancel");
  const send = document.createElement("button");
  send.textContent = action ? ui("\u6267\u884C\u4E00\u6B21", "Run once") : ui("\u53D1\u9001\u9884\u89C8\u5185\u5BB9", "Send preview");
  dialog.append(label, preview, document.createElement("br"), cancel, send);
  const allow = document.createElement("button");
  if (!locked) {
    allow.textContent = ui("\u672C\u4F1A\u8BDD\u81EA\u52A8\u6267\u884C\u5E76\u53D1\u9001", "Allow automatic actions and sending for this session");
    const note = document.createElement("p");
    note.textContent = privatePage ? ui(
      "\u672C\u673A\u6216\u5185\u7F51\u9875\u9762\u9700\u8981\u786E\u8BA4\u3002\u6388\u6743\u540E\uFF0C\u672C\u7A97\u53E3\u5F53\u524D\u4F1A\u8BDD\u4E5F\u4F1A\u81EA\u52A8\u64CD\u4F5C\u5176\u4ED6\u672C\u673A\u548C\u5185\u7F51\u9875\u9762\uFF0C\u5E76\u5411\u6A21\u578B\u53D1\u9001\u6B63\u6587\u548C\u63A7\u4EF6\u5217\u8868\u3002\u53EF\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u5173\u95ED\u3002",
      "This session in this window will also act on other local and intranet pages and send their text and controls to the model. Revoke in plugin settings."
    ) : ui(
      "\u6388\u6743\u540E\uFF0C\u672C\u7A97\u53E3\u5F53\u524D\u4F1A\u8BDD\u4F1A\u81EA\u52A8\u64CD\u4F5C\u7F51\u9875\uFF0C\u5E76\u5411\u6A21\u578B\u53D1\u9001\u6B63\u6587\u548C\u63A7\u4EF6\u5217\u8868\uFF0C\u53EF\u80FD\u5305\u542B\u79C1\u5BC6\u5185\u5BB9\u3002\u53EF\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u5173\u95ED\u3002",
      "This session in this window will automatically act on pages and send their text and controls to the model. This may include private data. Revoke in plugin settings."
    );
    dialog.append(note, allow);
  }
  return new Promise((resolve) => {
    const stop = () => resolve(null);
    signal.addEventListener("abort", stop, { once: true });
    cancel.onclick = stop;
    dialog.oncancel = stop;
    allow.onclick = (event) => {
      if (event.isTrusted && !signal.aborted && !locked) resolve({ text: preview.value, grant: true });
    };
    send.onclick = (event) => {
      if (event.isTrusted && !signal.aborted) resolve({ text: preview.value, grant: false });
    };
    show(dialog, signal, options.guest);
  }).finally(() => dialog.remove());
}
function previewImage(data, signal, guest) {
  const dialog = document.createElement("dialog");
  const image = document.createElement("img");
  image.src = data;
  image.alt = ui("\u5F53\u524D\u53F3\u4FA7\u680F\u7F51\u9875\u622A\u56FE\uFF0C\u4EC5\u5728\u672C\u5730\u663E\u793A", "Local preview of the current sidebar page");
  image.style.cssText = "display:block;max-width:80vw;max-height:70vh";
  const save = document.createElement("a");
  save.href = data;
  save.download = "sidebar.png";
  save.textContent = ui("\u4FDD\u5B58\u56FE\u7247", "Save image");
  const done = document.createElement("button");
  done.textContent = ui("\u5173\u95ED", "Close");
  dialog.append(image, save, done);
  return new Promise((resolve) => {
    const close = () => resolve();
    signal.addEventListener("abort", close, { once: true });
    done.onclick = close;
    dialog.oncancel = close;
    show(dialog, signal, guest);
  }).finally(() => dialog.remove());
}

// src/settings.ts
function registerSettings(slots, preferences) {
  const name = "plugins.bundle.config";
  slots.inject(
    name,
    () => slots.register({ name, key: "@jialehao/dsh-built-in-browser" }, function Settings() {
      const { createElement: h, useId, useSyncExternalStore } = require("react");
      const { Switch } = require("@deepseek-ai/dsh-client-ui-primitives/client");
      const mode = useSyncExternalStore(preferences.subscribe, preferences.mode);
      const descriptionId = useId();
      const label = ui(
        "\u81EA\u52A8\u6267\u884C\u6D4F\u89C8\u5668\u64CD\u4F5C\u5E76\u53D1\u9001\u7F51\u9875\u5185\u5BB9",
        "Automatically perform browser actions and send page content"
      );
      return h(
        "section",
        null,
        h(
          "div",
          { style: { display: "flex", alignItems: "center", gap: 16, paddingBlock: 10 } },
          h(
            "div",
            { style: { flex: 1, minWidth: 0 } },
            h("div", { style: { fontSize: 14, fontWeight: 500 } }, label),
            h(
              "div",
              { id: descriptionId, style: { marginTop: 4, fontSize: 12, opacity: 0.65, lineHeight: 1.6 } },
              mode === "temporary" ? ui(
                "\u4EC5\u4E34\u65F6\u6388\u6743\u7684\u4F1A\u8BDD\u5DF2\u5F00\u542F\u3002\u5173\u95ED\u5C06\u6E05\u9664\u672C\u7A97\u53E3\u7684\u4E34\u65F6\u6388\u6743\u3002",
                "Only granted sessions are active. Turning this off clears all grants in this window. "
              ) : "",
              ui(
                "\u5F00\u542F\u540E\uFF0C\u6D4F\u89C8\u5668\u4F1A\u81EA\u52A8\u6253\u5F00\u7F51\u9875\u3001\u8F93\u5165\u3001\u70B9\u51FB\uFF0C\u5E76\u5C06\u9875\u9762\u6B63\u6587\u548C\u63A7\u4EF6\u5217\u8868\u53D1\u9001\u7ED9\u6A21\u578B\u3002\u672C\u673A\u548C\u5185\u7F51\u9875\u9762\u9700\u53E6\u884C\u786E\u8BA4\u3002\u4EC5\u5728\u53EF\u4FE1\u9875\u9762\u4F7F\u7528\u3002",
                "Automatically opens pages, types, clicks and sends page text and controls to the model. Local and intranet pages require separate approval. Use only on trusted pages."
              )
            )
          ),
          h(Switch, {
            checked: mode !== "manual",
            label,
            describedBy: descriptionId,
            onChange: (next) => preferences.setDefault(next)
          })
        )
      );
    })
  );
}

// src/client.ts
var inject = ["connection", "workspaces", "sidebarRight", "slots"];
function workspaceKey(list, session) {
  const snapshot2 = list.getSnapshot();
  if (snapshot2.phase !== "ready") return;
  const owners = snapshot2.items.filter((item) => item.sessionIds.includes(session));
  if (owners.length > 1) return null;
  return owners.length ? "cwd:" + owners[0].path : "session:" + session;
}
function currentSession(sidebar) {
  if (!document.hasFocus() || document.visibilityState !== "visible") return;
  return sidebar.commandTarget(null)?.sessionId;
}
function monitor(request) {
  const { signal, cancel } = request;
  let timer;
  signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  async function check() {
    if (signal.aborted) return;
    try {
      if (!request.visible() || !await request.active()) return cancel();
      if (!signal.aborted) timer = setTimeout(check, 1e3);
    } catch {
      cancel();
    }
  }
  void check();
}
function cancellable(signal, start) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    start().then(resolve, reject);
  });
}
async function openTab(request, sidebar, address) {
  const url = validateURL(address);
  const consent = await request.approve(
    ui("\u5728\u65B0\u5185\u7F6E\u6807\u7B7E\u9875\u6253\u5F00 ", "Open in a new sidebar tab ") + url,
    isPrivateHost(url)
  );
  if (consent === null || !request.visible()) return null;
  sidebar.openTab("browser", { params: { url } });
  return ui(
    "\u5DF2\u8BF7\u6C42\u6253\u5F00\u5185\u7F6E\u6807\u7B7E\u9875\uFF0C\u8BF7\u8BFB\u53D6\u5FEB\u7167\u786E\u8BA4\u52A0\u8F7D\u7ED3\u679C",
    "Requested a new sidebar tab. Take a snapshot to verify loading."
  );
}
var navigation = /* @__PURE__ */ new Set(["open", "back", "forward", "reload"]);
var oneTime = /* @__PURE__ */ new Set([...navigation, "select", "hover", "press", "screenshot"]);
async function act(request, target, scope, action, beginNavigation) {
  const { view, url } = target;
  const { signal, paused } = request;
  const operation = prepare(view, action, scope, signal);
  const privatePage = isPrivateHost(action.kind === "open" ? action.url : url) || !!operation.destination;
  const consent = await request.approve(operation.prompt, privatePage, paused.has(view) || oneTime.has(action.kind));
  if (consent === null || !request.visible()) return null;
  if (navigation.has(action.kind)) beginNavigation();
  paused.delete(view);
  const result = await cancellable(signal, operation.run);
  if (action.kind === "screenshot") {
    if (typeof result !== "string" || !result.startsWith("data:image/png;base64,") || !request.visible() || !await request.active() || !request.visible())
      return null;
    await previewImage(result, signal, view);
    return request.visible() ? ui("\u5DF2\u5728\u672C\u5730\u9884\u89C8\u622A\u56FE\uFF0C\u56FE\u7247\u672A\u53D1\u9001\u7ED9\u6A21\u578B", "Previewed locally. No image was sent to the model.") : null;
  }
  if (action.kind === "wait" && !request.visible()) return null;
  return ui("\u5DF2\u6267\u884C\u4E00\u6B21\uFF0C\u8BF7\u8BFB\u53D6\u65B0\u5FEB\u7167\u786E\u8BA4\u7ED3\u679C", "Ran once. Take a new snapshot to verify the result.");
}
async function snapshot(request, { view, url }, scope) {
  const { session, signal, lifetime, paused } = request;
  let accept;
  const read = sidebarReader(document, async (guest) => {
    const result = await readReady(guest, scope, lifetime, signal, request.visible);
    accept = result.accept;
    return result.text;
  });
  const text = await cancellable(signal, () => read(session, signal));
  if (!request.visible()) return null;
  const approved = await request.approve(text, isPrivateHost(url), paused.has(view), new URL(url).origin);
  if (approved === null || !request.visible()) return null;
  paused.delete(view);
  accept?.();
  return redact(approved).slice(0, 8e3);
}
function dispatch(request, sidebar, action) {
  const { session, sessionKey, signal, cancel, visible: inSession } = request;
  const hasBrowser = () => sidebar.openTabs.getSnapshot().some((tab) => tab.sessionId === session && tab.kind === "browser");
  if (action?.kind === "open" && !hasBrowser()) {
    request.visible = () => inSession() && !hasBrowser();
    return openTab(request, sidebar, action.url);
  }
  const target = locate(document, session);
  const { view, url, lease, partition } = target;
  request.guest = view;
  const scope = JSON.stringify([sessionKey, lease, partition, url]);
  request.visible = () => {
    if (!inSession()) return false;
    const current = locate(document, session);
    return current.view === view && current.url === url && current.lease === lease && current.partition === partition;
  };
  for (const event of ["render-process-gone", "focus", "pointerdown", "destroyed"]) {
    view.addEventListener(event, cancel, { signal });
  }
  const onNavigation = (event) => {
    if (isMainFrameNavigation(event)) cancel();
  };
  view.addEventListener("did-start-navigation", onNavigation, { signal });
  if (!action) return snapshot(request, target, scope);
  return act(request, target, scope, action, () => {
    view.removeEventListener("did-start-navigation", onNavigation);
    request.visible = inSession;
  });
}
function failure(error, action) {
  if (error instanceof BrowserError) return error.message;
  return action ? ui(
    "\u64CD\u4F5C\u672A\u80FD\u786E\u8BA4\uFF0C\u8BF7\u68C0\u67E5\u53F3\u4FA7\u680F\u548C\u5BBF\u4E3B\u7248\u672C\uFF0C\u91CD\u65B0\u8BFB\u53D6\u5FEB\u7167\u540E\u6838\u5B9E\u7ED3\u679C",
    "Check the sidebar and desktop version. Take a new snapshot before retrying."
  ) : ui(
    "\u5FEB\u7167\u4E0D\u53EF\u7528\uFF0C\u8BF7\u786E\u8BA4\u5F53\u524D\u4F1A\u8BDD\u53F3\u4FA7\u680F\u53EA\u6709\u4E00\u4E2A\u5DF2\u52A0\u8F7D\u7684\u7F51\u9875",
    "Snapshot unavailable. Keep one loaded page visible in the current sidebar."
  );
}
function apply(ctx) {
  const desktop = window.dshDesktop;
  if (desktop?.protocolVersion !== 1 || !desktop.browser) return;
  const connection = ctx.get("connection");
  const workspaces = ctx.get("workspaces");
  const sidebarService = ctx.get("sidebarRight");
  const slots = ctx.get("slots");
  if (!workspaces || !sidebarService || !slots) return;
  const sidebar = sidebarService;
  const { list } = workspaces;
  const preferences = new Preferences();
  registerSettings(slots, preferences);
  ctx.effect(() => {
    const lifetimeController = new AbortController();
    const lifetime = lifetimeController.signal;
    window.addEventListener("storage", () => preferences.refresh(), { signal: lifetime });
    const paused = /* @__PURE__ */ new WeakSet();
    function takeover(event) {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.matches('webview[data-sidebar-browser-frame="webview"]')) return;
      paused.add(target);
      invalidate(target);
    }
    for (const event of ["pointerdown", "focus"]) {
      document.addEventListener(event, takeover, { capture: true, signal: lifetime });
    }
    async function call(method, payload) {
      lifetime.throwIfAborted();
      const controller = new AbortController();
      const abort = () => controller.abort();
      const timeout = setTimeout(abort, 5e3);
      lifetime.addEventListener("abort", abort, { once: true });
      try {
        const result = await connection.rpc.call(
          "/dsh-built-in-browser-v1",
          method,
          { ...payload, locale: language() },
          controller.signal
        );
        if (!result.ok) throw new Error(result.error.message);
        return result.value;
      } finally {
        clearTimeout(timeout);
        lifetime.removeEventListener("abort", abort);
      }
    }
    async function execute(session, key, id, action) {
      const controller = new AbortController();
      const expired2 = new DOMException("Request timed out", "TimeoutError");
      const deadline = setTimeout(() => controller.abort(expired2), 29e3);
      const signal = AbortSignal.any([controller.signal, lifetime]);
      const sessionKey = JSON.stringify([key, session]);
      const request = {
        session,
        sessionKey,
        lifetime,
        signal,
        paused,
        cancel: () => controller.abort(),
        active: async () => await call("active", { session, id }) === true,
        visible: () => !signal.aborted && currentSession(sidebar) === session && workspaceKey(list, session) === key,
        async approve(text2, privatePage, oneTime2 = false, origin) {
          const consent = await review(text2, {
            signal,
            preferences,
            sessionKey,
            permission: action ? "execute" : "send",
            privatePage,
            oneTime: oneTime2,
            origin,
            guest: request.guest
          });
          if (!consent || !request.visible() || !await request.active() || !request.visible()) return null;
          if (consent.grant) preferences.allowSession(sessionKey, privatePage);
          return consent.text;
        }
      };
      let text = null;
      let failed = false;
      try {
        if (!request.visible()) return;
        const unsubscribe2 = list.subscribe(() => {
          if (workspaceKey(list, session) !== key) request.cancel();
        });
        signal.addEventListener("abort", unsubscribe2, { once: true });
        signal.addEventListener("abort", sidebar.mounted.subscribe(request.cancel), { once: true });
        window.addEventListener("blur", request.cancel, { signal });
        monitor(request);
        text = await dispatch(request, sidebar, action);
      } catch (error) {
        if (!signal.aborted) {
          failed = true;
          text = failure(error, action);
        }
      } finally {
        clearTimeout(deadline);
        if (signal.reason === expired2) {
          failed = true;
          text = ui(
            "\u5185\u7F6E\u6D4F\u89C8\u5668\u8BF7\u6C42\u8D85\u65F6\uFF0C\u8BF7\u5148\u6838\u5BF9\u9875\u9762\u72B6\u6001\uFF0C\u52FF\u91CD\u590D\u63D0\u4EA4",
            "Request timed out. Check the page before trying again."
          );
        }
        request.cancel();
        if (!lifetime.aborted) await call("reply", { session, id, text, failed });
      }
    }
    let previousSession;
    let generation = 0;
    async function poll() {
      const start = generation;
      const session = currentSession(sidebar);
      if (connection.state.getSnapshot() !== "connected") return;
      if (previousSession && previousSession !== session) await call("leave", { session: previousSession });
      previousSession = session;
      if (!session || start !== generation || currentSession(sidebar) !== session) return;
      const key = workspaceKey(list, session);
      if (key === void 0) return;
      if (key === null) {
        await call("poll", { session, ambiguous: true });
        return true;
      }
      const response = await call("poll", { session });
      const job = typeof response === "string" ? { id: response } : response;
      if (!job) return true;
      if (typeof job.id !== "string") return;
      if (start !== generation) {
        await call("reply", { session, id: job.id, text: null });
        return;
      }
      await execute(session, key, job.id, job.action);
    }
    let timer;
    let idle = 0;
    let running = false;
    let queued = false;
    function wake() {
      generation++;
      idle = 0;
      clearTimeout(timer);
      if (running) queued = true;
      else timer = setTimeout(tick, 0);
    }
    async function tick() {
      running = true;
      queued = false;
      try {
        idle = await poll() ? Math.min(idle + 1, 3) : 0;
      } catch {
        idle = 0;
      }
      running = false;
      if (!lifetime.aborted) timer = setTimeout(tick, queued ? 0 : idle >= 3 ? 2e3 : 1e3);
    }
    const unsubscribe = sidebar.mounted.subscribe(wake);
    window.addEventListener("focus", wake, { signal: lifetime });
    window.addEventListener("blur", wake, { signal: lifetime });
    document.addEventListener("visibilitychange", wake, { signal: lifetime });
    void tick();
    return () => {
      unsubscribe();
      lifetimeController.abort();
      clearTimeout(timer);
    };
  }, "sidebar: desktop requests");
}
return module.exports; } });
//# sourceMappingURL=client.js.map
