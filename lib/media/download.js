// download.js — 保存生成媒体到 <dataDir>/generated，自动扩展名与去重命名。
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const MIME_TO_EXT = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm',
  'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/mp4': 'm4a', 'audio/webm': 'webm', 'audio/ogg': 'ogg',
}

function shortenHash(buffer) {
  return crypto.createHash('md5').update(buffer).digest('hex').slice(0, 8)
}

function sanitizeName(customName) {
  if (!customName) return null
  return String(customName)
    .replace(/[^\w\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff-]/g, '_')
    .slice(0, 80) || null
}

/**
 * 保存媒体 buffer 到 generated 目录。
 * @returns {Promise<{filename:string, filePath:string}>}
 */
export async function saveMedia(buffer, mimeType, dataDir, customName) {
  return saveImage(buffer, mimeType, dataDir, customName)
}

export async function saveImage(buffer, mimeType, dataDir, customName) {
  const ext = MIME_TO_EXT[mimeType] || 'bin'
  const hash = shortenHash(buffer)
  const safeName = sanitizeName(customName)
  const filename = safeName ? safeName + '-' + hash + '.' + ext : Date.now() + '-' + hash + '.' + ext
  const dir = path.join(dataDir, 'generated')
  fs.mkdirSync(dir, { recursive: true })
  const filePath = path.join(dir, filename)
  await fs.promises.writeFile(filePath, buffer)
  return { filename, filePath }
}
