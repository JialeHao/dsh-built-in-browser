import { ui } from './messages.js'
import { hasMaskedEmail, needsReview, type Permission, type Preferences } from './preferences.js'

interface ReviewOptions {
  permission: Permission
  signal: AbortSignal
  preferences: Preferences
  sessionKey: string
  oneTime: boolean
  privatePage: boolean
  origin?: string
  guest?: HTMLElement
}

interface Consent {
  text: string
  grant: boolean
}

function show(dialog: HTMLDialogElement, signal: AbortSignal, guest?: HTMLElement) {
  signal.throwIfAborted()
  document.body.append(dialog)
  // Prevent dialog focus restoration from looking like a manual takeover.
  if (guest && document.activeElement === guest) guest.blur()
  signal.throwIfAborted()
  dialog.showModal()
}

export async function review(text: string, options: ReviewOptions): Promise<Consent | null> {
  const { signal, permission, preferences, sessionKey, oneTime, privatePage, origin } = options
  signal.throwIfAborted()
  preferences.refresh()
  const locked = oneTime || needsReview(permission, text)
  const automatic = privatePage
    ? preferences.trustsPrivatePages(sessionKey)
    : preferences.enabled(sessionKey, hasMaskedEmail(text))
  if (!locked && automatic) return { text, grant: false }

  const action = permission === 'execute'
  const dialog = document.createElement('dialog')
  const label = document.createElement('p')
  label.textContent = action
    ? ui('允许在当前 DSH 右侧栏执行以下操作吗？', 'Allow this action in the current DSH sidebar?')
    : ui(
        '允许将以下网页文字发送给当前 DSH 会话的模型吗？请先删除敏感内容。',
        'Send this page text to the model in the current DSH session? Remove any sensitive information first.',
      )
  if (origin) label.textContent += ' ' + origin
  const preview = document.createElement('textarea')
  preview.readOnly = action
  preview.rows = action ? 5 : 14
  preview.cols = 56
  preview.maxLength = 8000
  preview.value = text
  const cancel = document.createElement('button')
  cancel.textContent = ui('取消', 'Cancel')
  const send = document.createElement('button')
  send.textContent = action ? ui('执行一次', 'Run once') : ui('发送预览内容', 'Send preview')
  dialog.append(label, preview, document.createElement('br'), cancel, send)
  const allow = document.createElement('button')
  if (!locked) {
    allow.textContent = ui('本会话自动执行并发送', 'Allow automatic actions and sending for this session')
    const note = document.createElement('p')
    note.textContent = privatePage
      ? ui(
          '本机或内网页面需要确认。授权后，本窗口当前会话也会自动操作其他本机和内网页面，并向模型发送正文和控件列表。可在插件设置中关闭。',
          'This session in this window will also act on other local and intranet pages and send their text and controls to the model. Revoke in plugin settings.',
        )
      : ui(
          '授权后，本窗口当前会话会自动操作网页，并向模型发送正文和控件列表，可能包含私密内容。可在插件设置中关闭。',
          'This session in this window will automatically act on pages and send their text and controls to the model. This may include private data. Revoke in plugin settings.',
        )
    dialog.append(note, allow)
  }
  return new Promise<Consent | null>(resolve => {
    const stop = () => resolve(null)
    signal.addEventListener('abort', stop, { once: true })
    cancel.onclick = stop
    dialog.oncancel = stop
    allow.onclick = event => {
      if (event.isTrusted && !signal.aborted && !locked) resolve({ text: preview.value, grant: true })
    }
    send.onclick = event => {
      if (event.isTrusted && !signal.aborted) resolve({ text: preview.value, grant: false })
    }
    show(dialog, signal, options.guest)
  }).finally(() => dialog.remove())
}

export function previewImage(data: string, signal: AbortSignal, guest: HTMLElement) {
  const dialog = document.createElement('dialog')
  const image = document.createElement('img')
  image.src = data
  image.alt = ui('当前右侧栏网页截图，仅在本地显示', 'Local preview of the current sidebar page')
  image.style.cssText = 'display:block;max-width:80vw;max-height:70vh'
  const save = document.createElement('a')
  save.href = data
  save.download = 'sidebar.png'
  save.textContent = ui('保存图片', 'Save image')
  const done = document.createElement('button')
  done.textContent = ui('关闭', 'Close')
  dialog.append(image, save, done)
  return new Promise<void>(resolve => {
    const close = () => resolve()
    signal.addEventListener('abort', close, { once: true })
    done.onclick = close
    dialog.oncancel = close
    show(dialog, signal, guest)
  }).finally(() => dialog.remove())
}
