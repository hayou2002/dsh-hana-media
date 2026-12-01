// routes.js — 多媒体设置与生成路由（前缀 /api/hana-media）。
import fs from 'node:fs'
import path from 'node:path'
import { readFileSync } from 'node:fs'

export const API_PREFIX = '/api/hana-media'

const MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm',
  mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg',
}

function makeSend(res) {
  return (code, obj) => {
    try { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)) } catch { /* closed */ }
  }
}

async function readBody(req, limit = 4 * 1024 * 1024) {
  const chunks = []; let size = 0
  for await (const chunk of req) {
    const b = Buffer.from(chunk); size += b.length
    if (size > limit) throw new Error('body too large')
    chunks.push(b)
  }
  const text = Buffer.concat(chunks).toString('utf8')
  if (!text.trim()) return {}
  const parsed = JSON.parse(text)
  return parsed && typeof parsed === 'object' ? parsed : {}
}

function serveGenerated(res, manager, filename, req) {
  let filePath
  try { filePath = manager.generatedFilePath(filename) } catch (err) { return makeSend(res)(400, { error: err.message }) }
  let stat
  try { stat = fs.statSync(filePath) } catch { return makeSend(res)(404, { error: 'not found' }) }
  const ext = path.extname(filename).slice(1).toLowerCase()
  const mime = MIME[ext] || 'application/octet-stream'
  const total = stat.size
  const range = req.headers && req.headers.range
  if (range) {
    const match = range.match(/bytes=(\d*)-(\d*)/)
    if (!match) { res.writeHead(416); res.end(); return }
    const start = match[1] ? parseInt(match[1], 10) : 0
    const end = match[2] ? parseInt(match[2], 10) : total - 1
    if (start > end || start < 0 || end >= total) { res.writeHead(416); res.end(); return }
    res.writeHead(206, {
      'Content-Type': mime,
      'Content-Range': 'bytes ' + start + '-' + end + '/' + total,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400',
    })
    fs.createReadStream(filePath, { start, end }).pipe(res)
    return
  }
  res.writeHead(200, { 'Content-Type': mime, 'Content-Length': String(total), 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400' })
  fs.createReadStream(filePath).pipe(res)
}

export function registerMediaRoutes(ctx, manager) {
  ctx.inject(['webServer'], (cctx) => {
    const ws = cctx.webServer
    if (!ws || typeof ws.register !== 'function') return
    const admit = (req, hostPeer) => {
      try {
        const connection = cctx.get('connection')
        const admission = hostPeer && hostPeer.length ? { peer: hostPeer[0] } : (connection && typeof connection.admit === 'function' ? connection.admit(req) : undefined)
        if (!admission) return true
        if (admission.rejection) return false
        const kind = admission.peer && admission.peer.principal && admission.peer.principal.kind
        if (kind && kind !== 'owner') return false
        return true
      } catch { return false }
    }
    cctx.effect(() => ws.register({
      kind: 'prefix',
      path: API_PREFIX,
      auth: 'required',
      handler: async (req, res, ...hostPeer) => {
        const send = makeSend(res)
        if (!admit(req, hostPeer)) return send(403, { error: 'forbidden' })
        const url = new URL(req.url || '/', 'http://localhost')
        const sub = url.pathname.startsWith(API_PREFIX) ? url.pathname.slice(API_PREFIX.length) || '/' : '/'
        const method = req.method || 'GET'
        try {
          const genMatch = sub.match(/^\/generated\/(.+)$/)
          if (genMatch && method === 'GET') return serveGenerated(res, manager, decodeURIComponent(genMatch[1]), req)

          if (method === 'GET' && sub === '/state') {
            manager.reload()
            return send(200, { settings: manager.getSettingsPublic(), tasks: manager.listTasks(60), meta: { root: manager.paths.root } })
          }
          if (method === 'GET' && sub === '/providers') {
            manager.reload()
            const capability = url.searchParams.get('capability') || 'image'
            return send(200, manager.listProviders(capability))
          }
          if (method === 'PUT' && sub === '/settings') {
            const body = await readBody(req)
            return send(200, { settings: manager.setSettings(body) })
          }
          if (method === 'POST' && sub === '/generate') {
            const body = await readBody(req)
            manager.reload()
            const kind = body.kind === 'video' ? 'video' : 'image'
            const result = await manager.generate(kind, body)
            return send(200, result)
          }
          if (method === 'POST' && sub === '/transcribe') {
            const body = await readBody(req)
            manager.reload()
            return send(200, await manager.transcribe(body))
          }
          if (method === 'GET' && sub === '/tasks') {
            manager.reload()
            return send(200, { tasks: manager.listTasks(200) })
          }
          const taskMatch = sub.match(/^\/tasks\/([^/]+)$/)
          if (taskMatch && method === 'DELETE') {
            const ok = manager.deleteTask(decodeURIComponent(taskMatch[1]))
            return ok ? send(200, { ok: true }) : send(404, { error: 'not found' })
          }
          return send(404, { error: 'not found: ' + method + ' ' + sub })
        } catch (err) {
          return send(500, { error: String(err && err.message ? err.message : err) })
        }
      },
    }), 'dsh-hana-media: routes')
  })
}
