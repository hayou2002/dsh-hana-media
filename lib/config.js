/**
 * 插件默认配置与归一化。
 * 不依赖官方 schemastery；Loader 行 config 与 settings.json 合并。
 */
export const DEFAULT_CONFIG = Object.freeze({
  /** 总开关：关闭后不注册任何工具、不注入提示。 */
  enabled: true,
  /** 单次请求最多并发生成数量上限。 */
  maxCount: 4,
  /** 生成结果是否在工具返回值中附 markdown 图片引用（便于在回复里直接展示）。 */
  markdownPreview: true,
  /** media_get-guide 提示词是否注入系统提示（引导模型先读指南）。 */
  injectGuidePrompt: true,
  /** 任务记录保留条数上限。 */
  maxTaskRecords: 500,
})

export function normalizeConfig(raw) {
  const out = { ...DEFAULT_CONFIG }
  if (!raw || typeof raw !== 'object') return out
  for (const key of Object.keys(DEFAULT_CONFIG)) {
    const v = raw[key]
    if (v === undefined || v === null) continue
    if (typeof DEFAULT_CONFIG[key] === 'number') {
      const n = Number(v)
      if (Number.isFinite(n)) out[key] = n
    } else if (typeof DEFAULT_CONFIG[key] === 'boolean') {
      out[key] = Boolean(v)
    } else {
      out[key] = String(v)
    }
  }
  return out
}
