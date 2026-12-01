// volcengine-video.js — 火山方舟 Seedance 视频 adapter（基于 Ark contents/generations/tasks API）。
import { createLocalTaskId } from './common.js'

const DEFAULT_BASE_URL = 'https://ark.cn-beijing.volces.com/api/v3'

function getCredentials(ctx, params = {}) {
  const creds = (ctx && ctx.credentials) || {}
  if (!creds.apiKey) throw new Error('未配置 provider "' + (params.credentialProviderId || params.providerId || 'volcengine') + '" 的 API Key')
  return creds
}
function baseOf(baseUrl) { return String(baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '') }

export const volcengineVideoAdapter = {
  id: 'volcengine-video',
  protocolId: 'volcengine-video',
  name: '火山方舟 Seedance',
  types: ['video'],
  capabilities: { ratios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'], resolutions: ['480p', '720p', '1080p'] },
  async checkAuth(ctx) { const creds = (ctx && ctx.credentials) || {}; return creds.apiKey ? { ok: true } : { ok: false, message: '未配置 API Key' } },
  async submit(params, ctx = {}) {
    const creds = getCredentials(ctx, params)
    const providerDefaults = ctx.providerDefaults || {}
    const modelId = params.modelId || params.model || providerDefaults.model || 'doubao-seedance-1-0-pro-250528'
    const content = [{ type: 'text', text: params.prompt }]
    const image = params.image
    const firstImage = Array.isArray(image) ? image[0] : image
    if (firstImage) {
      // 本地绝对路径 → base64 data URL；URL 直接透传
      let url = firstImage
      const fs = await import('node:fs')
      const path = await import('node:path')
      if (typeof firstImage === 'string' && path.isAbsolute(firstImage) && fs.existsSync(firstImage)) {
        const buf = fs.readFileSync(firstImage)
        const ext = path.extname(firstImage).slice(1).toLowerCase()
        const mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }[ext] || 'image/png'
        url = 'data:' + mime + ';base64,' + buf.toString('base64')
      }
      content.push({ type: 'image_url', image_url: { url } })
    }
    const text = params.prompt || ''
    const ratioHint = params.aspect_ratio || params.aspectRatio || params.ratio
    const resHint = params.video_resolution || params.resolution
    const durationHint = params.duration
    // Seedance 支持在 prompt 末尾追加 --ratio / --resolution / --duration 参数
    let textWithArgs = text
    if (ratioHint) textWithArgs += ' --ratio ' + ratioHint
    if (resHint) textWithArgs += ' --resolution ' + resHint
    if (durationHint) textWithArgs += ' --duration ' + durationHint
    content[0].text = textWithArgs
    const body = { model: modelId, content }
    const res = await fetch(baseOf(creds.baseUrl) + '/contents/generations/tasks', { method: 'POST', headers: { Authorization: 'Bearer ' + creds.apiKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (!res.ok) { let msg = 'API error ' + res.status; try { const err = await res.json(); if (err.error && err.error.message) msg = msg + ': ' + err.error.message } catch { /* ignore */ } throw new Error(msg) }
    const data = await res.json()
    const taskId = (data && (data.id || data.task_id)) || createLocalTaskId()
    return { taskId }
  },
  async query(taskId, ctx = {}) {
    const creds = getCredentials(ctx, { providerId: 'volcengine' })
    const res = await fetch(baseOf(creds.baseUrl) + '/contents/generations/tasks/' + encodeURIComponent(taskId), { headers: { Authorization: 'Bearer ' + creds.apiKey } })
    if (!res.ok) throw new Error('API error ' + res.status)
    const data = await res.json()
    const status = String((data && data.status) || '').toLowerCase()
    if (['failed', 'cancelled', 'canceled'].includes(status)) return { status: 'failed', error: (data && data.error && data.error.message) || 'Seedance video generation failed' }
    if (status !== 'succeeded') return { status: 'pending' }
    const videoUrl = data && data.content && data.content.video_url
    if (!videoUrl) return { status: 'pending' }
    const fs = await import('node:fs')
    const path = await import('node:path')
    const vr = await fetch(videoUrl)
    if (!vr.ok) throw new Error('download video failed ' + vr.status)
    const buffer = Buffer.from(await vr.arrayBuffer())
    const dir = path.join(ctx.dataDir, 'generated')
    fs.mkdirSync(dir, { recursive: true })
    const filename = taskId + '.mp4'
    await fs.promises.writeFile(path.join(dir, filename), buffer)
    return { status: 'success', files: [filename] }
  },
}
