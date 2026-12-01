// gemini.js — Google Gemini / Imagen 图片 adapter（移植自 hana gemini adapter）。
import { createLocalTaskId, normalizeBaseUrl, normalizeImageInput, saveBase64Images } from './common.js'

const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta'
const GEMINI_25_RATIOS = ['1:1', '3:2', '2:3', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9']
const GEMINI_31_FLASH_RATIOS = ['1:1', '1:4', '1:8', '2:3', '3:2', '3:4', '4:1', '4:3', '4:5', '5:4', '8:1', '9:16', '16:9', '21:9']
const GEMINI_3_PRO_RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9']
const GEMINI_3_SIZES = ['1K', '2K', '4K']
const GEMINI_31_FLASH_SIZES = ['512', ...GEMINI_3_SIZES]

function getCredentials(ctx, params = {}) {
  const creds = (ctx && ctx.credentials) || {}
  if (!creds.apiKey) throw new Error('未配置 provider "' + (params.credentialProviderId || params.providerId || 'gemini') + '" 的 API Key')
  return creds
}

function collectInlineImages(data) {
  const images = []
  for (const candidate of (data && data.candidates) || []) {
    for (const part of (candidate && candidate.content && candidate.content.parts) || []) {
      if (part && part.thought === true) continue
      const inline = part.inlineData || part.inline_data
      const b64 = inline && inline.data
      if (typeof b64 === 'string') images.push({ data: b64, mimeType: (inline.mimeType || inline.mime_type || 'image/png') })
    }
  }
  return images
}

function geminiImageCapabilities(modelId) {
  const id = String(modelId || '').toLowerCase()
  if (id.includes('3.1-flash')) return { ratios: new Set(GEMINI_31_FLASH_RATIOS), imageSizes: new Set(GEMINI_31_FLASH_SIZES), defaultImageSize: '1K', maxReferenceImages: 14, supportsImageSize: true }
  if (id.includes('3-pro')) return { ratios: new Set(GEMINI_3_PRO_RATIOS), imageSizes: new Set(GEMINI_3_SIZES), defaultImageSize: '1K', maxReferenceImages: 14, supportsImageSize: true }
  return { ratios: new Set(GEMINI_25_RATIOS), imageSizes: new Set(), defaultImageSize: null, maxReferenceImages: 3, supportsImageSize: false }
}

function normalizeGeminiAspectRatio(value, capabilities) {
  if (!value) return null
  const ratio = String(value).trim()
  if (capabilities.ratios.has(ratio)) return ratio
  throw new Error('Gemini image ratio "' + ratio + '" is unsupported')
}

function normalizeGeminiImageSize(value, fieldName, capabilities, modelId) {
  if (!value) return null
  if (!capabilities.supportsImageSize) throw new Error('Gemini 2.5 image model "' + modelId + '" does not support image size')
  const raw = String(value).trim()
  const normalized = raw.toUpperCase()
  const canonical = normalized === '0.5K' ? '512' : normalized
  if (capabilities.imageSizes.has(canonical)) return canonical
  throw new Error('Gemini image ' + fieldName + ' "' + raw + '" is unsupported')
}

function normalizeGeminiImageConfig(params, modelId) {
  const capabilities = geminiImageCapabilities(modelId)
  const imageConfig = {}
  const aspectRatio = normalizeGeminiAspectRatio(params.aspect_ratio || params.aspectRatio || params.ratio || '3:2', capabilities)
  if (aspectRatio) imageConfig.aspectRatio = aspectRatio
  const size = normalizeGeminiImageSize(params.size, 'size', capabilities, modelId)
  const defaultResolution = params.size ? null : capabilities.defaultImageSize
  const resolution = normalizeGeminiImageSize(params.resolution || defaultResolution, 'resolution', capabilities, modelId)
  if (size && resolution && size !== resolution) throw new Error('Gemini image size "' + params.size + '" conflicts with resolution "' + params.resolution + '"')
  const imageSize = size || resolution
  if (imageSize) imageConfig.imageSize = imageSize
  return imageConfig
}

function noImageResponseDetail(data) {
  const details = []
  const blockReason = (data && data.promptFeedback && data.promptFeedback.blockReason) || (data && data.prompt_feedback && data.prompt_feedback.block_reason)
  if (typeof blockReason === 'string' && blockReason && blockReason !== 'BLOCK_REASON_UNSPECIFIED') details.push('promptFeedback.blockReason=' + blockReason)
  const finishReasons = [...new Set(((data && data.candidates) || []).map((c) => (c && (c.finishReason || c.finish_reason))).filter((r) => typeof r === 'string' && r))]
  if (finishReasons.length > 0) details.push('finishReason=' + finishReasons.join(','))
  return details.length > 0 ? 'Gemini API returned no images (' + details.join('; ') + ')' : 'Gemini API returned no images'
}

async function remoteImageToInlinePart(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error('download Gemini reference image failed ' + res.status)
  const mimeType = (res.headers && res.headers.get && res.headers.get('content-type')) || 'image/png'
  const data = Buffer.from(await res.arrayBuffer()).toString('base64')
  return { inline_data: { mime_type: mimeType, data } }
}

async function imagePart(image) {
  if (typeof image !== 'string') return null
  if (image.startsWith('data:')) {
    const match = image.match(/^data:([^;]+);base64,(.*)$/)
    if (!match) return null
    return { inline_data: { mime_type: match[1], data: match[2] } }
  }
  if (/^https?:\/\//i.test(image)) return remoteImageToInlinePart(image)
  return { file_data: { file_uri: image } }
}

export const geminiImageAdapter = {
  id: 'gemini',
  protocolId: 'gemini-generate-content-image',
  name: 'Gemini Image',
  types: ['image'],
  capabilities: {
    ratios: [...new Set([...GEMINI_31_FLASH_RATIOS, ...GEMINI_3_PRO_RATIOS, ...GEMINI_25_RATIOS])],
    resolutions: ['512', '1K', '2K', '4K'],
  },

  async checkAuth(ctx) {
    const creds = (ctx && ctx.credentials) || {}
    return creds.apiKey ? { ok: true } : { ok: false, message: '未配置 API Key' }
  },

  async submit(params, ctx = {}) {
    const creds = getCredentials(ctx, params)
    const modelId = params.modelId || params.model || 'gemini-3.1-flash-image'
    const capabilities = geminiImageCapabilities(modelId)
    const inputImages = normalizeImageInput(params.image)
    if (inputImages.length > capabilities.maxReferenceImages) throw new Error('Gemini model "' + modelId + '" supports at most ' + capabilities.maxReferenceImages + ' reference images')
    const parts = [{ text: params.prompt }]
    for (const image of inputImages) {
      const part = await imagePart(image)
      if (part) parts.push(part)
    }
    const imageConfig = normalizeGeminiImageConfig(params, modelId)
    const body = { contents: [{ parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], ...(Object.keys(imageConfig).length ? { imageConfig } : {}) } }
    const res = await fetch(normalizeBaseUrl(creds.baseUrl, DEFAULT_BASE_URL) + '/models/' + encodeURIComponent(modelId) + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': creds.apiKey },
      body: JSON.stringify(body),
    })
    if (!res.ok) {
      let detail = 'unknown Google API error'
      try { const payload = await res.json(); if (payload && payload.error && payload.error.message) detail = payload.error.message } catch { /* ignore */ }
      throw new Error('Gemini API error ' + res.status + ': ' + detail)
    }
    const data = await res.json()
    const images = collectInlineImages(data)
    if (images.length === 0) throw new Error(noImageResponseDetail(data))
    const files = []
    for (const [index, image] of images.entries()) {
      const saved = await saveBase64Images([image.data], image.mimeType, ctx.dataDir, params.filename && images.length > 1 ? params.filename + '-' + (index + 1) : params.filename)
      files.push(...saved)
    }
    return { taskId: createLocalTaskId(), files }
  },
}
