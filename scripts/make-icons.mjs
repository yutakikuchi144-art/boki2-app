// アプリのアイコン（PNG）を作るスクリプト。外部ライブラリを使わず、PNGを直接組み立てる。
// 使い方: npm run icons
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'

const INDIGO = [0x2b, 0x4c, 0x9b]
const WHITE = [0xff, 0xff, 0xff]
const PALE = [0x95, 0xa6, 0xcd]

function crc32(buf) {
  let c, crc = 0xffffffff
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crc = (crc >>> 8) ^ c
  }
  return (crc ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function makePng(size) {
  const u = size / 64 // 64x64 の設計図を拡大
  const px = (x, y) => {
    const X = x / u, Y = y / u
    const line = (y0, x0, x1) => Math.abs(Y - y0) <= 1.6 && X >= x0 && X <= x1
    if (line(20, 16, 48) || line(32, 16, 48) || line(44, 16, 36)) return WHITE
    if (Math.abs(X - 32) <= 1.6 && Y >= 14 && Y <= 50) return PALE
    return INDIGO
  }
  const raw = Buffer.alloc((size * 3 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0
    for (let x = 0; x < size; x++) {
      const [r, g, b] = px(x, y)
      const i = y * (size * 3 + 1) + 1 + x * 3
      raw[i] = r; raw[i + 1] = g; raw[i + 2] = b
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ])
}
for (const s of [192, 512]) writeFileSync(`public/icon-${s}.png`, makePng(s))
console.log('icons written')
