import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hmedia-'))
process.env.DSH_HOME = tmp
const { mediaPaths } = await import('../lib/paths.js')
const { createMediaManager } = await import('../lib/media/manager.js')
const paths = mediaPaths()
const m = createMediaManager({ paths, config: { maxCount: 4 }, log: console })
console.log('image providers:', Object.keys(m.listProviders('image').providers).join(','))
console.log('video providers:', Object.keys(m.listProviders('video').providers).join(','))
console.log('speech providers:', Object.keys(m.listProviders('speech').providers).join(','))
m.setSettings({ providers: { openai: { apiKey: 'sk-test' } }, defaults: { image: { provider: 'openai', id: 'gpt-image-1.5' }, video: { provider: 'volcengine', id: 'doubao-seedance-1-0-pro-250528' }, speech: { provider: 'openai', id: 'whisper-1' } } })
const t = m.resolveTarget('image', {})
console.log('image target:', t.providerId, t.modelId, t.protocolId, '->', t.adapter.id)
const tv = m.resolveTarget('video', {})
console.log('video target:', tv.providerId, tv.modelId, tv.protocolId, '->', tv.adapter.id)
const ts = m.resolveTarget('speech', {})
console.log('speech target:', ts.providerId, ts.modelId, ts.protocolId, '->', ts.adapter.id)
console.log('public providers:', Object.keys(m.getSettingsPublic().providers).join(','))
console.log('SMOKE OK')
