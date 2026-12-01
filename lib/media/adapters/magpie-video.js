// magpie-video.js — magpie 本地网关视频适配器（OpenAI 风格 /v1/videos：POST 创建 → GET 轮询 → GET /content 下载）。
import { createLocalTaskId } from './common.js'
import { saveMedia } from '../download.js'

const DEFAULT_BASE_URL = 'http://127.0.0.1:3425/v1'
const SIZE_BY_RATIO = { '16:9': '1280x720', '9:16': '720x1280', '1:1': '1024x1024', '4:3': '1024x768', '3:4': '768x1024' }

function baseOf(u) { return String(u || DEFAULT_BASE_URL).replace(/\/+$/, '') }
function credsOrThrow(ctx) { const c = (ctx && ctx.credentials) || {}; if (!c.apiKey) throw new Error('未配置 provider 的 API Key'); return c }
async function downloadToFile(url, ctx, apiKey) {
  const headers = apiKey ? { Authorization: 'Bearer ' + apiKey } : {}
  const r = await fetch(url, { headers })
  if (!r.ok) throw new Error('download video failed ' + r.status)
  const ct = (r.headers && r.headers.get && r.headers.get('content-type')) || ''
  const mime = ct.indexOf('video/') === 0 ? ct : 'video/mp4'
  const buffer = Buffer.from(await r.arrayBuffer())
  const { filename } = await saveMedia(buffer, mime, ctx.dataDir, null)
  return filename
}
function pickUrl(data) {
  if (!data) return ''
  return data.url || data.output_url || (data.output && (data.output.url || data.output.video_url)) ||
    (Array.isArray(data.data) && data.data[0] && (data.data[0].url || data.data[0].video_url)) || data.video_url || ''
}

export const magpieVideoAdapter = {
  id: 'magpie-video',
  protocolId: 'magpie-video',
  name: 'Magpie 视频网关',
  types: ['video'],
  capabilities: { ratios: Object.keys(SIZE_BY_RATIO), resolutions: ['720p', '1080p'] },
  async checkAuth(ctx) { const c = (ctx && ctx.credentials) || {}; return c.apiKey ? { ok: true } : { ok: false, message: '未配置 API Key' } },
  async submit(params, ctx = {}) {
    const creds = credsOrThrow(ctx)
    const pd = ctx.providerDefaults || {}
    const modelId = params.modelId || params.model || pd.model || 'MiniMax-H3'
    const ratio = params.aspect_ratio || params.aspectRatio || params.ratio || pd.ratio
    const seconds = params.duration || params.seconds || pd.duration
    const body = { model: modelId, prompt: params.prompt }
    if (seconds) body.seconds = Number(seconds)
    if (params.size) body.size = params.size
    else if (ratio && SIZE_BY_RATIO[ratio]) body.size = SIZE_BY_RATIO[ratio]
    const image = Array.isArray(params.image) ? params.image[0] : params.image
    if (image) body.image = image
    const res = await fetch(baseOf(creds.baseUrl) + '/videos', { method: 'POST', headers: { Authorization: 'Bearer ' + creds.apiKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (!res.ok) { let msg = 'API error ' + res.status; try { const e = await res.json(); if (e.error && e.error.message) msg += ': ' + e.error.message } catch { /* ignore */ } throw new Error(msg) }
    const data = await res.json()
    const taskId = data.id || data.video_id || data.task_id || createLocalTaskId()
    const url = pickUrl(data)
    if (url) { const fn = await downloadToFile(url, ctx, null); return { taskId, files: [fn] } }
    return { taskId }
  },
  async query(taskId, ctx = {}) {
    const creds = credsOrThrow(ctx)
    const res = await fetch(baseOf(creds.baseUrl) + '/videos/' + encodeURIComponent(taskId), { headers: { Authorization: 'Bearer ' + creds.apiKey } })
    if (!res.ok) throw new Error('API error ' + res.status)
    const data = await res.json()
    const status = String(data.status || data.state || '').toLowerCase()
    if (['failed', 'error', 'cancelled', 'canceled'].indexOf(status) >= 0) return { status: 'failed', error: (data.error && data.error.message) || data.fail_reason || 'video generation failed' }
    if (['completed', 'succeeded', 'success', 'done'].indexOf(status) >= 0) {
      const url = pickUrl(data)
      if (url) { const fn = await downloadToFile(url, ctx, null); return { status: 'success', files: [fn] } }
      const fn = await downloadToFile(baseOf(creds.baseUrl) + '/videos/' + encodeURIComponent(taskId) + '/content', ctx, creds.apiKey)
      return { status: 'success', files: [fn] }
    }
    return { status: 'pending' }
  },
}
