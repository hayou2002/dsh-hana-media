// presets.js — 内置 provider 预设（参考 hana 模型目录 + Kelivo 的 provider 预设思路）。
// 用户可在「设置 → 多媒体」覆盖 baseUrl / apiKey / models。
export const PROVIDER_PRESETS = {
  openai: {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    models: [
      { id: 'gpt-image-1.5', name: 'GPT Image 1.5', capability: 'image', protocolId: 'openai-images' },
      { id: 'gpt-image-2', name: 'GPT Image 2', capability: 'image', protocolId: 'openai-images' },
      { id: 'gpt-image-1', name: 'GPT Image 1', capability: 'image', protocolId: 'openai-images' },
      { id: 'gpt-image-1-mini', name: 'GPT Image 1 Mini', capability: 'image', protocolId: 'openai-images' },
      { id: 'dall-e-3', name: 'DALL·E 3', capability: 'image', protocolId: 'openai-images' },
      { id: 'whisper-1', name: 'Whisper', capability: 'speech', protocolId: 'openai-audio-transcriptions' },
      { id: 'gpt-4o-transcribe', name: 'GPT-4o Transcribe', capability: 'speech', protocolId: 'openai-audio-transcriptions' },
    ],
  },
  volcengine: {
    id: 'volcengine',
    name: '火山方舟',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    models: [
      { id: 'doubao-seedream-5-0-lite-260128', name: 'Seedream 5.0 Lite', capability: 'image', protocolId: 'volcengine-images' },
      { id: 'doubao-seedream-5-0-260128', name: 'Seedream 5.0', capability: 'image', protocolId: 'volcengine-images' },
      { id: 'doubao-seedream-4-5-251128', name: 'Seedream 4.5', capability: 'image', protocolId: 'volcengine-images' },
      { id: 'doubao-seedream-3-0-t2i', name: 'Seedream 3.0', capability: 'image', protocolId: 'volcengine-images' },
      { id: 'doubao-seedance-1-0-pro-250528', name: 'Seedance 1.0 Pro', capability: 'video', protocolId: 'volcengine-video' },
      { id: 'doubao-seedance-1-0-lite-t2v-250428', name: 'Seedance 1.0 Lite', capability: 'video', protocolId: 'volcengine-video' },
      { id: 'volc.bigasr.auc_turbo', name: 'BigASR 语音识别', capability: 'speech', protocolId: 'volcengine-bigasr-transcription' },
    ],
  },
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    models: [
      { id: 'gemini-2.5-flash-image', name: 'Gemini 2.5 Flash Image', capability: 'image', protocolId: 'gemini-generate-content-image' },
      { id: 'imagen-3.0-generate-002', name: 'Imagen 3.0', capability: 'image', protocolId: 'gemini-generate-content-image' },
    ],
  },
  dashscope: {
    id: 'dashscope',
    name: '阿里云百炼 DashScope',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    models: [
      { id: 'wan2.2-t2i-flash', name: '通义万相 2.2', capability: 'image', protocolId: 'dashscope-wan-images' },
      { id: 'qwen-image-plus', name: '通义千问图像', capability: 'image', protocolId: 'dashscope-qwen-text2image' },
      { id: 'qwen3-asr-flash', name: 'Qwen ASR', capability: 'speech', protocolId: 'dashscope-qwen-asr-chat' },
    ],
  },
  minimax: {
    id: 'minimax',
    name: 'MiniMax',
    baseUrl: 'https://api.minimaxi.com/v1',
    models: [
      { id: 'image-01', name: 'MiniMax Image 01', capability: 'image', protocolId: 'minimax-images' },
    ],
  },
  agnes: {
    id: 'agnes',
    name: 'Agnes',
    baseUrl: 'https://apihub.agnes-ai.com/v1',
    models: [
      { id: 'agnes-image-2.1-flash', name: 'Agnes Image 2.1', capability: 'image', protocolId: 'agnes-images' },
      { id: 'agnes-video-v2.0', name: 'Agnes Video 2.0', capability: 'video', protocolId: 'agnes-videos' },
    ],
  },
  magpie: {
    id: 'magpie',
    name: 'Magpie 网关',
    baseUrl: 'http://127.0.0.1:3425/v1',
    models: [
      { id: 'a6api/gpt-image-2.5', name: 'GPT Image 2.5 (Magpie)', capability: 'image', protocolId: 'openai-images' },
      { id: 'MiniMax-H3', name: 'MiniMax-H3 视频 (Magpie)', capability: 'video', protocolId: 'magpie-video' },
    ],
  },
}

/** 自定义 provider 使用的通用 OpenAI 兼容图片协议。 */
export const CUSTOM_PROVIDER_DEFAULT_PROTOCOL = 'openai-images'
