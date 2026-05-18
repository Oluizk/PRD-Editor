import { writeFileSync, mkdirSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(__dirname, '..')
const SIZE = 256

const ACCENT = [0, 103, 192, 255]
const ACCENT_DEEP = [0, 80, 158, 255]
const WHITE = [255, 255, 255, 255]
const HIGHLIGHT = [76, 194, 255, 255]
const TRANSPARENT = [0, 0, 0, 0]

function crc32(buf) {
  let crc = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i]
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'latin1')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

const pixels = Buffer.alloc(SIZE * SIZE * 4)

function setPixel(x, y, [r, g, b, a]) {
  if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return
  const i = (y * SIZE + x) * 4
  pixels[i] = r
  pixels[i + 1] = g
  pixels[i + 2] = b
  pixels[i + 3] = a
}

function blendPixel(x, y, [r, g, b, a]) {
  if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return
  if (a === 0) return
  if (a === 255) return setPixel(x, y, [r, g, b, a])
  const i = (y * SIZE + x) * 4
  const da = pixels[i + 3] / 255
  const sa = a / 255
  const outA = sa + da * (1 - sa)
  if (outA === 0) {
    pixels[i] = 0
    pixels[i + 1] = 0
    pixels[i + 2] = 0
    pixels[i + 3] = 0
    return
  }
  pixels[i] = Math.round((r * sa + pixels[i] * da * (1 - sa)) / outA)
  pixels[i + 1] = Math.round((g * sa + pixels[i + 1] * da * (1 - sa)) / outA)
  pixels[i + 2] = Math.round((b * sa + pixels[i + 2] * da * (1 - sa)) / outA)
  pixels[i + 3] = Math.round(outA * 255)
}

function isInsideRoundedRect(x, y, x0, y0, x1, y1, radius) {
  if (x < x0 || x >= x1 || y < y0 || y >= y1) return false
  const tl = x < x0 + radius && y < y0 + radius
  const tr = x >= x1 - radius && y < y0 + radius
  const bl = x < x0 + radius && y >= y1 - radius
  const br = x >= x1 - radius && y >= y1 - radius
  if (tl) return (x - (x0 + radius)) ** 2 + (y - (y0 + radius)) ** 2 <= radius ** 2
  if (tr) return (x - (x1 - radius - 1)) ** 2 + (y - (y0 + radius)) ** 2 <= radius ** 2
  if (bl) return (x - (x0 + radius)) ** 2 + (y - (y1 - radius - 1)) ** 2 <= radius ** 2
  if (br) return (x - (x1 - radius - 1)) ** 2 + (y - (y1 - radius - 1)) ** 2 <= radius ** 2
  return true
}

// Fill transparent
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) setPixel(x, y, TRANSPARENT)
}

// Background: rounded square with vertical gradient
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    if (!isInsideRoundedRect(x, y, 0, 0, SIZE, SIZE, 48)) continue
    const t = y / SIZE
    const r = Math.round(ACCENT[0] + (ACCENT_DEEP[0] - ACCENT[0]) * t)
    const g = Math.round(ACCENT[1] + (ACCENT_DEEP[1] - ACCENT[1]) * t)
    const b = Math.round(ACCENT[2] + (ACCENT_DEEP[2] - ACCENT[2]) * t)
    setPixel(x, y, [r, g, b, 255])
  }
}

// Document panel
const DOC_X0 = 60
const DOC_Y0 = 52
const DOC_X1 = 196
const DOC_Y1 = 220
const FOLD = 32

for (let y = DOC_Y0; y < DOC_Y1; y++) {
  for (let x = DOC_X0; x < DOC_X1; x++) {
    // Cut the top-right corner (folded triangle)
    const dx = DOC_X1 - 1 - x
    const dy = y - DOC_Y0
    if (dx < FOLD && dy < FOLD && dx + dy < FOLD) continue
    setPixel(x, y, WHITE)
  }
}

// Folded corner triangle (lighter blue)
for (let y = DOC_Y0; y < DOC_Y0 + FOLD; y++) {
  for (let x = DOC_X1 - FOLD; x < DOC_X1; x++) {
    const dx = DOC_X1 - 1 - x
    const dy = y - DOC_Y0
    if (dx + dy >= FOLD && dx < FOLD && dy < FOLD) {
      setPixel(x, y, HIGHLIGHT)
    }
  }
}

// Text lines
const LINE_X = DOC_X0 + 18
const LINE_W_BASE = DOC_X1 - DOC_X0 - 36
const lines = [
  { y: 100, w: LINE_W_BASE - 6, color: ACCENT_DEEP, h: 6 },
  { y: 124, w: LINE_W_BASE - 30, color: [120, 120, 120, 255], h: 5 },
  { y: 144, w: LINE_W_BASE - 14, color: [120, 120, 120, 255], h: 5 },
  { y: 164, w: LINE_W_BASE - 60, color: [120, 120, 120, 255], h: 5 },
  { y: 188, w: LINE_W_BASE - 24, color: [120, 120, 120, 255], h: 5 }
]
for (const ln of lines) {
  for (let i = 0; i < ln.w; i++) {
    for (let h = 0; h < ln.h; h++) {
      setPixel(LINE_X + i, ln.y + h, ln.color)
    }
  }
}

// Slash command "/" hint at bottom-right
const slash = [
  { x: 174, y: 188 },
  { x: 172, y: 192 },
  { x: 170, y: 196 },
  { x: 168, y: 200 },
  { x: 166, y: 204 }
]
for (const p of slash) {
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 3; j++) {
      blendPixel(p.x + i, p.y + j, ACCENT)
    }
  }
}

// Encode PNG
const filtered = Buffer.alloc((1 + SIZE * 4) * SIZE)
for (let y = 0; y < SIZE; y++) {
  filtered[y * (1 + SIZE * 4)] = 0
  pixels.copy(filtered, y * (1 + SIZE * 4) + 1, y * SIZE * 4, (y + 1) * SIZE * 4)
}
const idatData = deflateSync(filtered)

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0)
ihdr.writeUInt32BE(SIZE, 4)
ihdr[8] = 8
ihdr[9] = 6
ihdr[10] = 0
ihdr[11] = 0
ihdr[12] = 0

const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const png = Buffer.concat([
  signature,
  pngChunk('IHDR', ihdr),
  pngChunk('IDAT', idatData),
  pngChunk('IEND', Buffer.alloc(0))
])

mkdirSync(path.join(projectRoot, 'build'), { recursive: true })
writeFileSync(path.join(projectRoot, 'build', 'icon.png'), png)
console.log(`Icon generated: build/icon.png (${png.length} bytes, ${SIZE}x${SIZE})`)
