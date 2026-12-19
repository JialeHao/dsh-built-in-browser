import type { SnapshotReader } from './tool.js'

interface Guest extends HTMLElement {
  canGoBack(): boolean
  canGoForward(): boolean
  goBack(): void
  goForward(): void
  reload(): void
  capturePage(): Promise<{ isEmpty(): boolean; toDataURL(): string }>
  getURL(): string
  loadURL(url: string): Promise<void>
  executeJavaScript(script: string): Promise<unknown>
}

const uuid = /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i
const selector = '[data-sidebar-right-panel][data-sidebar-right-open] [data-sidebar-right-tab] webview[data-sidebar-browser-frame="webview"]'

export function locate(root: Document, session: string) {
  const matches = [...root.querySelectorAll<Guest>(selector)].filter(view =>
    view.closest<HTMLElement>('[data-sidebar-right-session]')?.dataset.sidebarRightSession === session &&
    !view.closest('[hidden]') && view.checkVisibility({ visibilityProperty: true, opacityProperty: true })
  )
  if (!session || matches.length !== 1) throw new Error('需要当前会话中唯一可见的内置浏览器')
  const view = matches[0]
  const lease = view.getAttribute('name') ?? ''
  const partition = view.getAttribute('partition') ?? ''
  const prefix = 'dsh-sidebar-browser-'
  if (!uuid.test(lease) || !partition.startsWith(prefix) || !uuid.test(partition.slice(prefix.length)) ||
      typeof view.getURL !== 'function' || typeof view.executeJavaScript !== 'function') {
    throw new Error('内置浏览器标识或接口不匹配')
  }
  const url = view.getURL()
  if (!/^https?:\/\//i.test(url)) throw new Error('请先打开 HTTP(S) 网页')
  return { view, lease, partition, url }
}

// Fixed script only. Never interpolate tool arguments or read form values.
const snapshot = 'document.body?.innerText.slice(0, 8000) ?? ""'

export function sidebarReader(root: Document, read = (view: Guest) => view.executeJavaScript(snapshot)): SnapshotReader {
  return async (session, signal) => {
    signal.throwIfAborted()
    const before = locate(root, session)
    let changed = false
    const invalidate = () => { changed = true }
    const events = ['did-start-navigation', 'destroyed', 'render-process-gone']
    for (const event of events) before.view.addEventListener(event, invalidate)
    try {
      const result = await read(before.view)
      signal.throwIfAborted()
      const after = locate(root, session)
      if (changed || after.view !== before.view || after.url !== before.url ||
          after.lease !== before.lease || after.partition !== before.partition) {
        throw new Error('页面已变化，快照已丢弃')
      }
      if (typeof result !== 'string') throw new Error('页面快照格式异常')
      return result.slice(0, 8000)
    } finally {
      for (const event of events) before.view.removeEventListener(event, invalidate)
    }
  }
}
