// protocols.js — 媒体能力命名与 protocol 推断的唯一入口（移植自 hana media-protocols）。
export const MEDIA_CAPABILITY_KEYS = {
  image_generation: 'imageGeneration',
  image: 'imageGeneration',
  video_generation: 'videoGeneration',
  video: 'videoGeneration',
  speech_generation: 'speechGeneration',
  speech_recognition: 'speechRecognition',
  speechRecognition: 'speechRecognition',
  transcription: 'speechRecognition',
  asr: 'speechRecognition',
  speech: 'speechGeneration',
}

export function capabilityKey(capability) {
  return MEDIA_CAPABILITY_KEYS[capability] || capability
}

const OPENAI_COMPATIBLE_APIS = new Set(['openai-completions', 'openai-responses'])

/**
 * 推断媒体模型的 protocolId。无法判定返回 ""（调用方须显式处理，不静默丢弃）。
 */
export function inferMediaProtocolId(providerId, capability, modelId, provider = {}) {
  const key = capabilityKey(capability)
  const id = String(modelId || '')

  if (key === 'imageGeneration') {
    if (providerId === 'openai-codex-oauth') return 'openai-codex-responses-image'
    if (providerId === 'openai' && (id.startsWith('gpt-image') || id.startsWith('dall-e'))) return 'openai-images'
    if (providerId === 'volcengine' && id.includes('seedream')) return 'volcengine-images'
    if (providerId === 'dashscope' && id.startsWith('wan')) return 'dashscope-wan-images'
    if (providerId === 'dashscope' && id.startsWith('qwen-image')) return 'dashscope-qwen-text2image'
    if (providerId === 'minimax' && id.startsWith('image-')) return 'minimax-images'
    if (providerId === 'gemini' && id.includes('image')) return 'gemini-generate-content-image'
    if (provider.sourceKind === 'user' && OPENAI_COMPATIBLE_APIS.has(provider.api)) return 'openai-images'
    return ''
  }

  if (key === 'speechRecognition') {
    if (providerId === 'openai' && (id.includes('transcribe') || id === 'whisper-1')) return 'openai-audio-transcriptions'
    if (providerId === 'dashscope' && id.includes('asr')) return 'dashscope-qwen-asr-chat'
    if (providerId === 'volcengine-speech' && id.includes('bigasr')) return 'volcengine-bigasr-transcription'
    return ''
  }

  return ''
}

/** 视频协议推断（hana 主要走 CLI adapter；这里对内置 provider 做保守映射）。 */
export function inferVideoProtocolId(providerId, modelId) {
  const id = String(modelId || '')
  if (providerId === 'volcengine' && id.includes('seedance')) return 'volcengine-video'
  if (providerId === 'dashscope' && (id.startsWith('wan') || id.includes('wanx'))) return 'dashscope-wan-video'
  if (providerId === 'minimax' && (id.includes('video') || id.includes('hailuo'))) return 'minimax-video'
  if (providerId === 'gemini' && (id.includes('veo') || id.includes('video'))) return 'gemini-video'
  return ''
}
