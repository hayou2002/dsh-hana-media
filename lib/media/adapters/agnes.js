// agnes.js — Agnes 图片/视频 adapter（移植自 hana agnes adapter）。
import fs from 'node:fs'
import path from 'node:path'
import { createLocalTaskId, downloadImageUrls, normalizeBaseUrl, normalizeImageInput, saveBase64Images } from './common.js'

const DEFAULT_BASE_URL = 'https://apihub.agnes-ai.com/v1'
const DEFAULT_IMAGE_MODEL = 'agnes-image-2.1-flash'
const DEFAULT_VIDEO_MODEL = 'agnes-video-v2.0'
const DEFAULT_VIDEO_FRAME_RATE = 24
const DEFAULT_VIDEO_RATIO = '3:2'
const DEFAULT_VIDEO_RESOLUTION = '720p'
const DEFAULT_VIDEO_DURATION = 5
const MIN_VIDEO_FRAMES = 81
const MAX_VIDEO_FRAMES = 441

const AGNES_IMAGE_SIZES = { '1:1': '1024x1024', '4:3': '1024x768', '3:4': '768x1024', '3:2': '1152x768', '2:3': '768x1152', '16:9': '1344x768', '9:16': '768x1344', '21:9': '1536x640' }
const AGNES_VIDEO_SIZES = { '3:2': { width: 1152, height: 768, resolution: DEFAULT_VIDEO_RESOLUTION } }
const AGNES_VIDEO_SIZE_VALUES = Object.values(AGNES_VIDEO_SIZES).map((size) => size.width + 'x' + size.height)

function stripV1(base) { return String(base || '').replace(/\/+$/, '').replace(/\/v1$/i, '') }
function agnesV1Base(baseUrl) { const base = normalizeBaseUrl(baseUrl, DEFAULT_BASE_URL); return base.endsWith('/v1') ? base : base + '/v1' }
function agnesRootBase(baseUrl) { return stripV1(normalizeBaseUrl(baseUrl, DEFAULT_BASE_URL)) }
function getCredentials(ctx, params = {}) {
  const creds = (ctx && ctx.credentials) || {}
  if (!creds.apiKey) throw new Error('未配置 provider "' + (params.credentialProviderId || params.providerId || 'agnes') + '" 的 API Key')
  return creds
}
function resolveImageSize(params, providerDefaults = {}) {
  const explicit = params.size || params.resolution || providerDefaults.size || providerDefaults.resolution
  const ratio = params.aspect_ratio || params.aspectRatio || params.ratio || providerDefaults.aspect_ratio || providerDefaults.ratio
  if (typeof explicit === 'string' && /^\d+x\d+$/i.test(explicit.trim())) {
    const size = explicit.trim()
    if (!Object.values(AGNES_IMAGE_SIZES).includes(size)) throw new Error('Agnes image size "' + size + '" is unsupported')
    return size
  }
  if (explicit) { const resolution = String(explicit).trim().toUpperCase(); if (resolution !== '1K') throw new Error('Agnes image resolution "' + explicit + '" is unsupported; supported resolutions: 1K') }
  const effectiveRatio = ratio || '3:2'
  const size = AGNES_IMAGE_SIZES[effectiveRatio]
  if (!size) throw new Error('Agnes image ratio "' + effectiveRatio + '" is unsupported')
  return size
}
function collectResponseImages(data) {
  const images = Array.isArray(data && data.data) ? data.data : []
  const base64 = []; const urls = []
  for (const item of images) { if (typeof (item && item.b64_json) === 'string' && item.b64_json.trim()) base64.push(item.b64_json.trim()); if (typeof (item && item.url) === 'string' && item.url.trim()) urls.push(item.url.trim()) }
  return { base64, urls }
}
function safeFilenameBase(value, fallback) {
  const text = String(value || fallback || 'agnes-video').trim()
  return text.replace(/\.[a-z0-9]+$/i, '').replace(/[^\w\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff-]/g, '_').slice(0, 80) || 'agnes-video'
}
function extensionFromContentType(contentType) { const type = String(contentType || '').toLowerCase(); if (type.includes('webm')) return 'webm'; if (type.includes('quicktime')) return 'mov'; return 'mp4' }
async function downloadVideoUrl(url, dataDir, filenameBase) {
  const res = await fetch(url)
  if (!res.ok) throw new Error('download video failed ' + res.status)
  const buffer = Buffer.from(await res.arrayBuffer())
  const ext = extensionFromContentType(res.headers && res.headers.get && res.headers.get('content-type'))
  const filename = safeFilenameBase(filenameBase, 'agnes-video') + '.' + ext
  const dir = path.join(dataDir, 'generated')
  fs.mkdirSync(dir, { recursive: true })
  await fs.promises.writeFile(path.join(dir, filename), buffer)
  return filename
}
function resolveVideoSize(params, providerDefaults = {}) {
  const resolution = params.video_resolution || params.videoResolution || params.resolution || providerDefaults.video_resolution || providerDefaults.videoResolution || providerDefaults.resolution || DEFAULT_VIDEO_RESOLUTION
  if (String(resolution).trim().toLowerCase() !== DEFAULT_VIDEO_RESOLUTION) throw new Error('Agnes video resolution "' + resolution + '" is unsupported; supported resolutions: ' + DEFAULT_VIDEO_RESOLUTION)
  const explicitSize = params.size || providerDefaults.size
  if (explicitSize) {
    const size = String(explicitSize).trim().toLowerCase()
    if (!AGNES_VIDEO_SIZE_VALUES.includes(size)) throw new Error('Agnes video size "' + explicitSize + '" is unsupported; supported sizes: ' + AGNES_VIDEO_SIZE_VALUES.join(', '))
    const parts = size.split('x').map((p) => Number(p))
    return { width: parts[0], height: parts[1] }
  }
  const ratio = params.aspect_ratio || params.aspectRatio || params.ratio || providerDefaults.aspect_ratio || providerDefaults.aspectRatio || providerDefaults.ratio || DEFAULT_VIDEO_RATIO
  const size = AGNES_VIDEO_SIZES[ratio]
  if (!size) throw new Error('Agnes video ratio "' + ratio + '" is unsupported; supported ratios: ' + Object.keys(AGNES_VIDEO_SIZES).join(', '))
  return { width: size.width, height: size.height }
}
function resolveVideoFrameCount(params, providerDefaults = {}) {
  const frameRate = Number(params.frameRate !== undefined ? params.frameRate : (params.frame_rate !== undefined ? params.frame_rate : (providerDefaults.frameRate !== undefined ? providerDefaults.frameRate : (providerDefaults.frame_rate !== undefined ? providerDefaults.frame_rate : DEFAULT_VIDEO_FRAME_RATE))))
  const explicitRaw = params.numFrames !== undefined ? params.numFrames : (params.num_frames !== undefined ? params.num_frames : (providerDefaults.numFrames !== undefined ? providerDefaults.numFrames : providerDefaults.num_frames))
  const hasExplicit = explicitRaw !== undefined && explicitRaw !== null && explicitRaw !== ''
  const explicit = Number(explicitRaw)
  if (!Number.isInteger(frameRate) || frameRate < 1 || frameRate > 60) throw new Error('Agnes video frame_rate "' + frameRate + '" is unsupported; supported range: 1-60')
  if (hasExplicit) {
    const numFrames = Math.floor(explicit)
    if (!Number.isInteger(explicit) || numFrames < MIN_VIDEO_FRAMES || numFrames > MAX_VIDEO_FRAMES || (numFrames - 1) % 8 !== 0) throw new Error('Agnes video num_frames "' + explicit + '" is unsupported; it must be 8n+1 between ' + MIN_VIDEO_FRAMES + ' and ' + MAX_VIDEO_FRAMES)
    return { frameRate, numFrames }
  }
  const duration = Number(params.duration !== undefined ? params.duration : (params.seconds !== undefined ? params.seconds : (providerDefaults.duration !== undefined ? providerDefaults.duration : (providerDefaults.seconds !== undefined ? providerDefaults.seconds : DEFAULT_VIDEO_DURATION))))
  if (!Number.isInteger(duration) || duration < 3 || duration > 18) throw new Error('Agnes video duration "' + duration + '" is unsupported; supported range: 3-18 seconds')
  const targetFrames = Math.round(duration * frameRate) + 1
  if (targetFrames < MIN_VIDEO_FRAMES || targetFrames > MAX_VIDEO_FRAMES || (targetFrames - 1) % 8 !== 0) throw new Error('Agnes video duration "' + duration + '" with frame_rate "' + frameRate + '" cannot be represented as a supported 8n+1 frame count')
  return { frameRate, numFrames: targetFrames }
}
function videoUrlFromResponse(data) {
  for (const key of ['remixed_from_video_id', 'video_url', 'url', 'output_url']) if (typeof (data && data[key]) === 'string' && /^https?:\/\//i.test(data[key])) return data[key]
  if (Array.isArray(data && data.data)) for (const item of data.data) { const url = videoUrlFromResponse(item); if (url) return url }
  return null
}
async function parseJsonOrNull(res) { try { return await res.json() } catch { return null } }

export const agnesImageAdapter = {
  id: 'agnes-images',
  protocolId: 'agnes-images',
  name: 'Agnes Image',
  types: ['image'],
  capabilities: { ratios: Object.keys(AGNES_IMAGE_SIZES), resolutions: ['1K'] },
  async checkAuth(ctx) { const creds = (ctx && ctx.credentials) || {}; return creds.apiKey ? { ok: true } : { ok: false, message: '未配置 API Key' } },
  async submit(params, ctx = {}) {
    const creds = getCredentials(ctx, params)
    const mediaProviderId = params.providerId || 'agnes'
    const providerDefaults = ctx.providerDefaults || {}
    const modelId = params.modelId || params.model || providerDefaults.model || DEFAULT_IMAGE_MODEL
    const images = normalizeImageInput(params.image)
    const extraBody = { response_format: 'b64_json', ...(images.length > 0 ? { image: images } : {}) }
    const body = { model: modelId, prompt: params.prompt, extra_body: extraBody }
    const size = resolveImageSize(params, providerDefaults)
    if (size) body.size = size
    const res = await fetch(agnesV1Base(creds.baseUrl) + '/images/generations', { method: 'POST', headers: { Authorization: 'Bearer ' + creds.apiKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (!res.ok) { let msg = 'API error ' + res.status; try { const err = await res.json(); if (err.error && err.error.message) msg = msg + ': ' + err.error.message; else if (err.message) msg = msg + ': ' + err.message } catch { /* ignore */ } throw new Error(msg) }
    const data = await res.json()
    const { base64, urls } = collectResponseImages(data)
    if (base64.length > 0) return { taskId: createLocalTaskId(), files: await saveBase64Images(base64, 'image/png', ctx.dataDir, params.filename) }
    if (urls.length > 0) return { taskId: createLocalTaskId(), files: await downloadImageUrls(urls, ctx.dataDir, params.filename) }
    throw new Error('Agnes image API returned no images')
  },
}

export const agnesVideoAdapter = {
  id: 'agnes-videos',
  protocolId: 'agnes-videos',
  name: 'Agnes Video',
  types: ['video'],
  capabilities: { ratios: Object.keys(AGNES_VIDEO_SIZES), resolutions: [DEFAULT_VIDEO_RESOLUTION] },
  async checkAuth(ctx) { const creds = (ctx && ctx.credentials) || {}; return creds.apiKey ? { ok: true } : { ok: false, message: '未配置 API Key' } },
  async submit(params, ctx = {}) {
    const creds = getCredentials(ctx, params)
    const providerDefaults = ctx.providerDefaults || {}
    const modelId = params.modelId || params.model || providerDefaults.model || DEFAULT_VIDEO_MODEL
    const size = resolveVideoSize(params, providerDefaults)
    const frame = resolveVideoFrameCount(params, providerDefaults)
    const images = normalizeImageInput(params.image)
    const body = { model: modelId, prompt: params.prompt, width: size.width, height: size.height, frame_rate: frame.frameRate, num_frames: frame.numFrames }
    if (images.length === 1) body.image = images[0]
    else if (images.length > 1) body.extra_body = { image: images }
    const res = await fetch(agnesV1Base(creds.baseUrl) + '/videos', { method: 'POST', headers: { Authorization: 'Bearer ' + creds.apiKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (!res.ok) { let msg = 'API error ' + res.status; try { const err = await res.json(); if (err.error && err.error.message) msg = msg + ': ' + err.error.message; else if (err.message) msg = msg + ': ' + err.message } catch { /* ignore */ } throw new Error(msg) }
    const data = await res.json()
    const taskId = (data && (data.task_id || data.id || data.video_id)) || createLocalTaskId()
    return { taskId }
  },
  async query(taskId, ctx = {}) {
    const creds = getCredentials(ctx, { providerId: 'agnes' })
    const root = agnesRootBase(creds.baseUrl)
    const url = root + '/agnesapi?' + new URLSearchParams({ video_id: String(taskId) }).toString()
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + creds.apiKey } })
    if (!res.ok) throw new Error('API error ' + res.status)
    const data = await parseJsonOrNull(res)
    const status = String((data && data.status) || '').toLowerCase()
    if (['failed', 'error', 'cancelled', 'canceled'].includes(status)) return { status: 'failed', error: (data && data.error && data.error.message) || (data && data.message) || 'Agnes video generation failed' }
    if (!['completed', 'success', 'succeeded', 'done'].includes(status)) return { status: 'pending' }
    const videoUrl = videoUrlFromResponse(data)
    if (!videoUrl) return { status: 'pending' }
    const filename = await downloadVideoUrl(videoUrl, ctx.dataDir, taskId)
    return { status: 'success', files: [filename] }
  },
}
