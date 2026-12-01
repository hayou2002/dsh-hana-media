// volcengine.js — 火山方舟 Seedream 图片 adapter（移植自 hana volcengine adapter）。
import fs from 'node:fs'
import path from 'node:path'
import { saveImage } from '../download.js'
import { resolveModelId } from './model-catalog.js'

const FORMAT_TO_MIME = { png: 'image/png', jpeg: 'image/jpeg' }
const OUTPUT_FORMATS = new Set(['jpeg', 'png'])

const SIZE_TABLE = {
  '1K': { '1:1': '1024x1024', '4:3': '1152x864', '3:4': '864x1152', '16:9': '1280x720', '9:16': '720x1280', '3:2': '1248x832', '2:3': '832x1248', '21:9': '1536x656' },
  '2K': { '1:1': '2048x2048', '4:3': '2304x1728', '3:4': '1728x2304', '16:9': '2736x1536', '9:16': '1536x2736', '3:2': '2496x1664', '2:3': '1664x2496', '21:9': '3136x1344' },
  '4K': { '1:1': '4096x4096', '4:3': '3456x2592', '3:4': '2592x3456', '16:9': '3840x2160', '9:16': '2160x3840', '3:2': '3840x2560', '2:3': '2560x3840', '21:9': '4096x1760' },
}
const SEEDREAM_RATIOS = Object.freeze(Object.keys(SIZE_TABLE['1K']))

function normalizeSeedreamSizeTier(value) {
  if (!value) return null
  const raw = String(value).trim()
  const match = raw.toLowerCase().match(/^([124])\s*k$/)
  if (!match) return raw
  return match[1] + 'K'
}
function isPixelSize(value) { return /^\d{3,5}x\d{3,5}$/i.test(String(value || '').trim()) }
function supportedSeedreamPixelSizes(supportedResolutions) {
  const values = new Set()
  for (const resolution of supportedResolutions) for (const size of Object.values(SIZE_TABLE[resolution] || {})) values.add(size)
  return values
}
function resolveSize(size, aspectRatio, providerDefaults, modelCapabilities) {
  const supportedResolutions = modelCapabilities.supportedResolutions
  const effectiveRatio = aspectRatio || (providerDefaults && providerDefaults.aspect_ratio) || (providerDefaults && providerDefaults.ratio) || '3:2'
  const explicitSize = size || (providerDefaults && providerDefaults.size) || (providerDefaults && providerDefaults.resolution) || modelCapabilities.defaultResolution
  const effectiveSize = normalizeSeedreamSizeTier(explicitSize)
  if (isPixelSize(effectiveSize)) {
    const allowed = supportedSeedreamPixelSizes(supportedResolutions)
    if (!allowed.has(effectiveSize)) throw new Error('Seedream size "' + effectiveSize + '" is unsupported for model "' + modelCapabilities.modelId + '"')
    return effectiveSize
  }
  if (!supportedResolutions.includes(effectiveSize)) throw new Error('Seedream resolution "' + explicitSize + '" is unsupported for model "' + modelCapabilities.modelId + '"; supported resolutions: ' + supportedResolutions.join(', '))
  if (!SEEDREAM_RATIOS.includes(effectiveRatio)) throw new Error('Seedream ratio "' + effectiveRatio + '" is unsupported')
  return SIZE_TABLE[effectiveSize][effectiveRatio]
}
function resolveOutputFormat(format) {
  const normalized = String(format || 'jpeg').trim().toLowerCase()
  const value = normalized === 'jpg' ? 'jpeg' : normalized
  if (!OUTPUT_FORMATS.has(value)) throw new Error('Seedream does not support output format "' + format + '"')
  return value
}
function getModelCapabilities(modelId) {
  const id = String(modelId || '').toLowerCase()
  const isSeedream5 = id.includes('seedream-5-0') || id.includes('seedream5.0')
  const isSeedream3 = id.includes('seedream-3-0') || id.includes('seedream3.0')
  return {
    modelId,
    supportsOutputFormat: isSeedream5,
    supportsGuidanceScale: isSeedream3,
    supportsSeed: isSeedream3,
    supportsReferenceImages: !isSeedream3,
    supportedResolutions: isSeedream3 ? ['1K'] : ['1K', '2K', '4K'],
    defaultResolution: isSeedream3 ? '1K' : '4K',
  }
}

export const volcengineImageAdapter = {
  id: 'volcengine',
  protocolId: 'volcengine-images',
  aliases: ['volcengine-coding'],
  name: '火山方舟 Seedream',
  types: ['image'],
  capabilities: {
    ratios: ['1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '21:9'],
    resolutions: ['1K', '2K', '4K'],
  },

  async checkAuth(ctx) {
    const creds = (ctx && ctx.credentials) || {}
    if (!creds.apiKey) return { ok: false, message: '未配置 API Key' }
    return { ok: true }
  },

  async submit(params, ctx = {}) {
    const creds = ctx.credentials || {}
    if (!creds.apiKey) throw new Error('未配置 provider "volcengine" 的 API Key')
    const apiKey = creds.apiKey
    const baseUrl = String(creds.baseUrl || 'https://ark.cn-beijing.volces.com/api/v3')
    const defaultValue = ctx.defaults && ctx.defaults.defaultImageModel && ctx.defaults.defaultImageModel.id
    const rawModel = params.modelId || params.model || defaultValue
    const modelId = resolveModelId('volcengine', rawModel)
    const providerDefaults = ctx.providerDefaults || {}

    const modelCapabilities = getModelCapabilities(modelId)
    const body = {
      model: modelId,
      prompt: params.prompt,
      response_format: 'b64_json',
      size: resolveSize(params.size || params.resolution, params.aspect_ratio || params.aspectRatio || params.ratio, providerDefaults, modelCapabilities),
    }

    let mimeType = 'image/jpeg'
    if (modelCapabilities.supportsOutputFormat) {
      const outputFormat = resolveOutputFormat(params.format || (providerDefaults && providerDefaults.format) || 'jpeg')
      body.output_format = outputFormat
      mimeType = FORMAT_TO_MIME[outputFormat] || mimeType
    }

    if (params.image) {
      if (!modelCapabilities.supportsReferenceImages) throw new Error('Volcengine model "' + modelId + '" does not support reference images')
      const images = Array.isArray(params.image) ? params.image : [params.image]
      body.image = await Promise.all(images.map(async (img) => {
        if (path.isAbsolute(img) && fs.existsSync(img)) {
          const buf = await fs.promises.readFile(img)
          const ext = path.extname(img).slice(1).toLowerCase()
          const mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }[ext] || 'image/png'
          return 'data:' + mime + ';base64,' + buf.toString('base64')
        }
        return img
      }))
    }

    body.watermark = params.watermark !== undefined ? params.watermark : ((providerDefaults && providerDefaults.watermark) !== undefined ? providerDefaults.watermark : false)
    const guidanceScale = params.guidance_scale !== undefined ? params.guidance_scale : (params.guidanceScale !== undefined ? params.guidanceScale : ((providerDefaults && (providerDefaults.guidance_scale !== undefined ? providerDefaults.guidance_scale : providerDefaults.guidanceScale))))
    if (modelCapabilities.supportsGuidanceScale && guidanceScale !== undefined) body.guidance_scale = guidanceScale
    const seed = params.seed !== undefined ? params.seed : (providerDefaults && providerDefaults.seed)
    if (modelCapabilities.supportsSeed && seed !== undefined) body.seed = seed

    const url = baseUrl.replace(/\/+$/, '') + '/images/generations'
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey }, body: JSON.stringify(body) })
    if (!res.ok) {
      let msg = 'API error ' + res.status
      try { const err = await res.json(); if (err.error && err.error.message) msg = msg + ': ' + err.error.message } catch { /* ignore */ }
      throw new Error(msg)
    }

    const data = await res.json()
    const responseImages = data.data || []
    if (responseImages.length === 0) throw new Error('API returned no images')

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
