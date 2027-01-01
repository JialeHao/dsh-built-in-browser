import type { Context } from '@deepseek-ai/cordis'
import type { ConnectionHandle } from '@deepseek-ai/dsh-client-connection/client'
import type { WorkspaceSource } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-browser/client'
import type { DesktopBrowserBridge } from '@deepseek-ai/dsh-client-ui-sidebar-browser/types'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { invalidate, isPrivateHost, readReady, prepare, validateURL, type Action } from './actions.js'
import { BrowserError, language, ui } from './messages.js'
import { Preferences, redact } from './preferences.js'
import { previewImage, review } from './review.js'
import { registerSettings } from './settings.js'
import { isMainFrameNavigation, locate, sidebarReader } from './sidebar.js'

export const inject = ['connection', 'workspaces', 'sidebarRight', 'slots']

type Sidebar = Pick<Context['sidebarRight'], 'commandTarget' | 'openTabs' | 'openTab' | 'mounted'>

// Mirror the desktop guest's storage scope without sending local paths over RPC.
function workspaceKey(list: WorkspaceSource, session: SessionId) {
  const snapshot = list.getSnapshot()
  if (snapshot.phase !== 'ready') return
  const owners = snapshot.items.filter(item => item.sessionIds.includes(session))
  if (owners.length > 1) return null
  return owners.length ? 'cwd:' + owners[0].path : 'session:' + session
}

function currentSession(sidebar: Sidebar) {
  if (!document.hasFocus() || document.visibilityState !== 'visible') return
  return sidebar.commandTarget(null)?.sessionId
}

type Target = ReturnType<typeof locate>

interface Request {
  session: string
  sessionKey: string
  signal: AbortSignal
  lifetime: AbortSignal
  paused: WeakSet<Element>
  guest?: Target['view']
  cancel(): void
  active(): Promise<boolean>
  visible(): boolean
  approve(text: string, privatePage: boolean, oneTime?: boolean, origin?: string): Promise<string | null>
}

function monitor(request: Request) {
  const { signal, cancel } = request
  let timer: ReturnType<typeof setTimeout>
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
  async function check() {
    if (signal.aborted) return
    try {
      if (!request.visible() || !(await request.active())) return cancel()
      if (!signal.aborted) timer = setTimeout(check, 1000)
    } catch {
      cancel()
    }
  }
  void check()
}

// A guest call can outlive its request. Stop waiting without replaying it.
function cancellable<T>(signal: AbortSignal, start: () => Promise<T>) {
  return new Promise<T>((resolve, reject) => {
    signal.throwIfAborted()
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    start().then(resolve, reject)
  })
}

async function openTab(request: Request, sidebar: Sidebar, address: string) {
  const url = validateURL(address)
  const consent = await request.approve(
    ui('在新内置标签页打开 ', 'Open in a new sidebar tab ') + url,
    isPrivateHost(url),
  )
  if (consent === null || !request.visible()) return null
  sidebar.openTab('browser', { params: { url } })
  return ui(
    '已请求打开内置标签页，请读取快照确认加载结果',
    'Requested a new sidebar tab. Take a snapshot to verify loading.',
  )
}

const navigation = new Set<Action['kind']>(['open', 'back', 'forward', 'reload'])
const oneTime = new Set<Action['kind']>([...navigation, 'select', 'hover', 'press', 'screenshot'])

async function act(request: Request, target: Target, scope: string, action: Action, beginNavigation: () => void) {
  const { view, url } = target
  const { signal, paused } = request
  const operation = prepare(view, action, scope, signal)
  const privatePage = isPrivateHost(action.kind === 'open' ? action.url : url) || !!operation.destination
  const consent = await request.approve(operation.prompt, privatePage, paused.has(view) || oneTime.has(action.kind))
  if (consent === null || !request.visible()) return null
  if (navigation.has(action.kind)) beginNavigation()
  paused.delete(view)
  const result = await cancellable<unknown>(signal, operation.run)
  if (action.kind === 'screenshot') {
    if (
      typeof result !== 'string' ||
      !result.startsWith('data:image/png;base64,') ||
      !request.visible() ||
      !(await request.active()) ||
      !request.visible()
    )
      return null
    await previewImage(result, signal, view)
    return request.visible()
      ? ui('已在本地预览截图，图片未发送给模型', 'Previewed locally. No image was sent to the model.')
      : null
  }
  if (action.kind === 'wait' && !request.visible()) return null
  return ui('已执行一次，请读取新快照确认结果', 'Ran once. Take a new snapshot to verify the result.')
}

async function snapshot(request: Request, { view, url }: Target, scope: string) {
  const { session, signal, lifetime, paused } = request
  let accept: (() => void) | undefined
  const read = sidebarReader(document, async guest => {
    const result = await readReady(guest, scope, lifetime, signal, request.visible)
    accept = result.accept
    return result.text
  })
  const text = await cancellable(signal, () => read(session, signal))
  if (!request.visible()) return null
  const approved = await request.approve(text, isPrivateHost(url), paused.has(view), new URL(url).origin)
  if (approved === null || !request.visible()) return null
  paused.delete(view)
  accept?.()
  return redact(approved).slice(0, 8000)
}

function dispatch(request: Request, sidebar: Sidebar, action?: Action) {
  const { session, sessionKey, signal, cancel, visible: inSession } = request
  const hasBrowser = () =>
    sidebar.openTabs.getSnapshot().some(tab => tab.sessionId === session && tab.kind === 'browser')
  if (action?.kind === 'open' && !hasBrowser()) {
    request.visible = () => inSession() && !hasBrowser()
    return openTab(request, sidebar, action.url)
  }

  const target = locate(document, session)
  const { view, url, lease, partition } = target
  request.guest = view
  const scope = JSON.stringify([sessionKey, lease, partition, url])
  request.visible = () => {
    if (!inSession()) return false
    const current = locate(document, session)
    return current.view === view && current.url === url && current.lease === lease && current.partition === partition
  }
  for (const event of ['render-process-gone', 'focus', 'pointerdown', 'destroyed']) {
    view.addEventListener(event, cancel, { signal })
  }
  const onNavigation = (event: Event) => {
    if (isMainFrameNavigation(event)) cancel()
  }
  view.addEventListener('did-start-navigation', onNavigation, { signal })
  if (!action) return snapshot(request, target, scope)
  // Keep watching for unexpected reloads until the last check before navigation.
  return act(request, target, scope, action, () => {
    view.removeEventListener('did-start-navigation', onNavigation)
    request.visible = inSession
  })
}

function failure(error: unknown, action?: Action) {
  if (error instanceof BrowserError) return error.message
  return action
    ? ui(
        '操作未能确认，请检查右侧栏和宿主版本，重新读取快照后核实结果',
        'Check the sidebar and desktop version. Take a new snapshot before retrying.',
      )
    : ui(
        '快照不可用，请确认当前会话右侧栏只有一个已加载的网页',
        'Snapshot unavailable. Keep one loaded page visible in the current sidebar.',
      )
}

export function apply(ctx: Context) {
  const desktop = (window as Window & { dshDesktop?: { protocolVersion: number; browser?: DesktopBrowserBridge } })
    .dshDesktop
  if (desktop?.protocolVersion !== 1 || !desktop.browser) return
  // Cordis merges host and renderer declarations for the same service name.
  const connection = ctx.get('connection') as unknown as ConnectionHandle
  const workspaces = ctx.get('workspaces')
  const sidebarService = ctx.get('sidebarRight')
  const slots = ctx.get('slots')
  if (!workspaces || !sidebarService || !slots) return
  const sidebar: Sidebar = sidebarService
  const { list } = workspaces
  const preferences = new Preferences()
  registerSettings(slots, preferences)

  ctx.effect(() => {
    const lifetimeController = new AbortController()
    const lifetime = lifetimeController.signal
    window.addEventListener('storage', () => preferences.refresh(), { signal: lifetime })
    const paused = new WeakSet<Element>()
    function takeover(event: Event) {
      const target = event.target
      if (!(target instanceof HTMLElement) || !target.matches('webview[data-sidebar-browser-frame="webview"]')) return
      paused.add(target)
      invalidate(target as Target['view'])
    }
    for (const event of ['pointerdown', 'focus']) {
      document.addEventListener(event, takeover, { capture: true, signal: lifetime })
    }
    async function call(method: string, payload: object) {
      lifetime.throwIfAborted()
      const controller = new AbortController()
      const abort = () => controller.abort()
      const timeout = setTimeout(abort, 5000)
      lifetime.addEventListener('abort', abort, { once: true })
      try {
        const result = await connection.rpc.call(
          '/dsh-built-in-browser-v1',
          method,
          { ...payload, locale: language() },
          controller.signal,
        )
        if (!result.ok) throw new Error(result.error.message)
        return result.value
      } finally {
        clearTimeout(timeout)
        lifetime.removeEventListener('abort', abort)
      }
    }
    async function execute(session: SessionId, key: string, id: string, action?: Action) {
      const controller = new AbortController()
      const expired = new DOMException('Request timed out', 'TimeoutError')
      const deadline = setTimeout(() => controller.abort(expired), 29000)
      const signal = AbortSignal.any([controller.signal, lifetime])
      const sessionKey = JSON.stringify([key, session])
      const request: Request = {
        session,
        sessionKey,
        lifetime,
        signal,
        paused,
        cancel: () => controller.abort(),
        active: async () => (await call('active', { session, id })) === true,
        visible: () => !signal.aborted && currentSession(sidebar) === session && workspaceKey(list, session) === key,
        async approve(text, privatePage, oneTime = false, origin) {
          const consent = await review(text, {
            signal,
            preferences,
            sessionKey,
            permission: action ? 'execute' : 'send',
            privatePage,
            oneTime,
            origin,
            guest: request.guest,
          })
          if (!consent || !request.visible() || !(await request.active()) || !request.visible()) return null
          if (consent.grant) preferences.allowSession(sessionKey, privatePage)
          return consent.text
        },
      }
      let text: string | null = null
      let failed = false
      try {
        if (!request.visible()) return
        const unsubscribe = list.subscribe(() => {
          if (workspaceKey(list, session) !== key) request.cancel()
        })
        signal.addEventListener('abort', unsubscribe, { once: true })
        signal.addEventListener('abort', sidebar.mounted.subscribe(request.cancel), { once: true })
        window.addEventListener('blur', request.cancel, { signal })
        monitor(request)
        text = await dispatch(request, sidebar, action)
      } catch (error) {
        if (!signal.aborted) {
          failed = true
          text = failure(error, action)
        }
      } finally {
        clearTimeout(deadline)
        if (signal.reason === expired) {
          failed = true
          text = ui(
            '内置浏览器请求超时，请先核对页面状态，勿重复提交',
            'Request timed out. Check the page before trying again.',
          )
        }
        request.cancel()
        if (!lifetime.aborted) await call('reply', { session, id, text, failed })
      }
    }
    let previousSession: string | undefined
    let generation = 0
    async function poll() {
      const start = generation
      const session = currentSession(sidebar)
      if (connection.state.getSnapshot() !== 'connected') return
      if (previousSession && previousSession !== session) await call('leave', { session: previousSession })
      previousSession = session
      if (!session || start !== generation || currentSession(sidebar) !== session) return
      const key = workspaceKey(list, session)
      if (key === undefined) return
      if (key === null) {
        await call('poll', { session, ambiguous: true })
        return true
      }
      const response = await call('poll', { session })
      const job = typeof response === 'string' ? { id: response } : (response as { id: string; action?: Action } | null)
      if (!job) return true
      if (typeof job.id !== 'string') return
      if (start !== generation) {
        await call('reply', { session, id: job.id, text: null })
        return
      }
      await execute(session, key, job.id, job.action)
    }
    let timer: ReturnType<typeof setTimeout>
    let idle = 0
    let running = false
    let queued = false
    function wake() {
      generation++
      idle = 0
      clearTimeout(timer)
      if (running) queued = true
      else timer = setTimeout(tick, 0)
    }
    async function tick() {
      running = true
      queued = false
      try {
        idle = (await poll()) ? Math.min(idle + 1, 3) : 0
      } catch {
        idle = 0
      }
      running = false
      // Stay below the host's 3.5 s claim deadline. Active requests keep a separate 1 s monitor.
      if (!lifetime.aborted) timer = setTimeout(tick, queued ? 0 : idle >= 3 ? 2000 : 1000)
    }
    const unsubscribe = sidebar.mounted.subscribe(wake)
    window.addEventListener('focus', wake, { signal: lifetime })
    window.addEventListener('blur', wake, { signal: lifetime })
    document.addEventListener('visibilitychange', wake, { signal: lifetime })
    void tick()
    return () => {
      unsubscribe()
      lifetimeController.abort()
      clearTimeout(timer)
    }
  }, 'sidebar: desktop requests')
}
