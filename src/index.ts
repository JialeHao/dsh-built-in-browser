import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-app-boot'
import type { ConnectionRpcHandler, HostConnectionHandle } from '@deepseek-ai/dsh-client-connection'
import type { Action } from './actions.js'
import { actionTools, snapshotTool } from './tool.js'
import { hostText, type Language } from './messages.js'

export const name = 'dsh-built-in-browser'
export const inject = ['profileContext', 'tools', 'connection', 'webServer']

interface Pending {
  id: string
  action?: Action
  peerId?: string
  locale?: Language
  finish: (value: string | Error) => void
}

export function apply(ctx: Context) {
  // Only the Desktop launcher provisions native sidebar guests.
  if (ctx.get('profileContext')?.name !== 'desktop') return
  // The client module's type augmentation also types this host-side lookup.
  const connection = ctx.get('connection') as unknown as HostConnectionHandle
  const pending = new Map<string, Pending>()
  let foreground: { session: string; locale: Language } | undefined
  const languageFor = (session: string) =>
    pending.get(session)?.locale ?? (foreground?.session === session ? foreground.locale : undefined)
  const handle: ConnectionRpcHandler = async (method, body, signal, peer) => {
    const locale =
      body && typeof body === 'object' && 'locale' in body && (body.locale === 'zh' || body.locale === 'en')
        ? body.locale
        : undefined
    const denied = {
      ok: false as const,
      error: {
        code: 'sidebar/invalid',
        message: hostText(locale, '请求无效或已过期', 'Invalid or expired request.'),
        details: {},
      },
    }
    if (
      peer.principal.kind !== 'owner' ||
      signal.aborted ||
      !body ||
      typeof body !== 'object' ||
      !('session' in body) ||
      typeof body.session !== 'string'
    )
      return denied
    const job = pending.get(body.session)
    if (method === 'leave') {
      if (job && !job.peerId)
        job.finish(
          new Error(
            hostText(
              job.locale ?? locale,
              '已离开原会话，操作未执行，请返回后重新发起',
              'Session changed. Return to the original session and try again.',
            ),
          ),
        )
      if (foreground?.session === body.session) foreground = undefined
      return { ok: true, value: null }
    }
    if (method === 'poll') {
      if (locale) foreground = { session: body.session, locale }
      if (!job || job.peerId) return { ok: true, value: null }
      if ('ambiguous' in body && body.ambiguous === true) {
        job.finish(
          new Error(
            hostText(
              locale ?? job.locale,
              '当前会话属于多个工作区，操作未执行，请在单一工作区内重新打开会话',
              'No action taken. Reopen this session in a single workspace.',
            ),
          ),
        )
        return { ok: true, value: null }
      }
      job.peerId = peer.id
      job.locale = locale ?? job.locale
      return { ok: true, value: job.action ? { id: job.id, action: job.action } : job.id }
    }
    if (!job?.peerId || job.peerId !== peer.id || !('id' in body) || body.id !== job.id) return denied
    if (method === 'active') return { ok: true, value: true }
    if (method !== 'reply') return denied
    const text = 'text' in body ? body.text : null
    if (typeof text === 'string' && text.length <= 8000) {
      job.finish('failed' in body && body.failed === true ? new Error(text) : text)
    } else
      job.finish(
        new Error(
          hostText(
            locale ?? job.locale,
            '用户取消或内置页面不可用',
            'Cancelled or the sidebar page is no longer available.',
          ),
        ),
      )
    return { ok: true, value: null }
  }
  connection.rpc.handle('/dsh-built-in-browser-v1', handle)
  ctx.effect(
    () => () => {
      foreground = undefined
      for (const job of pending.values()) job.finish(new Error(hostText(job.locale, '插件已停用', 'Plugin disabled.')))
    },
    'sidebar: pending snapshots',
  )
  const send = (session: string, signal: AbortSignal, action?: Action) =>
    new Promise<string>((resolve, reject) => {
      const failure = (zh: string, en: string) => new Error(hostText(languageFor(session), zh, en))
      if (pending.has(session))
        throw failure('当前会话正在等待浏览器操作', 'A browser request is pending in this session.')
      const cancel = () => finish(failure('任务已取消', 'Task cancelled.'))
      const timer = setTimeout(
        () => finish(failure('内置浏览器请求超时', 'Sidebar request timed out. Check the page before retrying.')),
        30000,
      )
      const claimTimer = setTimeout(() => {
        if (!pending.get(session)?.peerId)
          finish(
            failure(
              '当前会话未在前台响应，操作未执行，请返回 DSH 对话区后重新发起',
              'No action taken. Focus this conversation in DSH Desktop and try again.',
            ),
          )
      }, 3500)
      function finish(value: string | Error) {
        clearTimeout(claimTimer)
        clearTimeout(timer)
        signal.removeEventListener('abort', cancel)
        pending.delete(session)
        if (typeof value === 'string') resolve(value)
        else reject(value)
      }
      signal.addEventListener('abort', cancel, { once: true })
      pending.set(session, { id: crypto.randomUUID(), action, finish, locale: languageFor(session) })
    })
  ctx.tools.register(snapshotTool(send))
  for (const tool of actionTools(send, languageFor)) ctx.tools.register(tool)
}
