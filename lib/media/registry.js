// registry.js — provider 侧媒体 adapter 注册表（移植自 hana media-adapter-registry）。
// 声明某个模型存在由 provider 决定；能执行该协议由这里注册的 adapter 决定。
export class MediaAdapterRegistry {
  constructor() {
    this._adapters = new Map()
    this._adapterRecords = new Map()
    this._protocolAdapters = new Map()
    this._adapterKeys = new Map()
  }

  register(adapter, options = {}) {
    if (!adapter || !adapter.id) throw new Error('media adapter requires id')
    const record = { adapter, owner: options.owner || null }
    this._adapters.set(adapter.id, adapter)
    this._adapterRecords.set(adapter.id, record)
    const aliases = Array.isArray(adapter.aliases) ? adapter.aliases.filter(Boolean) : []
    const protocolIds = [
      ...(adapter.protocolId ? [adapter.protocolId] : []),
      ...(Array.isArray(adapter.protocolIds) ? adapter.protocolIds : []),
    ].filter(Boolean)
    for (const alias of aliases) this._adapters.set(alias, adapter)
    for (const protocolId of protocolIds) this._protocolAdapters.set(protocolId, adapter)
    this._adapterKeys.set(adapter.id, { aliases, protocolIds })
  }

  unregister(adapterId) {
    const adapter = this._adapters.get(adapterId)
    const canonicalId = (adapter && adapter.id) || adapterId
    const keys = this._adapterKeys.get(canonicalId)
    this._adapters.delete(canonicalId)
    this._adapterRecords.delete(canonicalId)
    for (const alias of (keys && keys.aliases) || []) this._adapters.delete(alias)
    for (const protocolId of (keys && keys.protocolIds) || []) this._protocolAdapters.delete(protocolId)
    this._adapterKeys.delete(canonicalId)
  }

  get(adapterId) { return this._adapters.get(adapterId) || null }
  getProtocol(protocolId) { return this._protocolAdapters.get(protocolId) || null }

  getRecord(adapterOrId) {
    const adapterId = typeof adapterOrId === 'string' ? adapterOrId : adapterOrId && adapterOrId.id
    if (!adapterId) return null
    const adapter = this._adapters.get(adapterId) || null
    const canonicalId = (adapter && adapter.id) || adapterId
    return this._adapterRecords.get(canonicalId) || null
  }

  createSubmitContextForAdapter(adapterOrId, baseContext = {}) {
    const record = this.getRecord(adapterOrId)
    const owner = record && record.owner
    if (!owner) return baseContext
    return { ...baseContext, ...owner, owner }
  }

  getByType(type) {
    const result = []
    const seen = new Set()
    for (const adapter of this._adapters.values()) {
      if (!Array.isArray(adapter.types) || !adapter.types.includes(type) || seen.has(adapter.id)) continue
      seen.add(adapter.id)
      result.push(adapter)
    }
    return result
  }

  getDefault(type) {
    for (const adapter of this._adapters.values()) {
      if (Array.isArray(adapter.types) && adapter.types.includes(type)) return adapter
    }
    return null
  }

  list() {
    const seen = new Set()
    const result = []
    for (const adapter of this._adapters.values()) {
      if (seen.has(adapter.id)) continue
      seen.add(adapter.id)
      result.push(adapter)
    }
    return result
  }
}
