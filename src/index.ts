import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-app-boot'
import type { ConnectionRpcHandler, HostConnectionHandle } from '@deepseek-ai/dsh-client-connection'
import type { Action } from './actions.js'
import { actionTools, snapshotTool } from './tool.js'

export const name = 'dsh-built-in-browser'
export const inject = ['profileContext', 'tools', 'connection', 'webServer']

interface Pending {
  id: string
  action?: Action
  peerId?: string
  finish: (value: string | Error) => void
}

export function apply(ctx: Context) {
  // Only the Desktop launcher provisions native sidebar guests.
  if (ctx.get('profileContext')?.name !== 'desktop') return
  // The client module's type augmentation also types this host-side lookup.
  const connection = ctx.get('connection') as unknown as HostConnectionHandle
  const pending = new Map<string, Pending>()
  const handle: ConnectionRpcHandler = async (method, body, signal, peer) => {
    const denied = { ok: false as const, error: {
      code: 'sidebar/invalid', message: '请求无效或已过期', details: {},
    } }
    if (peer.principal.kind !== 'owner' || signal.aborted ||
        !body || typeof body !== 'object' || !('session' in body) ||
        typeof body.session !== 'string') return denied
    const job = pending.get(body.session)
    if (method === 'leave') {
      if (job && !job.peerId) job.finish(new Error('已离开原会话，操作未执行，请返回后重新发起'))
      return { ok: true, value: null }
    }
    if (method === 'poll') {
      if (!job || job.peerId) return { ok: true, value: null }
      job.peerId = peer.id
      return { ok: true, value: job.action ? { id: job.id, action: job.action } : job.id }
    }
    if (!job?.peerId || job.peerId !== peer.id || !('id' in body) || body.id !== job.id) return denied
    if (method === 'active') return { ok: true, value: true }
    if (method !== 'reply') return denied
    const text = 'text' in body ? body.text : null
    if (typeof text === 'string' && text.length <= 8000) {
      job.finish('failed' in body && body.failed === true ? new Error(text) : text)
    }
    else job.finish(new Error('用户取消或内置页面不可用'))
    return { ok: true, value: null }
  }
  connection.rpc.handle('/dsh-built-in-browser-v1', handle)
  ctx.effect(() => () => {
    for (const job of pending.values()) job.finish(new Error('插件已停用'))
  }, 'sidebar: pending snapshots')
  const send = (session: string, signal: AbortSignal, action?: Action) => new Promise<string>((resolve, reject) => {
    if (pending.has(session)) throw new Error('当前会话正在等待浏览器操作')
    const cancel = () => finish(new Error('任务已取消'))
    const timer = setTimeout(() => finish(new Error('内置浏览器请求超时')), 30000)
    const claimTimer = setTimeout(() => {
      if (!pending.get(session)?.peerId) finish(new Error('当前会话未在前台响应，操作未执行，请返回后重新发起'))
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
    pending.set(session, { id: crypto.randomUUID(), action, finish })
  })
  ctx.tools.register(snapshotTool(send))
  for (const tool of actionTools(send)) ctx.tools.register(tool)
}
