import { HIDDEN_EMAIL, Preferences, needsReview, redact } from './preferences.js'
import { registerSettings } from './settings.js'
import type { Context } from '@deepseek-ai/cordis'
import type { ConnectionHandle } from '@deepseek-ai/dsh-client-connection/client'
import { invalidate, isPrivateHost, readReady, prepare, validate, type Action } from './actions.js'
import { isMainFrameNavigation, locate, sidebarReader } from './sidebar.js'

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

// Prevent dialog focus restoration from looking like a manual takeover.
function parkGuestFocus() {
  const active = document.activeElement
  if (active instanceof HTMLElement && active.matches('webview[data-sidebar-browser-frame="webview"]')) active.blur()
}

function review(text: string, signal: AbortSignal, action: boolean, preferences: Preferences, sessionKey: string,
  force = false, gate = false) {
  const key = action ? 'execute' : 'send'
  preferences.refresh()
  // `locked` never offers a session grant; `gate` only asks until the session is trusted.
  const locked = force || needsReview(key, text)
  const maskedEmail = text.includes(HIDDEN_EMAIL)
  if (!locked && (gate ? preferences.trustsPrivatePages(sessionKey) : preferences.enabled(sessionKey, maskedEmail))) return text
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
  if (!locked) {
    const note = document.createElement('p')
    note.textContent = gate ? '本机或内网页面需要确认。允许本会话自动执行后，本窗口当前会话也会自动操作其他本机和内网页面，并向模型发送正文和控件列表。可在插件设置中关闭。' :
      '开启后，本窗口当前会话的后续网页操作和正文发送将自动进行，可能包含私密内容。可在插件设置中恢复确认。'
    dialog.append(note, automatic)
  }
  document.body.append(dialog)
  parkGuestFocus()
  return new Promise<string | null>((resolve, reject) => {
    const stop = () => resolve(null)
    signal.addEventListener('abort', stop, { once: true })
    cancel.onclick = stop
    dialog.oncancel = stop
    automatic.onclick = event => {
      if (!event.isTrusted || signal.aborted || locked) return
      preferences.allowSession(sessionKey, gate)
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

function previewImage(data: string, signal: AbortSignal) {
  const dialog = document.createElement('dialog')
  const image = document.createElement('img')
  image.src = data
  image.alt = '当前右侧栏网页截图，仅在本地显示'
  image.style.cssText = 'display:block;max-width:80vw;max-height:70vh'
  const save = document.createElement('a')
  save.href = data
  save.download = 'sidebar.png'
  save.textContent = '保存图片'
  const done = document.createElement('button')
  done.textContent = '关闭'
  dialog.append(image, save, done)
  document.body.append(dialog)
  parkGuestFocus()
  return new Promise<void>(resolve => {
    const close = () => resolve()
    signal.addEventListener('abort', close, { once: true })
    done.onclick = close
    dialog.oncancel = close
    dialog.showModal()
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
    window.addEventListener('storage', () => preferences.refresh(), { signal: lifetime.signal })
    const paused = new WeakSet<Element>()
    function takeover(event: Event) {
      const target = event.target
      if (!(target instanceof HTMLElement) || !target.matches('webview[data-sidebar-browser-frame="webview"]')) return
      paused.add(target)
      invalidate(target as ReturnType<typeof locate>['view'])
    }
    for (const event of ['pointerdown', 'focus']) {
      document.addEventListener(event, takeover, { capture: true, signal: lifetime.signal })
    }
    async function call(method: string, payload: object) {
      const result = await connection.rpc.call('/dsh-built-in-browser-v1', method, payload,
        AbortSignal.any([lifetime.signal, AbortSignal.timeout(5000)]))
      if (!result.ok) throw new Error(result.error.message)
      return result.value
    }
    let previousSession: string | undefined
    async function poll() {
      const session = activeSession()
      if (connection.state.getSnapshot() !== 'connected') return
      if (previousSession && previousSession !== session) {
        await call('leave', { session: previousSession })
      }
      previousSession = session
      if (!session || activeSession() !== session) return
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
      const deadline = AbortSignal.timeout(29000)
      const signal = AbortSignal.any([request.signal, lifetime.signal, deadline])
      const cancel = () => request.abort()
      const sessionKey = JSON.stringify([key, session])
      const confirm = (content: string, isAction: boolean, resume = false, gate = false) =>
        review(content, signal, isAction, preferences, sessionKey,
          resume || action?.kind === 'select' || action?.kind === 'hover' || action?.kind === 'screenshot' || action?.kind === 'press' || action?.kind === 'reload' ||
          action?.kind === 'back' || action?.kind === 'forward', gate)
      let text: string | null = null
      let failed = false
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
        let monitorTimer: ReturnType<typeof setTimeout>
        signal.addEventListener('abort', () => clearTimeout(monitorTimer), { once: true })
        let targetVisible = () => true
        const monitor = async () => {
          if (signal.aborted) return
          try {
            if (activeSession() !== session || !targetVisible() || !await call('active', { session, id })) return cancel()
            if (!signal.aborted) monitorTimer = setTimeout(monitor, 1000)
          } catch { cancel() }
        }
        void monitor()
        if (action?.kind === 'open' && !hasBrowser()) {
          validate(action)
          const consent = await confirm('在新内置标签页打开 ' + action.url, true, false, isPrivateHost(action.url))
          if (consent === null || !await call('active', { session, id })) return
          if (signal.aborted || activeSession() !== session || hasBrowser()) return
          sidebar.openTab('browser', { params: { url: action.url } })
          text = '已请求打开内置标签页，请读取快照确认加载结果'
          return
        }
        const { view, url, lease, partition } = locate(document, session)
        const scope = JSON.stringify([sessionKey, lease, partition, url])
        const stillCurrent = () => {
          if (signal.aborted || activeSession() !== session || workspaceKey(list, session) !== key) return false
          const current = locate(document, session)
          return current.view === view && current.url === url && current.lease === lease && current.partition === partition
        }
        targetVisible = stillCurrent
        const resume = paused.has(view)
        view.addEventListener('render-process-gone', cancel, { signal })
        view.addEventListener('focus', cancel, { signal })
        view.addEventListener('pointerdown', cancel, { signal })
        const mainFrameNavigation = (event: Event) => {
          if (isMainFrameNavigation(event)) cancel()
        }
        if (!action || !['open', 'back', 'forward', 'reload'].includes(action.kind)) view.addEventListener('did-start-navigation', mainFrameNavigation, { signal })
        view.addEventListener('destroyed', cancel, { signal })
        if (action) {
          const operation = prepare(view, action, scope, signal)
          // Navigation is judged by where it goes; everything else by the page it acts on.
          const gate = isPrivateHost(action.kind === 'open' ? action.url : url) || !!operation.destination
          const approved = await confirm(operation.prompt, true, resume, gate)
          if (approved === null || !await call('active', { session, id })) return
          if (!stillCurrent()) return
          if (['open', 'back', 'forward', 'reload'].includes(action.kind)) targetVisible = () => true
          paused.delete(view)
          const image = await new Promise<string | void>((resolve, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason), { once: true })
            operation.run().then(resolve, reject)
          })
          if (action.kind === 'screenshot') {
            if (!image || !stillCurrent() || !await call('active', { session, id }) || !stillCurrent()) return
            await previewImage(image, signal)
            if (stillCurrent()) text = '已在本地预览截图，图片未发送给模型'
            return
          }
          if (action.kind === 'wait' && !stillCurrent()) return
          text = '已执行一次，请读取新快照确认结果'
          return
        }
        let accept: (() => void) | undefined
        const read = sidebarReader(document, async target => {
          const result = await readReady(target, scope, lifetime.signal, signal, stillCurrent)
          accept = result.accept
          return result.text
        })
        const snapshot = await new Promise<string>((resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), { once: true })
          read(session, signal).then(resolve, reject)
        })
        signal.throwIfAborted()
        const approved = await confirm(snapshot, false, resume, isPrivateHost(url))
        if (approved === null || !await call('active', { session, id })) return
        if (stillCurrent()) {
          paused.delete(view)
          accept?.()
          text = redact(approved)
        }
      } catch (error) {
        if (!signal.aborted && !action && error instanceof Error) {
          failed = true
          text = ['页面仍在加载，请稍后重新读取快照，勿重复提交', '请在右侧栏手动完成登录或验证，再重新读取快照'].includes(error.message)
            ? error.message : '快照不可用，请确认当前会话右侧栏只有一个已加载的网页'
        } else if (!signal.aborted && action && error instanceof Error) {
          failed = true
          text = error.message === '快照已失效'
            ? '当前快照没有此编号，请重新读取并使用新编号'
            : error.message === '元素已变化或不可操作'
              ? '网页内容或控件已变化，操作未执行，请重新读取快照'
            : ['没有上一页', '没有下一页', '截图为空'].includes(error.message)
              ? error.message : '操作未能确认，请检查右侧栏和宿主版本，重新读取快照后核实结果'
        }
      } finally {
        if (deadline.aborted && signal.reason === deadline.reason) {
          failed = true
          text = '内置浏览器请求超时，请先核对页面状态，勿重复提交'
        }
        cancel()
        if (!lifetime.signal.aborted) await call('reply', { session, id, text, failed })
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
