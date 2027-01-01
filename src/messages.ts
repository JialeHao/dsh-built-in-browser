export type Language = 'zh' | 'en'

// The desktop shell sets this on its own document. Never consult the guest language.
export function language(): Language {
  return typeof document !== 'undefined' && /^en(?:-|$)/i.test(document.documentElement.lang) ? 'en' : 'zh'
}

export function ui(zh: string, en: string) {
  return language() === 'en' ? en : zh
}

// The host can reject invalid arguments before any desktop client has polled.
export function hostText(locale: Language | undefined, zh: string, en: string) {
  return locale === 'en' ? en : locale === 'zh' ? zh : zh + '\n' + en
}

// Only errors constructed here with fixed guidance may pass through to the model.
export class BrowserError extends Error {
  constructor(
    readonly zh: string,
    readonly en: string,
  ) {
    super(ui(zh, en))
  }
}
