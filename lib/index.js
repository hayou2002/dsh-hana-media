/**
 * dsh-hana-media — host half entry.
 * 平铺导出 name / inject / apply（不要 export default）。
 */
import { registerHost } from './host.js'

export const name = 'dsh-hana-media'
export const inject = []

export function apply(ctx, config) {
  registerHost(ctx, config)
}
