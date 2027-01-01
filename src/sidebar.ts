import type { SnapshotReader } from './tool.js'
import { BrowserError } from './messages.js'

import type { WebviewTag } from 'electron'

// Use the DOM listener overloads, including abortable listeners, on this custom element.
type Guest = HTMLElement & Omit<WebviewTag, keyof HTMLElement>

const uuid = /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i
const selector = '[data-sidebar-right-panel] [data-sidebar-right-tab] webview[data-sidebar-browser-frame="webview"]'

/** A real WebView navigation carries isMainFrame; omit it only in legacy mocks. */
export function isMainFrameNavigation(event: Event) {
  return (event as Event & { isMainFrame?: boolean }).isMainFrame !== false
}

export function locate(root: Document, session: string) {
  const matches = [...root.querySelectorAll<Guest>(selector)].filter(view => {
    const owner = view.closest<HTMLElement>('[data-sidebar-right-session]')
    // Floating panes remain visible when the docked column is collapsed.
    const exposed = owner?.hasAttribute('data-sidebar-right-open') || view.closest('[data-dockkit-float]') !== null
    return (
      owner?.dataset.sidebarRightSession === session &&
      exposed &&
      !view.closest('[hidden], [aria-hidden="true"]') &&
      view.checkVisibility({ visibilityProperty: true, opacityProperty: true })
    )
  })
  if (!session || matches.length !== 1)
    throw new BrowserError(
      '需要当前会话中唯一可见的内置浏览器，请在右侧栏只显示一个网页',
      'Show exactly one browser page in the current session’s sidebar.',
    )
  const view = matches[0]
  const lease = view.getAttribute('name') ?? ''
  const partition = view.getAttribute('partition') ?? ''
  const prefix = 'dsh-sidebar-browser-'
  if (
    !uuid.test(lease) ||
    !partition.startsWith(prefix) ||
    !uuid.test(partition.slice(prefix.length)) ||
    typeof view.getURL !== 'function' ||
    typeof view.executeJavaScript !== 'function'
  ) {
    throw new BrowserError(
      '内置浏览器标识或接口不匹配，请核对 DSH 版本并重新打开网页',
      'Incompatible sidebar browser. Check the DSH version and reopen the page.',
    )
  }
  const url = view.getURL()
  if (!/^https?:\/\//i.test(url))
    throw new BrowserError('请先打开 HTTP(S) 网页并等待加载完成', 'Open an HTTP(S) page and wait for it to load.')
  return { view, lease, partition, url }
}

export function sidebarReader(root: Document, read: (view: Guest) => Promise<unknown>): SnapshotReader {
  return async (session, signal) => {
    signal.throwIfAborted()
    const before = locate(root, session)
    let changed = false
    const invalidate = () => {
      changed = true
    }
    const invalidateForNavigation = (event: Event) => {
      if (isMainFrameNavigation(event)) changed = true
    }
    before.view.addEventListener('did-start-navigation', invalidateForNavigation)
    before.view.addEventListener('destroyed', invalidate)
    before.view.addEventListener('render-process-gone', invalidate)
    try {
      const result = await read(before.view)
      signal.throwIfAborted()
      const after = locate(root, session)
      if (
        changed ||
        after.view !== before.view ||
        after.url !== before.url ||
        after.lease !== before.lease ||
        after.partition !== before.partition
      ) {
        throw new BrowserError(
          '页面已变化，快照已丢弃，请重新读取',
          'Page changed. Discarded the snapshot. Take a new one.',
        )
      }
      if (typeof result !== 'string')
        throw new BrowserError('页面快照格式异常，请重新读取', 'Invalid page snapshot. Take a new one.')
      return result.slice(0, 8000)
    } finally {
      before.view.removeEventListener('did-start-navigation', invalidateForNavigation)
      before.view.removeEventListener('destroyed', invalidate)
      before.view.removeEventListener('render-process-gone', invalidate)
    }
  }
}
