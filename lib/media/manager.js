// manager.js — 多媒体管理器：provider 解析 + adapter 调度 + 同步/异步任务 + 文件与设置存储。
import fs from 'node:fs'
import path from 'node:path'
import { MediaAdapterRegistry } from './registry.js'
import { builtinAdapters } from './adapters/index.js'
import { PROVIDER_PRESETS, CUSTOM_PROVIDER_DEFAULT_PROTOCOL } from './adapters/presets.js'
import { builtinSpeechAdapters } from './speech/adapters.js'
import { resolveMediaParameters, inferMediaMode } from './parameters.js'
import { inferMediaProtocolId, inferVideoProtocolId } from './protocols.js'
import { readImageSize } from './image-size.js'

const POLL_INTERVAL_MS = 2500
const POLL_TIMEOUT_MS = 6 * 60 * 1000

function capabilityOfModel(model) {
  if (!model) return 'image'
  if (model.capability) return model.capability
  const pid = String(model.protocolId || '')
  if (pid.includes('audio') || pid.includes('asr')) return 'speech'
  if (pid.includes('video')) return 'video'
  if (model.type === 'video') return 'video'
  if (model.type === 'speech') return 'speech'
  return 'image'
}

function inferProtocol(kind, providerId, modelId) {
  if (kind === 'video') return inferVideoProtocolId(providerId, modelId)
  if (kind === 'speech') return inferMediaProtocolId(providerId, 'speechRecognition', modelId)
  return inferMediaProtocolId(providerId, 'imageGeneration', modelId)
}

function clamp(n, lo, hi) {
  const v = Number(n)
  if (!Number.isFinite(v)) return lo
  return Math.min(Math.max(Math.floor(v), lo), hi)
}

function capLabel(cap) {
  if (cap === 'video') return '视频'
  if (cap === 'speech') return '语音识别'
  return '图片'
}

function tmpId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

export class MediaManager {
  constructor({ paths, config, log }) {
    this.paths = paths
    this.config = config || {}
    this.log = log || { info() {}, warn() {}, error() {} }
    this.registry = new MediaAdapterRegistry()
    for (const a of builtinAdapters) this.registry.register(a)
    for (const a of builtinSpeechAdapters) this.registry.register(a)
    try { fs.mkdirSync(paths.generatedDir, { recursive: true }) } catch { /* ignore */ }
    try { fs.mkdirSync(paths.tasksDir, { recursive: true }) } catch { /* ignore */ }
    this.settings = this._readSettings()
  }

  _readSettings() {
    try {
      const raw = JSON.parse(fs.readFileSync(this.paths.settingsFile, 'utf8'))
      return raw && typeof raw === 'object' ? raw : {}
    } catch {
      return {}
    }
  }

  _writeSettings() {
    try { fs.writeFileSync(this.paths.settingsFile, JSON.stringify(this.settings, null, 2), 'utf8') } catch (err) { this.log.warn && this.log.warn('write settings failed: ' + (err && err.message)) }
  }

  reload() { this.settings = this._readSettings() }

  providerIds() {
    return [...new Set([...Object.keys(PROVIDER_PRESETS), ...Object.keys(this.settings.providers || {})])]
  }

  mergedProvider(providerId) {
    const preset = PROVIDER_PRESETS[providerId] || null
    const user = (this.settings.providers || {})[providerId] || {}
    if (!preset && !user.name && !(Array.isArray(user.models) && user.models.length)) return null
    const models = Array.isArray(user.models) && user.models.length ? user.models : (preset ? preset.models.map((m) => ({ ...m })) : [])
    const presetProtocol = (user.protocolId) || (preset && preset.models && preset.models[0] && preset.models[0].protocolId) || CUSTOM_PROVIDER_DEFAULT_PROTOCOL
    return {
      id: providerId,
      name: user.name || (preset && preset.name) || providerId,
      baseUrl: user.baseUrl || (preset && preset.baseUrl) || '',
      apiKey: user.apiKey || '',
      models,
      presetProtocol,
      capability: user.capability || null,
      isCustom: !!(user.capability || (Array.isArray(user.models) && user.models.length) || user.apiKey || user.name),
    }
  }

  _adapterFor(providerId, model, kind, presetProtocol) {
    const protocolId = (model && model.protocolId) || inferProtocol(kind, providerId, model ? model.id : '') || presetProtocol || ''
    const adapter = this.registry.getProtocol(protocolId) || this.registry.get(providerId) || (presetProtocol ? this.registry.getProtocol(presetProtocol) : null)
    return { protocolId, adapter }
  }

  listProviders(capability) {
    const cap = capability === 'video' ? 'video' : capability === 'speech' ? 'speech' : 'image'
    const providers = {}
    for (const providerId of this.providerIds()) {
      const prov = this.mergedProvider(providerId)
      if (!prov) continue
      const models = prov.models.filter((m) => capabilityOfModel(m) === cap)
      const available = []
      for (const m of models) {
        const { protocolId, adapter } = this._adapterFor(providerId, m, cap, prov.presetProtocol)
        if (!adapter) continue
        const supports = cap === 'speech' ? typeof adapter.transcribe === 'function' : typeof adapter.submit === 'function'
        if (!supports) continue
        available.push({ id: m.id, name: m.name || m.id, protocolId, capabilities: adapter.capabilities || null })
      }
      if (!available.length) continue
      providers[providerId] = {
        providerId,
        displayName: prov.name,
        hasCredentials: !!prov.apiKey,
        baseUrl: prov.baseUrl,
        models: available,
      }
    }
    return { providers, config: { defaults: this.settings.defaults || {}, providerDefaults: this.settings.providerDefaults || {}, mediaDefaults: this.settings.mediaDefaults || {} } }
  }

  getSettingsPublic() {
    const providers = {}
    for (const providerId of this.providerIds()) {
      const prov = this.mergedProvider(providerId)
      if (!prov) continue
      const preset = PROVIDER_PRESETS[providerId] || null
      providers[providerId] = {
        providerId,
        name: prov.name,
        baseUrl: prov.baseUrl,
        hasApiKey: !!prov.apiKey,
        models: prov.models,
        capability: prov.capability || null,
        custom: prov.isCustom,
        isPreset: !!preset,
        protocolId: prov.presetProtocol || null,
      }
    }
    return {
      providers,
      defaults: this.settings.defaults || {},
      mediaDefaults: this.settings.mediaDefaults || {},
      protocols: { image: this.listProtocols('image'), video: this.listProtocols('video') },
      presets: { image: this.presetTemplates('image'), video: this.presetTemplates('video') },
      meta: { root: this.paths.root },
    }
  }

  /** 该能力下可选的执行协议（来自已注册 adapter 的 protocolId + capabilities）。 */
  listProtocols(capability) {
    const cap = capability === 'video' ? 'video' : 'image'
    const seen = new Map()
    for (const adapter of this.registry.list()) {
      const types = Array.isArray(adapter.types) ? adapter.types : []
      if (!types.includes(cap)) continue
      const protocolId = adapter.protocolId || (Array.isArray(adapter.protocolIds) ? adapter.protocolIds[0] : '') || adapter.id
      if (!protocolId || seen.has(protocolId)) continue
      const caps = adapter.capabilities || {}
      seen.set(protocolId, {
        protocolId,
        label: adapter.name || protocolId,
        capability: cap,
        ratios: Array.isArray(caps.ratios) ? caps.ratios : [],
        resolutions: Array.isArray(caps.resolutions) ? caps.resolutions : [],
      })
    }
    return [...seen.values()]
  }

  /** 添加供应商时可选的预设模板（按能力过滤）。 */
  presetTemplates(capability) {
    const cap = capability === 'video' ? 'video' : 'image'
    const out = []
    for (const preset of Object.values(PROVIDER_PRESETS)) {
      const models = (preset.models || []).filter((m) => capabilityOfModel(m) === cap)
      if (!models.length) continue
      out.push({
        id: preset.id,
        name: preset.name,
        baseUrl: preset.baseUrl || '',
        protocolId: models[0].protocolId || CUSTOM_PROVIDER_DEFAULT_PROTOCOL,
        models: models.map((m) => ({ id: m.id, name: m.name || m.id, protocolId: m.protocolId })),
        custom: false,
      })
    }
    out.push({
      id: 'custom',
      name: '自定义（OpenAI 兼容）',
      baseUrl: '',
      protocolId: cap === 'video' ? (this.listProtocols('video')[0] && this.listProtocols('video')[0].protocolId) || 'volcengine-video' : CUSTOM_PROVIDER_DEFAULT_PROTOCOL,
      models: [],
      custom: true,
    })
    return out
  }

  setSettings(patch) {
    const body = patch && typeof patch === 'object' ? patch : {}
    if (body.providers && typeof body.providers === 'object') {
      const next = { ...(this.settings.providers || {}) }
      for (const [providerId, value] of Object.entries(body.providers)) {
        if (value === null) { delete next[providerId]; continue }
        if (!value || typeof value !== 'object') continue
        const cur = next[providerId] || {}
        const merged = { ...cur }
        if (value.apiKey !== undefined) merged.apiKey = String(value.apiKey || '')
        if (value.baseUrl !== undefined) merged.baseUrl = String(value.baseUrl || '')
        if (value.name !== undefined) merged.name = String(value.name || '')
        if (value.protocolId !== undefined) merged.protocolId = String(value.protocolId || '')
        if (value.capability !== undefined) merged.capability = (value.capability === 'video' ? 'video' : value.capability === 'image' ? 'image' : '')
        if (Array.isArray(value.models)) {
          merged.models = value.models.map((m) => ({
            id: String((m && m.id) || ''),
            name: String((m && m.name) || (m && m.id) || ''),
            capability: (m && m.capability) || merged.capability || 'image',
            protocolId: (m && m.protocolId) || merged.protocolId || '',
          })).filter((m) => m.id)
        }
        next[providerId] = merged
      }
      this.settings.providers = next
    }
    if (body.defaults && typeof body.defaults === 'object') {
      const next = { ...(this.settings.defaults || {}) }
      for (const cap of ['image', 'video', 'speech']) {
        const v = body.defaults[cap]
        if (v === undefined) continue
        if (v === null) { delete next[cap]; continue }
        if (v && typeof v === 'object' && v.provider && v.id) next[cap] = { provider: String(v.provider), id: String(v.id) }
      }
      this.settings.defaults = next
    }
    if (body.providerDefaults && typeof body.providerDefaults === 'object') {
      this.settings.providerDefaults = { ...(this.settings.providerDefaults || {}), ...body.providerDefaults }
    }
    if (body.mediaDefaults && typeof body.mediaDefaults === 'object') {
      const next = { ...(this.settings.mediaDefaults || {}) }
      for (const cap of ['image', 'video', 'speech']) {
        const v = body.mediaDefaults[cap]
        if (v === undefined) continue
        if (v === null) { delete next[cap]; continue }
        if (v && typeof v === 'object') next[cap] = { ...(next[cap] || {}), ...v }
      }
      this.settings.mediaDefaults = next
    }
    this._writeSettings()
    return this.getSettingsPublic()
  }

  resolveTarget(kind, input) {
    const cap = kind === 'video' ? 'video' : kind === 'speech' ? 'speech' : 'image'
    const defaults = (this.settings.defaults || {})[cap] || {}
    const providerId = (input && input.provider) || defaults.provider
    if (!providerId) throw new Error('尚未配置默认的「' + capLabel(cap) + '」provider，请到「设置 → 多媒体」中配置')
    const prov = this.mergedProvider(providerId)
    if (!prov) throw new Error('未知 provider: ' + providerId)
    const models = prov.models.filter((m) => capabilityOfModel(m) === cap)
    if (!models.length) throw new Error('provider "' + providerId + '" 没有可用的 ' + capLabel(cap) + ' 模型')
    const wantModel = (input && input.model) || defaults.id
    const model = models.find((m) => m.id === wantModel) || models.find((m) => m.id === defaults.id) || models[0]
    if (!model) throw new Error('provider "' + providerId + '" 找不到模型 "' + wantModel + '"')
    const { protocolId, adapter } = this._adapterFor(providerId, model, cap, prov.presetProtocol)
    if (!adapter) throw new Error('没有可执行协议 "' + protocolId + '" 的 adapter')
    return {
      adapter,
      providerId,
      modelId: model.id,
      model,
      protocolId,
      credentials: { apiKey: prov.apiKey, baseUrl: prov.baseUrl },
      providerDefaults: { ...((this.settings.mediaDefaults || {})[cap] || {}), ...((this.settings.providerDefaults || {})[providerId] || {}) },
    }
  }

  async _pollTask(target, taskId) {
    const deadline = Date.now() + POLL_TIMEOUT_MS
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS))
      let r = null
      try {
        r = await target.adapter.query(taskId, {
          dataDir: this.paths.root,
          credentials: target.credentials,
          providerId: target.providerId,
          providerDefaults: target.providerDefaults,
          task: { modelId: target.modelId, params: {} },
          log: this.log,
        })
      } catch (err) {
        this.log.warn && this.log.warn('poll ' + taskId + ' error: ' + (err && err.message))
        continue
      }
      if (!r) continue
      if (r.status === 'failed') throw new Error(r.error || r.failReason || '生成任务失败')
      if (r.status === 'done' || r.status === 'success') {
        const files = Array.isArray(r.files) ? r.files.filter(Boolean) : []
        if (files.length) return files
      }
    }
    throw new Error('生成任务超时未完成')
  }

  async generate(kind, input) {
    const inp = input || {}
    const cap = kind === 'video' ? 'video' : 'image'
    const target = this.resolveTarget(cap, inp)
    if (!target.credentials.apiKey) throw new Error('provider "' + target.providerId + '" 未配置 API Key，请到「设置 → 多媒体」配置')
    const count = clamp(inp.count || 1, 1, Number(this.config.maxCount) || 4)
    const mode = inferMediaMode(cap, inp)
    const parameterResolution = resolveMediaParameters({
      kind: cap,
      input: inp,
      providerId: target.providerId,
      model: target.model,
      providerDefaults: target.providerDefaults,
    })
    const submitCtx = {
      dataDir: this.paths.root,
      credentials: target.credentials,
      providerDefaults: target.providerDefaults,
      providerId: target.providerId,
      defaults: this.settings.defaults || {},
      log: this.log,
    }
    const fileNames = []
    let providerTaskId = null
    for (let i = 0; i < count; i++) {
      const params = {
        ...parameterResolution.resolvedParameters,
        prompt: inp.prompt,
        mode,
        modelId: target.modelId,
        model: target.modelId,
        providerId: target.providerId,
      }
      if (inp.suggestedFilename) params.filename = inp.suggestedFilename
      for (const k of ['ratio', 'resolution', 'quality', 'duration', 'format', 'size']) {
        if (inp[k] !== undefined && inp[k] !== null && inp[k] !== '') params[k] = inp[k]
      }
      const image = Array.isArray(inp.referenceImages) && inp.referenceImages.length ? inp.referenceImages : inp.image
      if (image) params.image = image
      if (inp.options && typeof inp.options === 'object' && !Array.isArray(inp.options)) Object.assign(params, inp.options)

      const res = await target.adapter.submit(params, submitCtx)
      providerTaskId = providerTaskId || (res && res.taskId) || null
      let files = Array.isArray(res && res.files) ? res.files.filter(Boolean) : []
      if (!files.length && res && res.taskId && typeof target.adapter.query === 'function') {
        files = await this._pollTask(target, res.taskId)
      }
      if (!files.length) throw new Error('生成未返回文件；provider 可能返回了异步任务但缺少可用的查询接口')
      fileNames.push(...files)
    }

    const files = []
    for (const fname of fileNames) {
      const filePath = path.join(this.paths.generatedDir, fname)
      const dims = cap === 'image' ? await readImageSize(filePath) : null
      files.push({
        filename: fname,
        path: filePath,
        url: '/api/hana-media/generated/' + encodeURIComponent(fname),
        width: dims ? dims.width : null,
        height: dims ? dims.height : null,
      })
    }
    const taskId = providerTaskId || tmpId()
    const record = {
      taskId,
      kind: cap,
      prompt: inp.prompt,
      provider: target.providerId,
      model: target.modelId,
      mode,
      files: files.map((f) => ({ filename: f.filename, path: f.path })),
      createdAt: new Date().toISOString(),
    }
    this._appendTask(record)
    return { ok: true, kind: cap, taskId, prompt: inp.prompt, provider: target.providerId, model: target.modelId, mode, files }
  }

  async transcribe(input) {
    const inp = input || {}
    const target = this.resolveTarget('speech', inp)
    if (typeof target.adapter.transcribe !== 'function') throw new Error('provider "' + target.providerId + '" 不支持语音识别')
    const filePath = inp.file || inp.path
    if (!filePath || !fs.existsSync(filePath)) throw new Error('音频文件不存在: ' + filePath)
    const res = await target.adapter.transcribe({
      file: { filePath, mime: inp.mime },
      provider: { baseUrl: target.credentials.baseUrl },
      model: target.model,
      credentials: target.credentials,
      language: inp.language,
    })
    return { ok: true, text: String((res && res.text) || ''), language: (res && res.language) || inp.language || null, provider: target.providerId, model: target.modelId }
  }

  _appendTask(record) {
    try {
      fs.mkdirSync(this.paths.tasksDir, { recursive: true })
      fs.writeFileSync(path.join(this.paths.tasksDir, record.taskId + '.json'), JSON.stringify(record, null, 2), 'utf8')
      const list = this.listTasks(0)
      const max = Number(this.config.maxTaskRecords) || 500
      if (list.length > max) {
        for (const old of list.slice(max)) {
          try { fs.unlinkSync(path.join(this.paths.tasksDir, old.taskId + '.json')) } catch { /* ignore */ }
        }
      }
    } catch (err) {
      this.log.warn && this.log.warn('append task failed: ' + (err && err.message))
    }
  }

  listTasks(limit) {
    const out = []
    let names = []
    try { names = fs.readdirSync(this.paths.tasksDir).filter((n) => n.endsWith('.json')) } catch { return out }
    for (const name of names) {
      try { out.push(JSON.parse(fs.readFileSync(path.join(this.paths.tasksDir, name), 'utf8'))) } catch { /* ignore */ }
    }
    out.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    if (limit && limit > 0) return out.slice(0, limit)
    return out
  }

  readTask(taskId) {
    try { return JSON.parse(fs.readFileSync(path.join(this.paths.tasksDir, taskId + '.json'), 'utf8')) } catch { return null }
  }

  deleteTask(taskId) {
    try { fs.unlinkSync(path.join(this.paths.tasksDir, taskId + '.json')); return true } catch { return false }
  }

  generatedFilePath(filename) {
    const base = path.basename(String(filename || ''))
    if (!base || base !== filename) throw new Error('invalid filename')
    return path.join(this.paths.generatedDir, base)
  }
}

export function createMediaManager({ paths, config, log }) {
  return new MediaManager({ paths, config, log })
}
