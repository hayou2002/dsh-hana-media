// openai.js — OpenAI Images / 兼容网关图片 adapter（移植自 hana openai adapter）。
import fs from 'node:fs'
import path from 'node:path'
import { saveImage } from '../download.js'
import { resolveModelId } from './model-catalog.js'
import {
  OPENAI_FLEXIBLE_IMAGE_RATIOS,
  OPENAI_FLEXIBLE_RESOLUTION_TIERS,
  OPENAI_STANDARD_IMAGE_RATIOS,
  OPENAI_STANDARD_RESOLUTION_TIERS,
  resolveOpenAiImageSize,
} from './resolution-tiers.js'

const FORMAT_TO_MIME = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' }
const DALL_E_3_SIZES = new Set(['1024x1024', '1792x1024', '1024x1792'])
const DALL_E_3_SIZE_BY_RATIO = { '1:1': '1024x1024', '16:9': '1792x1024', '9:16': '1024x1792' }

function normalizeImages(image) {
  if (!image) return []
  return (Array.isArray(image) ? image : [image]).filter((item) => typeof item === 'string' && item.trim())
}

function isDallE3(modelId) { return String(modelId || '').toLowerCase() === 'dall-e-3' }

function normalizeDallE3SizeInput(value, ratio) {
  if (!value) return null
  const raw = String(value).trim()
  if (!raw) return null
  if (DALL_E_3_SIZES.has(raw)) return raw
  const normalized = raw.toLowerCase()
  if (normalized === '1k' || normalized === 'auto') return DALL_E_3_SIZE_BY_RATIO[ratio || '1:1'] || DALL_E_3_SIZE_BY_RATIO['1:1']
  throw new Error('OpenAI DALL-E 3 size "' + raw + '" is unsupported')
}

function resolveDallE3Size(params, providerDefaults = {}) {
  const ratio = params.aspect_ratio || params.aspectRatio || params.ratio || providerDefaults.aspect_ratio || providerDefaults.aspectRatio || providerDefaults.ratio
  if (ratio && !DALL_E_3_SIZE_BY_RATIO[ratio]) throw new Error('OpenAI DALL-E 3 ratio "' + ratio + '" is unsupported')
  return normalizeDallE3SizeInput(params.size || params.resolution || providerDefaults.size || providerDefaults.resolution, ratio) || (ratio ? DALL_E_3_SIZE_BY_RATIO[ratio] : null)
}

function imageMime(filePath) {
  const ext = path.extname(filePath).slice(1).toLowerCase()
  return { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }[ext] || 'image/png'
}

function imageJsonRef(image) {
  if (/^https?:\/\//i.test(image)) return { image_url: image }
  if (/^file-[A-Za-z0-9_-]+/.test(image)) return { file_id: image }
  if (/^data:image\//i.test(image)) return { image_url: image }
  return null
}

function buildEditJsonBody(body, images) {
  const refs = images.map(imageJsonRef)
  if (refs.every(Boolean)) return { ...body, images: refs }
  return null
}

function buildEditMultipartBody(body, images) {
  if (!images.every((img) => path.isAbsolute(img) && fs.existsSync(img))) return null
  const form = new FormData()
  for (const [key, value] of Object.entries(body)) {
    if (value === undefined || value === null) continue
    form.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value))
  }
  for (const image of images) {
    const buf = fs.readFileSync(image)
    form.append('image[]', new Blob([buf], { type: imageMime(image) }), path.basename(image))
  }
  return form
}

export const openaiImageAdapter = {
  id: 'openai',
  protocolId: 'openai-images',
  aliases: ['openai-compatible', 'openai-images'],
  name: 'OpenAI Image',
  types: ['image'],
  capabilities: {
    ratios: [...OPENAI_STANDARD_IMAGE_RATIOS],
    resolutions: [...OPENAI_STANDARD_RESOLUTION_TIERS],
  },

  async checkAuth(ctx) {
    const creds = (ctx && ctx.credentials) || {}
    if (!creds.apiKey) return { ok: false, message: '未配置 API Key' }
    return { ok: true }
  },

  async submit(params, ctx = {}) {
    const creds = ctx.credentials || {}
    const apiKey = creds.apiKey
    if (!apiKey) throw new Error('未配置 provider "' + (params.credentialProviderId || ctx.providerId || 'openai') + '" 的 API Key')
    const baseUrl = String(creds.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '')

    const mediaProviderId = params.providerId || ctx.providerId || 'openai'
    const defaultValue = ctx.defaults && ctx.defaults.defaultImageModel && ctx.defaults.defaultImageModel.id
    const rawModel = params.modelId || params.model || defaultValue || 'gpt-image-1.5'
    const modelId = resolveModelId(mediaProviderId, rawModel)
    const providerDefaults = ctx.providerDefaults || {}

    const images = normalizeImages(params.image)
    const effectiveRatio = params.aspect_ratio || params.aspectRatio || params.ratio || providerDefaults.aspect_ratio
    const body = isDallE3(modelId)
      ? { model: modelId, prompt: params.prompt, n: params.n || 1, response_format: 'b64_json' }
      : { model: modelId, prompt: params.prompt, n: params.n || 1, output_format: params.format || providerDefaults.format || 'jpeg' }

    const size = isDallE3(modelId)
      ? resolveDallE3Size({ ...params, ratio: effectiveRatio }, providerDefaults)
      : resolveOpenAiImageSize(
        { ...params, ratio: effectiveRatio },
        providerDefaults,
        {
          sourceName: 'OpenAI image',
          flexible: String(modelId).startsWith('gpt-image-2'),
          supportedRatios: String(modelId).startsWith('gpt-image-2') ? OPENAI_FLEXIBLE_IMAGE_RATIOS : OPENAI_STANDARD_IMAGE_RATIOS,
          supportedResolutions: String(modelId).startsWith('gpt-image-2') ? OPENAI_FLEXIBLE_RESOLUTION_TIERS : OPENAI_STANDARD_RESOLUTION_TIERS,
          defaultRatio: '3:2',
          defaultResolution: String(modelId).startsWith('gpt-image-2') ? '2K' : '1K',
        },
      )
    if (size) body.size = size

    const quality = params.quality || providerDefaults.quality
    if (quality) body.quality = quality

    if (isDallE3(modelId)) {
      if (params.style || providerDefaults.style) body.style = params.style || providerDefaults.style
    } else {
      const background = params.background || providerDefaults.background
      if (background) body.background = background
      if (params.output_compression !== undefined || providerDefaults.output_compression !== undefined) body.output_compression = params.output_compression !== undefined ? params.output_compression : providerDefaults.output_compression
      if (params.moderation || providerDefaults.moderation) body.moderation = params.moderation || providerDefaults.moderation
    }

    if (isDallE3(modelId) && images.length > 0) throw new Error('OpenAI DALL-E 3 does not support reference images')

    const endpoint = images.length > 0 ? baseUrl + '/images/edits' : baseUrl + '/images/generations'
    const jsonEditBody = images.length > 0 ? buildEditJsonBody(body, images) : null
    const multipartEditBody = images.length > 0 && !jsonEditBody ? buildEditMultipartBody(body, images) : null
    if (images.length > 0 && !jsonEditBody && !multipartEditBody) throw new Error('OpenAI image edit reference must be an HTTP(S) URL, file_id, data URL, or local image file path')
    const requestBody = images.length > 0 ? (multipartEditBody || JSON.stringify(jsonEditBody)) : JSON.stringify(body)
    const headers = { Authorization: 'Bearer ' + apiKey }
    if (!multipartEditBody) headers['Content-Type'] = 'application/json'

    const res = await fetch(endpoint, { method: 'POST', headers, body: requestBody })
    if (!res.ok) {
      let msg = 'API error ' + res.status
      try { const err = await res.json(); if (err.error && err.error.message) msg = msg + ': ' + err.error.message } catch { /* ignore */ }
      throw new Error(msg)
    }

    const data = await res.json()
    const responseImages = data.data || []
    if (responseImages.length === 0) throw new Error('API returned no images')

    const mimeType = isDallE3(modelId) ? 'image/png' : (FORMAT_TO_MIME[body.output_format] || 'image/png')
    const revisedPrompt = responseImages[0] && responseImages[0].revised_prompt
    if (revisedPrompt && ctx.log && ctx.log.info) ctx.log.info('[openai-image] revised_prompt: ' + revisedPrompt)

    const taskId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
    const files = []
    for (let i = 0; i < responseImages.length; i++) {
      const buffer = Buffer.from(responseImages[i].b64_json, 'base64')
      const customName = params.filename ? (responseImages.length > 1 ? params.filename + '-' + (i + 1) : params.filename) : null
      const { filename } = await saveImage(buffer, mimeType, ctx.dataDir, customName)
      files.push(filename)
    }
    return { taskId, files }
  },
}
