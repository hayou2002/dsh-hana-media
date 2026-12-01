// dsh-hana-media 单元测试
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hmedia-test-'))
process.env.DSH_HOME = tmp

const { mediaPaths, resolveRoot } = await import('../lib/paths.js')
const { createMediaManager } = await import('../lib/media/manager.js')
const { MediaAdapterRegistry } = await import('../lib/media/registry.js')
const { inferMediaProtocolId, inferVideoProtocolId, capabilityKey } = await import('../lib/media/protocols.js')
const { inferMediaMode, resolveMediaParameters } = await import('../lib/media/parameters.js')
const { saveImage } = await import('../lib/media/download.js')
const { readImageSize } = await import('../lib/media/image-size.js')
const { builtinAdapters } = await import('../lib/media/adapters/index.js')
const { builtinSpeechAdapters } = await import('../lib/media/speech/adapters.js')

function freshManager(extra) {
  const home = fs.mkdtempSync(path.join(tmp, 'm-'))
  process.env.DSH_HOME = home
  const paths = mediaPaths()
  fs.mkdirSync(paths.root, { recursive: true })
  fs.writeFileSync(paths.settingsFile, JSON.stringify(extra || {}), 'utf8')
  return { manager: createMediaManager({ paths, config: { maxCount: 4 }, log: { info() {}, warn() {}, error() {} } }), paths }
}

test('paths layout under DSH_HOME', () => {
  assert.ok(resolveRoot().includes('hana-media'))
  const p = mediaPaths()
  assert.ok(p.root.endsWith('hana-media'))
  assert.ok(p.generatedDir.endsWith('generated'))
})

test('protocol inference', () => {
  assert.equal(inferMediaProtocolId('openai', 'image_generation', 'gpt-image-1.5'), 'openai-images')
  assert.equal(inferMediaProtocolId('volcengine', 'image_generation', 'doubao-seedream-4-0-250828'), 'volcengine-images')
  assert.equal(inferMediaProtocolId('gemini', 'image_generation', 'gemini-2.5-flash-image'), 'gemini-generate-content-image')
  assert.equal(inferMediaProtocolId('openai', 'speech_recognition', 'whisper-1'), 'openai-audio-transcriptions')
  assert.equal(inferVideoProtocolId('volcengine', 'doubao-seedance-1-0-pro-250528'), 'volcengine-video')
  assert.equal(capabilityKey('image'), 'imageGeneration')
})

test('inferMediaMode', () => {
  assert.equal(inferMediaMode('image', {}), 'text2image')
  assert.equal(inferMediaMode('image', { image: 'x' }), 'image2image')
  assert.equal(inferMediaMode('video', {}), 'text2video')
  assert.equal(inferMediaMode('video', { image: 'x' }), 'image2video')
})

test('builtin adapters registered', () => {
  const ids = builtinAdapters.map((a) => a.id)
  for (const id of ['openai', 'volcengine', 'volcengine-video', 'gemini', 'dashscope', 'minimax', 'agnes-images', 'agnes-videos']) {
    assert.ok(ids.includes(id), 'missing adapter ' + id)
  }
  const speechIds = builtinSpeechAdapters.map((a) => a.protocolId)
  assert.ok(speechIds.includes('openai-audio-transcriptions'))
})

test('listProviders by capability', () => {
  const { manager } = freshManager()
  const img = Object.keys(manager.listProviders('image').providers)
  assert.ok(img.includes('openai') && img.includes('volcengine') && img.includes('gemini') && img.includes('dashscope') && img.includes('minimax') && img.includes('agnes'))
  const vid = Object.keys(manager.listProviders('video').providers)
  assert.ok(vid.includes('volcengine') && vid.includes('agnes'))
  const sp = Object.keys(manager.listProviders('speech').providers)
  assert.ok(sp.includes('openai') && sp.includes('volcengine') && sp.includes('dashscope'))
})

test('settings: apiKey not leaked, hasApiKey true', () => {
  const { manager } = freshManager()
  manager.setSettings({ providers: { openai: { apiKey: 'sk-secret', baseUrl: 'https://x/v1' } } })
  const pub = manager.getSettingsPublic()
  assert.equal(pub.providers.openai.hasApiKey, true)
  assert.equal(pub.providers.openai.apiKey, undefined)
  assert.ok(!JSON.stringify(pub).includes('sk-secret'), 'apiKey must not leak in public settings')
})

test('resolveTarget image/video/speech with defaults', () => {
  const { manager } = freshManager()
  manager.setSettings({
    providers: { openai: { apiKey: 'k' }, volcengine: { apiKey: 'k' } },
    defaults: {
      image: { provider: 'openai', id: 'gpt-image-1.5' },
      video: { provider: 'volcengine', id: 'doubao-seedance-1-0-pro-250528' },
      speech: { provider: 'openai', id: 'whisper-1' },
    },
  })
  const ti = manager.resolveTarget('image', {})
  assert.equal(ti.adapter.id, 'openai')
  assert.equal(ti.modelId, 'gpt-image-1.5')
  const tv = manager.resolveTarget('video', {})
  assert.equal(tv.adapter.id, 'volcengine-video')
  const ts = manager.resolveTarget('speech', {})
  assert.equal(ts.adapter.id, 'openai-speech')
})

test('resolveTarget throws when no default configured', () => {
  const { manager } = freshManager()
  assert.throws(() => manager.resolveTarget('image', {}), /尚未配置/)
})

test('saveImage writes into generated dir', async () => {
  const home = fs.mkdtempSync(path.join(tmp, 'img-'))
  const res = await saveImage(Buffer.from('abc'), 'image/png', home, 'test-name')
  assert.ok(res.filename.endsWith('.png'))
  assert.ok(fs.existsSync(res.filePath))
})

test('generatedFilePath rejects traversal', () => {
  const { manager } = freshManager()
  assert.throws(() => manager.generatedFilePath('../evil'), /invalid filename/)
  const ok = manager.generatedFilePath('ok.png')
  assert.ok(ok.endsWith('ok.png'))
})

test('generate end-to-end with fake adapter (sync submit)', async () => {
  const { manager, paths } = freshManager()
  manager.registry.register({
    id: 'fake-image',
    protocolId: 'fake-images',
    types: ['image'],
    async submit(params, ctx) {
      const { filename } = await saveImage(Buffer.from('fakepng'), 'image/png', ctx.dataDir, 'fake')
      return { taskId: 't1', files: [filename] }
    },
  })
  manager.settings.providers = { fakeprov: { name: 'Fake', apiKey: 'k', models: [{ id: 'f1', name: 'F1', capability: 'image', protocolId: 'fake-images' }] } }
  manager.settings.defaults = { image: { provider: 'fakeprov', id: 'f1' } }
  manager._writeSettings()
  const result = await manager.generate('image', { prompt: 'a cat' })
  assert.equal(result.ok, true)
  assert.equal(result.files.length, 1)
  assert.ok(fs.existsSync(result.files[0].path))
  assert.ok(result.files[0].url.includes('/generated/'))
  const tasks = manager.listTasks()
  assert.ok(tasks.length >= 1)
  assert.equal(tasks[0].prompt, 'a cat')
})

test('generate throws without apiKey', async () => {
  const { manager } = freshManager()
  manager.setSettings({ providers: { openai: { apiKey: '' } }, defaults: { image: { provider: 'openai', id: 'gpt-image-1.5' } } })
  await assert.rejects(() => manager.generate('image', { prompt: 'x' }), /API Key/)
})

test('async polling path with fake query adapter', async () => {
  const { manager } = freshManager()
  let polls = 0
  manager.registry.register({
    id: 'fake-video',
    protocolId: 'fake-videos',
    types: ['video'],
    async submit() { return { taskId: 'job1' } },
    async query() {
      polls++
      if (polls < 2) return { status: 'pending' }
      const { filename } = await saveImage(Buffer.from('v'), 'video/mp4', manager.paths.root, 'vid')
      return { status: 'success', files: [filename] }
    },
  })
  manager.settings.providers = { fakeprov: { name: 'Fake', apiKey: 'k', models: [{ id: 'v1', capability: 'video', protocolId: 'fake-videos' }] } }
  manager.settings.defaults = { video: { provider: 'fakeprov', id: 'v1' } }
  manager._writeSettings()
  // speed up by monkeypatching interval via short-circuit: just call private poll with tiny wait by overriding timers not needed; run real (2.5s * 2 ≈ 5s)
  const result = await manager.generate('video', { prompt: 'waves' })
  assert.equal(result.ok, true)
  assert.equal(result.files.length, 1)
  assert.ok(polls >= 2)
})

test('registry alias and protocol resolution', () => {
  const reg = new MediaAdapterRegistry()
  const a = { id: 'x', protocolId: 'p1', aliases: ['xa'], types: ['image'] }
  reg.register(a)
  assert.equal(reg.get('x'), a)
  assert.equal(reg.get('xa'), a)
  assert.equal(reg.getProtocol('p1'), a)
})

test('listProtocols exposes protocols with capabilities', () => {
  const { manager } = freshManager()
  const img = manager.listProtocols('image').map((p) => p.protocolId)
  assert.ok(img.includes('openai-images') && img.includes('volcengine-images') && img.includes('gemini-generate-content-image'))
  const vid = manager.listProtocols('video').map((p) => p.protocolId)
  assert.ok(vid.includes('volcengine-video') && vid.includes('agnes-videos'))
  const openai = manager.listProtocols('image').find((p) => p.protocolId === 'openai-images')
  assert.ok(Array.isArray(openai.ratios) && openai.ratios.length > 0)
})

test('preset templates per capability', () => {
  const { manager } = freshManager()
  const img = manager.presetTemplates('image').map((p) => p.id)
  const vid = manager.presetTemplates('video').map((p) => p.id)
  assert.ok(img.includes('openai') && img.includes('custom'))
  assert.ok(vid.includes('volcengine') && vid.includes('custom') && !vid.includes('openai'))
})

test('add custom provider, expose capability, then delete via null', () => {
  const { manager } = freshManager()
  manager.setSettings({ providers: { 'p_img_x': { name: '我的图片', protocolId: 'openai-images', baseUrl: 'https://x/v1', apiKey: 'sk-z', capability: 'image', models: [{ id: 'm1', capability: 'image' }] } } })
  const pub = manager.getSettingsPublic()
  assert.equal(pub.providers['p_img_x'].custom, true)
  assert.equal(pub.providers['p_img_x'].capability, 'image')
  assert.equal(pub.providers['p_img_x'].models.length, 1)
  assert.ok(!JSON.stringify(pub).includes('sk-z'), 'apiKey must not leak')
  manager.setSettings({ providers: { 'p_img_x': null } })
  assert.equal(manager.getSettingsPublic().providers['p_img_x'], undefined)
  assert.ok(!manager.providerIds().includes('p_img_x'))
})

test('mediaDefaults merged into resolveTarget providerDefaults', () => {
  const { manager } = freshManager()
  manager.setSettings({ providers: { 'p1': { name: 'P', protocolId: 'openai-images', apiKey: 'k', capability: 'image', models: [{ id: 'm1', capability: 'image' }] } }, defaults: { image: { provider: 'p1', id: 'm1' } }, mediaDefaults: { image: { ratio: '16:9', resolution: '2K' } } })
  const t = manager.resolveTarget('image', {})
  assert.equal(t.providerDefaults.ratio, '16:9')
  assert.equal(t.providerDefaults.resolution, '2K')
})

test('getSettingsPublic exposes protocols and presets', () => {
  const { manager } = freshManager()
  const pub = manager.getSettingsPublic()
  assert.ok(pub.protocols && Array.isArray(pub.protocols.image) && pub.protocols.image.length > 0)
  assert.ok(pub.presets && Array.isArray(pub.presets.video))
})

test('magpie video adapter registered + preset in both capabilities', () => {
  const { manager } = freshManager()
  assert.ok(builtinAdapters.map((a) => a.id).includes('magpie-video'))
  assert.ok(manager.listProtocols('video').map((p) => p.protocolId).includes('magpie-video'))
  const img = manager.presetTemplates('image').map((p) => p.id)
  const vid = manager.presetTemplates('video').map((p) => p.id)
  assert.ok(img.includes('magpie') && vid.includes('magpie'))
})
