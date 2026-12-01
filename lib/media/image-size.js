// image-size.js — 从文件头读取图片宽高（PNG/JPEG），视频返回 null。
import { createReadStream } from 'node:fs'

export async function readImageSize(filePath) {
  if (!filePath) return null
  const lower = String(filePath).toLowerCase()
  if (lower.endsWith('.mp4') || lower.endsWith('.mov') || lower.endsWith('.webm')) return null
  const chunks = []
  let totalLen = 0
  const NEEDED = 32 * 1024
  return new Promise((resolve) => {
    const stream = createReadStream(filePath, { start: 0, end: NEEDED - 1 })
    stream.on('data', (chunk) => { chunks.push(chunk); totalLen += chunk.length })
    stream.on('end', () => resolve(parseSize(Buffer.concat(chunks, totalLen))))
    stream.on('error', () => resolve(null))
  })
}

function parseSize(buf) {
  if (!buf || buf.length < 8) return null
  // PNG: signature + IHDR at byte 16: width(4) + height(4)
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    if (buf.length < 24) return null
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }
  }
  // JPEG: scan for SOF0 (0xFF 0xC0) or SOF2 (0xFF 0xC2)
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xff) break
      const marker = buf[offset + 1]
      if (marker === 0xc0 || marker === 0xc2) {
        return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) }
      }
      const segLen = buf.readUInt16BE(offset + 2)
      offset += 2 + segLen
    }
  }
  return null
}
