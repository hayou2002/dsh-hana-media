import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hmedia-apply-'))
process.env.DSH_HOME = tmp
const { registerHost } = await import('../lib/host.js')
const toolNames = []
const prompts = []
const routes = []
function makeCtx() {
  return {
    inject(names, fn) {
      const c = {
        effect(cb) { const d = cb(); return typeof d === 'function' ? d : () => {} },
        get() { return null },
        tools: { register(t) { toolNames.push(t.name); if (!t.name || !t.parameters || !t.output || typeof t.execute !== 'function') throw new Error('bad tool def: ' + JSON.stringify(t.name)); return () => {} } },
        systemPrompt: { section(s) { prompts.push(s.name); return () => {} } },
        webServer: { register(o) { routes.push(o.path); return () => {} } },
      }
      fn(c)
    },
    effect(cb) { const d = cb(); return typeof d === 'function' ? d : () => {} },
    get() { return null },
  }
}
registerHost(makeCtx(), {})
console.log('tools:', toolNames.join(','))
console.log('prompts:', prompts.join(','))
console.log('routes:', routes.join(','))
if (toolNames.length !== 5) throw new Error('expected 5 tools, got ' + toolNames.length)
if (!routes.includes('/api/hana-media')) throw new Error('media route not registered')
console.log('APPLY SMOKE OK')
