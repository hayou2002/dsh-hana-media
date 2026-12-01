// adapters/index.js — 内置 adapter 汇总。
import { openaiImageAdapter } from './openai.js'
import { volcengineImageAdapter } from './volcengine.js'
import { volcengineVideoAdapter } from './volcengine-video.js'
import { geminiImageAdapter } from './gemini.js'
import { dashscopeImageAdapter } from './dashscope.js'
import { minimaxImageAdapter } from './minimax.js'
import { agnesImageAdapter, agnesVideoAdapter } from './agnes.js'
import { magpieVideoAdapter } from './magpie-video.js'

export const builtinAdapters = [
  volcengineImageAdapter,
  volcengineVideoAdapter,
  openaiImageAdapter,
  geminiImageAdapter,
  dashscopeImageAdapter,
  minimaxImageAdapter,
  agnesImageAdapter,
  agnesVideoAdapter,
  magpieVideoAdapter,
]
