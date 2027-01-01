// This module runs only in the isolated test window. It supplies the three
// desktop services around the real DSH WebView presentation and built client.
import { ElectronWebviewPresentation } from '@deepseek-ai/dsh-client-ui-sidebar-browser/src/client/electron/ElectronWebviewPresentation.ts'

export function start(manual, partition, url) {
  const sessionId = 'fixture'
  const area = document.querySelector('main')
  area.dataset.sidebarRightSession = sessionId
  const presentation = new ElectronWebviewPresentation({ mounted() {}, unmounted() {} })
  presentation.mount('viewport')
  const mounted = new Set()
  const tabs = []
  let guest
  let session = sessionId
  let pending
  let reply
  let active = true
  let stop
  const services = {
    slots: { inject() {} },
    sidebarRight: {
      commandTarget: () => ({ sessionId: session }),
      openTabs: { getSnapshot: () => tabs },
      mounted: {
        subscribe(fn) {
          mounted.add(fn)
          return () => mounted.delete(fn)
        },
      },
      openTab(kind, { params }) {
        if (kind !== 'browser' || params.url !== url || tabs.length) throw new Error('Invalid test navigation')
        tabs.push({ kind, sessionId })
        guest = presentation.createElement({ partition, lease: crypto.randomUUID() })
        guest.addEventListener('dom-ready', () => guest.loadURL(url), { once: true })
        presentation.present(guest)
      },
    },
    workspaces: {
      list: {
        getSnapshot: () => ({ phase: 'ready', items: [{ path: '/test', sessionIds: [sessionId] }] }),
        subscribe: () => () => {},
      },
    },
    connection: {
      state: { getSnapshot: () => 'connected' },
      rpc: {
        async call(_channel, method, payload) {
          let value = null
          if (payload.session === sessionId) {
            if (method === 'poll' && pending) {
              value = pending
              pending = null
            }
            if (method === 'active') value = active
            if (method === 'reply') reply = payload
          }
          return { ok: true, value }
        },
      },
    },
  }
  localStorage.setItem('dsh-built-in-browser.auto.enabled', String(!manual))
  window.dshDesktop = { protocolVersion: 1, browser: {} }
  window.client.apply({
    get: name => services[name],
    effect(init) {
      stop = init()
    },
  })
  window.fixture = {
    request(action) {
      reply = null
      active = true
      const id = crypto.randomUUID()
      pending = action ? { id, action } : id
      window.dispatchEvent(new Event('focus'))
    },
    get reply() {
      return reply
    },
    get guest() {
      return guest
    },
    switchSession() {
      session = 'other'
      for (const fn of mounted) fn()
    },
    cancel() {
      active = false
    },
    stop() {
      stop()
    },
    disposed() {
      return !mounted.size && guest?.isConnected && !document.querySelector('dialog')
    },
  }
}
