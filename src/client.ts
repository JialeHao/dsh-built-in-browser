import { Preferences, needsReview } from './preferences.js'
import { registerSettings } from './settings.js'
import type { Context } from '@deepseek-ai/cordis'
import type { ConnectionHandle } from '@deepseek-ai/dsh-client-connection/client'
import { inspect, prepare, validate, type Action } from './actions.js'
import { locate, sidebarReader } from './sidebar.js'

export const inject = ['connection', 'workspaces', 'sidebarRight', 'slots']

interface WorkspaceList {
  getSnapshot(): {
    phase: string
    items: readonly { path: string; sessionIds: readonly string[] }[]
  }
  subscribe(listener: () => void): () => void
}

// Mirror the desktop guest's storage scope without sending local paths over RPC.
function workspaceKey(list: WorkspaceList, session: string) {
  const snapshot = list.getSnapshot()
  if (snapshot.phase !== 'ready') return
  const owners = snapshot.items.filter(item => item.sessionIds.includes(session))
  if (owners.length > 1) return
  return owners.length ? 'cwd:' + owners[0].path : 'session:' + session
}

interface Sidebar {
  commandTarget(element: null): { sessionId: string } | undefined
  openTabs: { getSnapshot(): { sessionId: string; kind: string }[] }
  openTab(kind: 'browser', options: { params: { url: string } }): void
}

function currentSession(sidebar: Sidebar) {
  if (!document.hasFocus() || document.visibilityState !== 'visible') return
  return sidebar.commandTarget(null)?.sessionId
}

function review(text: string, signal: AbortSignal, action: boolean, preferences: Preferences, sessionKey: string) {
  const key = action ? 'execute' : 'send'
  const sensitive = needsReview(key, text)
  if (!sensitive && preferences.enabled(key, sessionKey)) return text
  const dialog = document.createElement('dialog')
  const label = document.createElement('p')
  label.textContent = action ? '允许在当前 DSH 右侧栏执行以下操作吗？' : '允许将以下网页文字发送给当前 DSH 会话的模型吗？请先删除敏感内容。'
  const preview = document.createElement('textarea')
  preview.readOnly = action
  preview.rows = action ? 5 : 14
  preview.cols = 56
  preview.maxLength = 8000
  preview.value = text
  const cancel = document.createElement('button')
  cancel.textContent = '取消'
  const send = document.createElement('button')
  send.textContent = action ? '执行一次' : '发送预览内容'
  dialog.append(label, preview, document.createElement('br'), cancel, send)
  const automatic = document.createElement('button')
  automatic.textContent = '本会话自动执行并发送'
  if (!sensitive) {
    const note = document.createElement('p')
    note.textContent = '开启后，本窗口当前会话的后续网页操作和正文发送将自动进行，可能包含私密内容。可在插件设置中恢复确认。'
    dialog.append(note, automatic)
  }
  document.body.append(dialog)
  return new Promise<string | null>((resolve, reject) => {
    const stop = () => resolve(null)
    signal.addEventListener('abort', stop, { once: true })
    cancel.onclick = stop
    dialog.oncancel = stop
    automatic.onclick = event => {
      if (!event.isTrusted || signal.aborted || sensitive) return
      preferences.allowSession(sessionKey)
      resolve(preview.value)
    }
    send.onclick = event => {
      if (event.isTrusted && !signal.aborted) resolve(preview.value)
    }
    try {
      dialog.showModal()
    } catch (error) {
      reject(error)
    }
  }).finally(() => dialog.remove())
}

export function apply(ctx: Context) {
  const desktop = (window as Window & { dshDesktop?: { protocolVersion: number; browser?: unknown } }).dshDesktop
  if (desktop?.protocolVersion !== 1 || !desktop.browser) return
  // Cordis merges host and renderer declarations for the same service name.
  const connection = ctx.get('connection') as unknown as ConnectionHandle
  const { list } = ctx.get('workspaces') as { list: WorkspaceList }
  const sidebar = ctx.get('sidebarRight') as Sidebar
  const preferences = new Preferences()
  registerSettings(ctx.get('slots') as Parameters<typeof registerSettings>[0], preferences)
  const activeSession = () => currentSession(sidebar)

  ctx.effect(() => {
    const lifetime = new AbortController()
    async function call(method: string, payload: object) {
      const result = await connection.rpc.call('/dsh-built-in-browser', method, payload,
        AbortSignal.any([lifetime.signal, AbortSignal.timeout(5000)]))
      if (!result.ok) throw new Error(result.error.message)
      return result.value
    }
    async function poll() {
      const session = activeSession()
      if (!session || connection.state.getSnapshot() !== 'connected') return
      const key = workspaceKey(list, session)
      if (!key) return
      const response = await call('poll', { session })
      const job = typeof response === 'string'
        ? { id: response }
        : response as { id: string; action?: Action }
      if (!job) return
      const { id, action } = job
      if (typeof id !== 'string') return
      const request = new AbortController()
      const signal = AbortSignal.any([request.signal, lifetime.signal, AbortSignal.timeout(29000)])
      const cancel = () => request.abort()
      const sessionKey = JSON.stringify([key, session])
      const confirm = (content: string, isAction: boolean) =>
        review(content, signal, isAction, preferences, sessionKey)
      let text: string | null = null
      try {
        signal.throwIfAborted()
        if (activeSession() !== session || workspaceKey(list, session) !== key) return
        const unsubscribe = list.subscribe(() => {
          if (workspaceKey(list, session) !== key) cancel()
        })
        signal.addEventListener('abort', unsubscribe, { once: true })
        window.addEventListener('blur', cancel, { signal })
        const hasBrowser = () => sidebar.openTabs.getSnapshot().some(tab =>
          tab.sessionId === session && tab.kind === 'browser')
        const monitor = async () => {
          if (signal.aborted) return
          try {
            if (activeSession() !== session || !await call('active', { session, id })) return cancel()
            if (!signal.aborted) setTimeout(monitor, 1000)
          } catch { cancel() }
        }
        void monitor()
        if (action?.kind === 'open' && !hasBrowser()) {
          validate(action)
          const consent = await confirm('在新内置标签页打开 ' + action.url, true)
          if (consent === null || !await call('active', { session, id })) return
          if (signal.aborted || activeSession() !== session || hasBrowser()) return
          sidebar.openTab('browser', { params: { url: action.url } })
          text = '已请求打开内置标签页，请读取快照确认加载结果'
          return
        }
        const { view, url } = locate(document, session)
        view.addEventListener('did-start-navigation', cancel, { signal })
        view.addEventListener('destroyed', cancel, { signal })
        if (action) {
          const operation = prepare(view, action)
          const approved = await confirm(operation.prompt, true)
          if (approved === null || !await call('active', { session, id })) return
          const current = locate(document, session)
          if (signal.aborted || activeSession() !== session || current.view !== view || current.url !== url) return
          await operation.run()
          text = '已执行一次，请读取新快照确认结果'
          return
        }
        let accept: (() => void) | undefined
        const read = sidebarReader(document, async target => {
          const result = await inspect(target)
          accept = result.accept
          return result.text
        })
        const snapshot = await new Promise<string>((resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), { once: true })
          read(session, signal).then(resolve, reject)
        })
        signal.throwIfAborted()
        const approved = await confirm(snapshot, false)
        if (approved === null || !await call('active', { session, id })) return
        if (!signal.aborted && activeSession() === session && locate(document, session).view === view) {
          accept?.()
          text = approved
        }
      } finally {
        cancel()
        if (!lifetime.signal.aborted) await call('reply', { session, id, text })
      }
    }
    let timer: ReturnType<typeof setTimeout>
    async function tick() {
      try {
        await poll()
      } catch {
        // A disconnected client retries on the next tick without logging page content.
      }
      if (!lifetime.signal.aborted) timer = setTimeout(tick, 1000)
    }
    void tick()
    return () => {
      lifetime.abort()
      clearTimeout(timer)
    }
  }, 'sidebar: desktop requests')
}
