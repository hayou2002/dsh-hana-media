// tools.js — 面向模型的媒体工具集（移植 hana media 插件语义，名称为 dsh 风格下划线）。
import path from 'node:path'
import { MEDIA_GENERATION_GUIDE } from './media/guide.js'

function resolveAbs(p) {
  if (!p || typeof p !== 'string') return p
  if (/^(https?:|data:)/i.test(p) || path.isAbsolute(p)) return p
  try { return path.resolve(process.cwd(), p) } catch { return p }
}

function resolveImages(input) {
  const out = {}
  if (input.image) out.image = resolveAbs(input.image)
  if (Array.isArray(input.referenceImages) && input.referenceImages.length) {
    out.referenceImages = input.referenceImages.map((x) => resolveAbs(x))
  }
  return out
}

const jsonOut = (properties, required) => ({
  schema: { type: 'object', properties, required: required || [] },
  render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }],
})

function mediaRender(kindLabel, value) {
  const files = Array.isArray(value && value.files) ? value.files : []
  const head = '已生成 ' + files.length + ' ' + kindLabel + '（provider: ' + (value && value.provider) + '，model: ' + (value && value.model) + '）。'
  const blocks = [{ type: 'text', text: head }]
  for (const f of files) {
    if (kindLabel === '图片') blocks.push({ type: 'text', text: '\n\n![生成图](<' + f.path + '>)' })
    else blocks.push({ type: 'text', text: '\n\n文件：' + f.path + '（可通过 ' + f.url + ' 打开）' })
  }
  if (kindLabel === '图片' && files.length) blocks.push({ type: 'text', text: '\n\n提示：在最终回复里也用 markdown 图片语法展示这些图。' })
  return blocks
}

export function createMediaTools(manager, config) {
  const guideTool = {
    name: 'media_get_guide',
    description:
      '返回媒体生成指南：工具路由、参数规则、provider 覆盖策略。首次调用 media_generate_image / ' +
      'media_generate_video / media_describe_options 前先调用它了解用法。',
    parameters: { type: 'object', properties: {}, required: [] },
    output: {
      schema: { type: 'object', properties: { guide: { type: 'string' } }, required: ['guide'] },
      render: (_a, v) => [{ type: 'text', text: (v && v.guide) || MEDIA_GENERATION_GUIDE }],
    },
    execute: async () => ({ guide: MEDIA_GENERATION_GUIDE }),
  }

  const describeTool = {
    name: 'media_describe_options',
    description:
      'Describe optional advanced image/video provider, model, mode and parameter overrides. The returned ' +
      'candidates are NOT a required menu; ordinary generation should omit provider and model so the host ' +
      'resolves its configured default. Side-effect free.',
    parameters: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['image', 'video'], description: 'Media kind to inspect.' },
        provider: { type: 'string', description: 'Optional provider id to inspect.' },
        model: { type: 'string', description: 'Optional model id within the provider.' },
      },
      required: ['kind'],
    },
    output: jsonOut({ kind: { type: 'string' }, providers: { type: 'object' } }),
    execute: async (args) => {
      manager.reload()
      const kind = args && args.kind === 'video' ? 'video' : 'image'
      const listing = manager.listProviders(kind)
      return { kind, providers: listing.providers, config: listing.config }
    },
  }

  const imageTool = {
    name: 'media_generate_image',
    description:
      'Generate images from a text prompt, or edit/restyle reference images. prompt is required. count controls ' +
      'concurrent images. image / referenceImages accept local absolute paths or data URLs. ratio, resolution, ' +
      'quality are normal controls. provider/model/mode/options are advanced overrides — omit for ordinary ' +
      'generation so the configured default is used.',
    parameters: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'Image description. Put exact on-image text in double quotes.' },
        count: { type: 'number', description: 'Number of images to generate (default 1).' },
        image: { type: 'string', description: 'Single reference image: local absolute path or data URL.' },
        referenceImages: { type: 'array', items: { type: 'string' }, description: 'Multiple reference images.' },
        ratio: { type: 'string', description: 'Aspect ratio, e.g. 1:1, 16:9, 9:16, 3:2.' },
        resolution: { type: 'string', description: 'Resolution tier or WxH, e.g. 1K / 2K / 4K / 1024x1024.' },
        quality: { type: 'string', description: 'Quality hint, e.g. high / medium / low.' },
        model: { type: 'string', description: 'Advanced model override. Omit for default.' },
        mode: { type: 'string', description: 'Advanced mode override such as text2image / image2image. Omit for auto.' },
        provider: { type: 'string', description: 'Advanced provider override. Omit for default.' },
        options: { type: 'object', description: 'Provider-specific advanced parameters.', additionalProperties: true },
        suggestedFilename: { type: 'string', description: 'Optional filename hint (without extension).' },
      },
      required: ['prompt'],
    },
    output: {
      schema: { type: 'object', properties: { ok: { type: 'boolean' }, kind: { type: 'string' }, files: { type: 'array' }, taskId: { type: 'string' } }, required: ['ok'] },
      render: (_a, v) => mediaRender('图片', v),
    },
    execute: async (args) => {
      manager.reload()
      const a = args || {}
      if (!a.prompt || !String(a.prompt).trim()) throw new Error('media_generate_image 需要 prompt')
      return manager.generate('image', { ...a, ...resolveImages(a) })
    },
  }

  const videoTool = {
    name: 'media_generate_video',
    description:
      'Generate a video from a text prompt, or animate an image. prompt is required. image is for image-to-video ' +
      '(local absolute path or data URL). duration, ratio, resolution are normal controls. provider/model/mode/' +
      'options are advanced overrides — omit for ordinary generation.',
    parameters: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'Video description: subject, motion, camera.' },
        image: { type: 'string', description: 'Reference/first-frame image for image-to-video.' },
        duration: { type: 'number', description: 'Duration in seconds.' },
        ratio: { type: 'string', description: 'Aspect ratio, e.g. 16:9, 9:16.' },
        resolution: { type: 'string', description: 'Video resolution tier, e.g. 720p / 1080p.' },
        model: { type: 'string', description: 'Advanced model override. Omit for default.' },
        mode: { type: 'string', description: 'Advanced mode override such as text2video / image2video. Omit for auto.' },
        provider: { type: 'string', description: 'Advanced provider override. Omit for default.' },
        options: { type: 'object', description: 'Provider-specific advanced parameters.', additionalProperties: true },
      },
      required: ['prompt'],
    },
    output: {
      schema: { type: 'object', properties: { ok: { type: 'boolean' }, kind: { type: 'string' }, files: { type: 'array' }, taskId: { type: 'string' } }, required: ['ok'] },
      render: (_a, v) => mediaRender('视频', v),
    },
    execute: async (args) => {
      manager.reload()
      const a = args || {}
      if (!a.prompt || !String(a.prompt).trim()) throw new Error('media_generate_video 需要 prompt')
      return manager.generate('video', { ...a, ...resolveImages(a) })
    },
  }

  const transcribeTool = {
    name: 'media_transcribe_audio',
    description: 'Transcribe a local audio file to text using the configured speech-recognition provider. file is an absolute path.',
    parameters: {
      type: 'object',
      properties: {
        file: { type: 'string', description: 'Absolute path to a local audio file.' },
        language: { type: 'string', description: 'Optional language hint, e.g. zh / en.' },
        provider: { type: 'string', description: 'Advanced provider override.' },
        model: { type: 'string', description: 'Advanced model override.' },
      },
      required: ['file'],
    },
    output: {
      schema: { type: 'object', properties: { ok: { type: 'boolean' }, text: { type: 'string' }, language: { type: 'string' } }, required: ['ok', 'text'] },
      render: (_a, v) => [{ type: 'text', text: (v && v.text) ? v.text : '（无识别结果）' }],
    },
    execute: async (args) => {
      manager.reload()
      const a = args || {}
      if (!a.file) throw new Error('media_transcribe_audio 需要 file')
      return manager.transcribe({ ...a, file: resolveAbs(a.file) })
    },
  }

  return [guideTool, describeTool, imageTool, videoTool, transcribeTool]
}
