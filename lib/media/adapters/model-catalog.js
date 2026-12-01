// model-catalog.js — 图片生成模型目录（移植自 hana model-catalog）。
export const MODEL_CATALOG = {
  volcengine: [
    { id: 'doubao-seedream-3-0-t2i', name: 'Seedream 3.0', aliases: ['3.0'] },
    { id: 'doubao-seedream-4-0-250828', name: 'Seedream 4.0', aliases: ['4.0'] },
    { id: 'doubao-seedream-4-5-251128', name: 'Seedream 4.5', aliases: ['4.5'] },
    { id: 'doubao-seedream-5-0-lite-260128', name: 'Seedream 5.0 Lite', aliases: ['5.0-lite'], default: true },
    { id: 'doubao-seedream-5-0-260128', name: 'Seedream 5.0', aliases: ['5.0'] },
  ],
  openai: [
    { id: 'dall-e-3', name: 'DALL-E 3', aliases: ['dalle3', 'dall-e-3'] },
    { id: 'gpt-image-1-mini', name: 'GPT Image 1 Mini', aliases: ['1-mini', 'mini'] },
    { id: 'gpt-image-1', name: 'GPT Image 1', aliases: ['1'] },
    { id: 'gpt-image-1.5', name: 'GPT Image 1.5', aliases: ['1.5'], default: true },
    { id: 'gpt-image-2', name: 'GPT Image 2', aliases: ['2'] },
  ],
  'openai-codex-oauth': [
    { id: 'gpt-image-2', name: 'GPT Image 2', aliases: ['2'] },
  ],
}

function getDefaultEntry(catalog) {
  return catalog.find((entry) => entry.default) || catalog[catalog.length - 1]
}

export function resolveModelId(provider, raw) {
  const catalog = MODEL_CATALOG[provider]
  if (!catalog || !catalog.length) return raw == null ? '' : raw
  if (raw == null || raw === '') return getDefaultEntry(catalog).id
  const byId = catalog.find((m) => m.id === raw)
  if (byId) return byId.id
  const lower = String(raw).toLowerCase()
  for (const entry of catalog) {
    if (entry.aliases && entry.aliases.some((a) => a.toLowerCase() === lower)) return entry.id
  }
  throw new Error('Unknown image model "' + raw + '" for provider "' + provider + '". Available models: ' + catalog.map((e) => e.id).join(', '))
}

export function getKnownModels(provider) {
  const catalog = MODEL_CATALOG[provider]
  if (!catalog) return []
  return catalog.map(({ id, name }) => ({ id, name }))
}

export function getDefaultModelId(provider) {
  const catalog = MODEL_CATALOG[provider]
  if (!catalog || !catalog.length) return null
  return getDefaultEntry(catalog).id
}
