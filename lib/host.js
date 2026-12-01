// host.js — 多媒体 host 半边：工具 + 系统提示 + 设置路由。
import { mediaPaths } from './paths.js'
import { normalizeConfig } from './config.js'
import { createMediaManager } from './media/manager.js'
import { createMediaTools } from './tools.js'
import { registerMediaRoutes } from './routes.js'

const PROMPT_ORDER = 915

function buildPromptText() {
  return [
    '## 多媒体（media）',
    '',
    '你具备图片、视频生成与语音识别能力，通过 media_* 工具提供：',
    '- media_generate_image：文生图 / 改图 / 多图融合。',
    '- media_generate_video：文生视频 / 图生视频。',
    '- media_describe_options：查看可选 provider/model/mode（只读，非必选）。',
    '- media_transcribe_audio：把本地音频转文字。',
    '',
    '用户要求生成图片或视频时，直接调用对应 media_* 工具；首次使用前先调用 media_get_guide 了解用法。',
    '普通生成请省略 provider/model，让宿主使用「设置 → 多媒体」里配置的默认模型。生成完成后可用 markdown 图片语法在回复里展示图片。',
  ].join('\n')
}

export function registerHost(ctx, rawConfig) {
  const config = normalizeConfig(rawConfig)
  if (!config.enabled) return
  const paths = mediaPaths()
  const manager = createMediaManager({ paths, config, log: console })

  ctx.inject(['tools'], (c) => {
    c.effect(() => {
      const disposers = createMediaTools(manager, config).map((tool) => c.tools.register(tool))
      return () => { for (const d of disposers) { try { d() } catch { /* ignore */ } } }
    }, 'dsh-hana-media: tools')
  })

  if (config.injectGuidePrompt) {
    ctx.inject(['systemPrompt'], (c) => {
      c.effect(() => c.systemPrompt.section({
        name: 'dsh-hana-media',
        order: PROMPT_ORDER,
        interpolate: false,
        text: () => buildPromptText(),
      }), 'dsh-hana-media: prompt')
    })
  }

  registerMediaRoutes(ctx, manager)
}
