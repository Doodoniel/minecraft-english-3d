import * as THREE from 'three'

/**
 * Процедурный атлас текстур в стиле Minecraft.
 * Каждый тайл рисуется как 16x16 «логических пикселей», вокруг добавляется
 * рамка-дубликат края (padding) — чтобы мипмапы не смешивали соседние тайлы.
 */

const TILE_PX = 16 // логических пикселей в тайле
const SCALE = 8 // реальных пикселей на один логический
const PAD = 1 // рамка в логических пикселях
const CELL = (TILE_PX + PAD * 2) * SCALE // 144
const COLS = 8
const ROWS = 4

// --- утилиты цвета -----------------------------------------------------

function hex(c) {
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255]
}

function shade(c, amount) {
  const [r, g, b] = hex(c)
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amount * 255)))
  return `rgb(${f(r)},${f(g)},${f(b)})`
}

// быстрый детерминированный шум по координатам
function hash(x, y, seed = 0) {
  let h = x * 374761393 + y * 668265263 + seed * 1442695040
  h = (h ^ (h >> 13)) * 1274126177
  h = h ^ (h >> 16)
  return ((h >>> 0) % 1000) / 1000
}

// --- описания тайлов ---------------------------------------------------
// Каждая функция возвращает CSS-цвет для логического пикселя (x, y)

const speckle = (base, spread, seed) => (x, y) => {
  const n = hash(x, y, seed)
  return shade(base, (n - 0.5) * spread)
}

const TILES = {
  grass_top: (x, y) => {
    const n = hash(x, y, 1)
    if (n > 0.93) return shade(0x9be86a, 0.06)
    return shade(0x7ed957, (n - 0.5) * 0.13)
  },
  grass_side: (x, y) => {
    const edge = 2 + Math.floor(hash(x, 0, 7) * 3) // рваная граница травы
    if (y < edge) return shade(0x7ed957, (hash(x, y, 1) - 0.5) * 0.13)
    if (y === edge) return shade(0x6cc247, (hash(x, y, 2) - 0.5) * 0.1)
    return shade(0xb07a4e, (hash(x, y, 3) - 0.5) * 0.14)
  },
  dirt: speckle(0xb07a4e, 0.16, 4),
  stone: (x, y) => {
    const n = hash(x, y, 5)
    if (n > 0.9) return shade(0xaeb5c0, -0.04)
    return shade(0xc9ced6, (n - 0.5) * 0.12)
  },
  sand: (x, y) => {
    const n = hash(x, y, 6)
    if (n > 0.94) return shade(0xfff6cf, 0.05)
    return shade(0xf7e3a1, (n - 0.5) * 0.1)
  },
  log_side: (x, y) => {
    const stripe = x % 5 === 0 || x % 7 === 3
    const base = stripe ? 0x9c6a34 : 0xc08a45
    return shade(base, (hash(x, y, 8) - 0.5) * 0.1)
  },
  log_top: (x, y) => {
    const r = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5))
    const ring = Math.floor(r / 1.6) % 2 === 0
    return shade(ring ? 0xd9a45f : 0xbb8340, (hash(x, y, 9) - 0.5) * 0.08)
  },
  leaves: (x, y) => {
    const n = hash(x, y, 10)
    if (n > 0.86) return shade(0x9bf06a, 0.03)
    if (n < 0.16) return shade(0x46b52f, -0.02)
    return shade(0x62d83f, (n - 0.5) * 0.1)
  },
  water: (x, y) => {
    const wave = Math.sin(x * 0.9 + y * 0.4) * 0.5 + 0.5
    return shade(0x46b6ff, (wave - 0.5) * 0.14 + (hash(x, y, 11) - 0.5) * 0.05)
  },
  planks: (x, y) => {
    if (y % 5 === 4) return shade(0xd9a45f, -0.08)
    const seam = (x + (Math.floor(y / 5) % 2) * 8) % 16 === 0
    if (seam) return shade(0xd9a45f, -0.05)
    return shade(0xffcf8a, (hash(x, y, 12) - 0.5) * 0.08)
  },
  path: (x, y) => {
    const n = hash(x, y, 13)
    if (n > 0.88) return shade(0xfff9ec, 0.04)
    return shade(0xece2cd, (n - 0.5) * 0.1)
  },
  // яркие «творческие» блоки
  red: speckle(0xff6b6b, 0.09, 20),
  blue: speckle(0x5aa9ff, 0.09, 21),
  yellow: speckle(0xffe14f, 0.09, 22),
  pink: speckle(0xff8ad8, 0.09, 23),
  white: speckle(0xfdfdff, 0.05, 24),
  purple: speckle(0xb98cff, 0.09, 25),
  orange: speckle(0xffa94d, 0.09, 26),
  mint: speckle(0x6ff2c8, 0.09, 27),
  gold: (x, y) => {
    const n = hash(x, y, 28)
    if (n > 0.92) return '#fffbe0'
    return shade(0xffc93c, (n - 0.5) * 0.14)
  },
  cloud: (x, y) => {
    const n = hash(x, y, 29)
    return shade(0xffffff, (n - 0.5) * 0.05)
  },
}

export const TILE_NAMES = Object.keys(TILES)
export const TILE_INDEX = Object.fromEntries(TILE_NAMES.map((n, i) => [n, i]))

// --- построение атласа -------------------------------------------------

let cachedTexture = null
let cachedUV = null

function buildAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = COLS * CELL
  canvas.height = ROWS * CELL
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingEnabled = false

  const uv = []

  TILE_NAMES.forEach((name, i) => {
    const col = i % COLS
    const row = Math.floor(i / COLS)
    const ox = col * CELL
    const oy = row * CELL
    const fn = TILES[name]
    const clamp = (v) => Math.max(0, Math.min(TILE_PX - 1, v))

    for (let py = -PAD; py < TILE_PX + PAD; py++) {
      for (let px = -PAD; px < TILE_PX + PAD; px++) {
        ctx.fillStyle = fn(clamp(px), clamp(py))
        ctx.fillRect(ox + (px + PAD) * SCALE, oy + (py + PAD) * SCALE, SCALE, SCALE)
      }
    }

    // UV-область без рамки
    const inset = PAD * SCALE
    uv.push({
      u0: (ox + inset) / canvas.width,
      v0: 1 - (oy + inset) / canvas.height,
      u1: (ox + CELL - inset) / canvas.width,
      v1: 1 - (oy + CELL - inset) / canvas.height,
    })
  })

  return { canvas, uv }
}

export function getAtlas() {
  if (cachedTexture) return { texture: cachedTexture, uv: cachedUV }
  const { canvas, uv } = buildAtlas()
  const tex = new THREE.CanvasTexture(canvas)
  tex.magFilter = THREE.NearestFilter // хрустящий пиксель-арт вблизи
  tex.minFilter = THREE.LinearMipmapLinearFilter // без «шума» вдали
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  cachedTexture = tex
  cachedUV = uv
  return { texture: tex, uv }
}

/** Текстура-атлас с эмодзи для кубов со словами (8x8 ячеек по 128px). */
const EMOJI_COLS = 8
const EMOJI_CELL = 128
let emojiCache = null

export function getEmojiAtlas(items) {
  if (emojiCache) return emojiCache
  const rows = Math.ceil(items.length / EMOJI_COLS)
  const canvas = document.createElement('canvas')
  canvas.width = EMOJI_COLS * EMOJI_CELL
  canvas.height = rows * EMOJI_CELL
  const ctx = canvas.getContext('2d')

  items.forEach((item, i) => {
    const col = i % EMOJI_COLS
    const row = Math.floor(i / EMOJI_COLS)
    const ox = col * EMOJI_CELL
    const oy = row * EMOJI_CELL
    const pad = 6

    // светлая плашка с цветной рамкой темы
    ctx.fillStyle = '#ffffff'
    roundRect(ctx, ox + pad, oy + pad, EMOJI_CELL - pad * 2, EMOJI_CELL - pad * 2, 18)
    ctx.fill()
    ctx.strokeStyle = item.color || '#ffd23f'
    ctx.lineWidth = 8
    roundRect(ctx, ox + pad + 4, oy + pad + 4, EMOJI_CELL - pad * 2 - 8, EMOJI_CELL - pad * 2 - 8, 14)
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `78px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`
    ctx.fillText(item.emoji, ox + EMOJI_CELL / 2, oy + EMOJI_CELL / 2 - 6)

    ctx.font = `bold 22px "Baloo 2","Comic Sans MS","Segoe UI",sans-serif`
    ctx.fillStyle = '#2b3a55'
    ctx.fillText(item.en.toUpperCase(), ox + EMOJI_CELL / 2, oy + EMOJI_CELL - 26)
  })

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  emojiCache = { texture: tex, cols: EMOJI_COLS, rows, cell: EMOJI_CELL }
  return emojiCache
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Табличка с текстом (для парящих подписей в 3D). */
export function makeLabelTexture(text, { color = '#2b3a55', bg = '#ffffff', accent = '#ffd23f' } = {}) {
  const w = 512
  const h = 160
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = bg
  roundRect(ctx, 8, 8, w - 16, h - 16, 40)
  ctx.fill()
  ctx.strokeStyle = accent
  ctx.lineWidth = 10
  roundRect(ctx, 16, 16, w - 32, h - 32, 34)
  ctx.stroke()

  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let size = 72
  ctx.font = `bold ${size}px "Baloo 2","Comic Sans MS","Segoe UI",sans-serif`
  while (ctx.measureText(text).width > w - 80 && size > 24) {
    size -= 4
    ctx.font = `bold ${size}px "Baloo 2","Comic Sans MS","Segoe UI",sans-serif`
  }
  ctx.fillText(text, w / 2, h / 2 + 4)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
