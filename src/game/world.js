import { createNoise2D } from 'simplex-noise'
import { AIR, WATER, isSolid } from './blocks.js'
import { ZONES } from './vocab.js'

export const W = 96 // ширина/глубина мира в блоках
export const H = 48 // высота
export const SEA = 8 // уровень воды
export const CHUNK = 16
export const CENTER = W / 2
export const ZONE_DIST = 28

function mulberry32(a) {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const lerp = (a, b, t) => a + (b - a) * t
const clamp01 = (v) => Math.max(0, Math.min(1, v))
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0))
  return t * t * (3 - 2 * t)
}

export class World {
  constructor(seed = 1337) {
    this.data = new Uint8Array(W * W * H)
    this.height = new Int16Array(W * W)
    this.rng = mulberry32(seed)
    const noise = createNoise2D(mulberry32(seed + 1))
    const noise2 = createNoise2D(mulberry32(seed + 2))
    this.noise = noise
    this.noise2 = noise2
    this.cloudNoise = createNoise2D(mulberry32(seed + 3))

    this.zoneCenters = ZONES.map((z) => ({
      key: z.key,
      x: Math.round(CENTER + Math.cos(z.angle) * ZONE_DIST),
      z: Math.round(CENTER + Math.sin(z.angle) * ZONE_DIST),
      blockId: z.blockId,
      angle: z.angle,
    }))

    this.generate()
  }

  index(x, y, z) {
    return x + W * (z + W * y)
  }

  get(x, y, z) {
    if (x < 0 || z < 0 || x >= W || z >= W || y >= H) return AIR
    if (y < 0) return 3 // «бесконечный» камень снизу
    return this.data[this.index(x, y, z)]
  }

  set(x, y, z, id) {
    if (x < 0 || z < 0 || x >= W || z >= W || y < 0 || y >= H) return
    this.data[this.index(x, y, z)] = id
  }

  solidAt(x, y, z) {
    return isSolid(this.get(x, y, z))
  }

  /** Верхняя твёрдая точка колонки (для спавна объектов). */
  groundY(x, z) {
    for (let y = H - 1; y >= 0; y--) {
      if (isSolid(this.get(x, y, z))) return y
    }
    return 0
  }

  // --- генерация -------------------------------------------------------

  naturalHeight(x, z) {
    const n1 = this.noise(x / 46, z / 46)
    const n2 = this.noise2(x / 17, z / 17)
    const n3 = this.noise(x / 8, z / 8)
    return 9 + n1 * 4.5 + n2 * 2.2 + n3 * 0.8
  }

  targetHeight(x, z) {
    let h = this.naturalHeight(x, z)

    // центральная площадь — ровная
    const dPlaza = Math.hypot(x - CENTER, z - CENTER)
    h = lerp(11, h, smoothstep(10, 17, dPlaza))

    // площадки тематических зон
    for (const zc of this.zoneCenters) {
      const d = Math.hypot(x - zc.x, z - zc.z)
      h = lerp(12, h, smoothstep(9, 15, d))
    }

    // дорожки от площади к зонам тоже выравниваем
    for (const zc of this.zoneCenters) {
      const t = this.pathParam(x, z, zc)
      if (t.d < 5) {
        const flat = lerp(11, 12, t.k)
        h = lerp(flat, h, smoothstep(2.2, 5, t.d))
      }
    }

    return h
  }

  /** Расстояние до отрезка «площадь → зона» и параметр вдоль него. */
  pathParam(x, z, zc) {
    const ax = CENTER
    const az = CENTER
    const bx = zc.x
    const bz = zc.z
    const dx = bx - ax
    const dz = bz - az
    const len2 = dx * dx + dz * dz
    let k = ((x - ax) * dx + (z - az) * dz) / len2
    k = clamp01(k)
    const px = ax + dx * k
    const pz = az + dz * k
    return { d: Math.hypot(x - px, z - pz), k }
  }

  generate() {
    // 1. рельеф
    for (let z = 0; z < W; z++) {
      for (let x = 0; x < W; x++) {
        const h = Math.max(2, Math.min(H - 12, Math.round(this.targetHeight(x, z))))
        this.height[x + z * W] = h
        const beach = h <= SEA + 1
        for (let y = 0; y <= h; y++) {
          let id = 3 // stone
          if (y === h) id = beach ? 4 : 1
          else if (y > h - 4) id = beach ? 4 : 2
          this.set(x, y, z, id)
        }
        for (let y = h + 1; y <= SEA; y++) this.set(x, y, z, WATER)
      }
    }

    this.pavePaths()
    this.decorate()
    this.buildPlaza()
    this.zoneCenters.forEach((zc, i) => this.buildZone(zc, ZONES[i]))
    this.buildClouds()
  }

  /** Светлые дорожки от площади к каждой зоне — ребёнок сразу видит, куда идти. */
  pavePaths() {
    for (let z = 0; z < W; z++) {
      for (let x = 0; x < W; x++) {
        const h = this.height[x + z * W]
        if (h <= SEA + 1) continue
        for (const zc of this.zoneCenters) {
          const { d } = this.pathParam(x, z, zc)
          if (d < 2.1) {
            this.set(x, h, z, 9)
            break
          }
          if (d < 2.9) {
            this.set(x, h, z, zc.blockId)
            break
          }
        }
      }
    }
  }

  isSpecialArea(x, z) {
    if (Math.hypot(x - CENTER, z - CENTER) < 15) return true
    for (const zc of this.zoneCenters) {
      if (Math.hypot(x - zc.x, z - zc.z) < 14) return true
      if (this.pathParam(x, z, zc).d < 4) return true
    }
    return false
  }

  decorate() {
    const rng = this.rng
    // деревья
    for (let i = 0; i < 260; i++) {
      const x = 4 + Math.floor(rng() * (W - 8))
      const z = 4 + Math.floor(rng() * (W - 8))
      const h = this.height[x + z * W]
      if (h <= SEA + 1 || this.isSpecialArea(x, z)) continue
      if (this.get(x, h, z) !== 1) continue
      this.plantTree(x, h + 1, z, rng)
    }
    // цветы и кустики
    const flowerIds = [10, 12, 13, 16, 15]
    for (let i = 0; i < 700; i++) {
      const x = 2 + Math.floor(rng() * (W - 4))
      const z = 2 + Math.floor(rng() * (W - 4))
      const h = this.height[x + z * W]
      if (h <= SEA + 1) continue
      if (this.get(x, h, z) !== 1 || this.get(x, h + 1, z) !== AIR) continue
      if (rng() < 0.55) this.set(x, h + 1, z, flowerIds[Math.floor(rng() * flowerIds.length)])
    }
  }

  plantTree(x, y, z, rng) {
    const trunk = 4 + Math.floor(rng() * 3)
    for (let i = 0; i < trunk; i++) this.set(x, y + i, z, 5)
    const top = y + trunk
    const r = 2
    for (let dy = -2; dy <= 1; dy++) {
      const rad = dy >= 1 ? 1 : r
      for (let dx = -rad; dx <= rad; dx++) {
        for (let dz = -rad; dz <= rad; dz++) {
          if (Math.abs(dx) === rad && Math.abs(dz) === rad && rng() < 0.7) continue
          const yy = top + dy
          if (this.get(x + dx, yy, z + dz) === AIR) this.set(x + dx, yy, z + dz, 6)
        }
      }
    }
    this.set(x, top + 1, z, 6)
  }

  /** Центральная площадь: пол из досок, радужная арка, фонтан. */
  buildPlaza() {
    const y = 11
    for (let dz = -10; dz <= 10; dz++) {
      for (let dx = -10; dx <= 10; dx++) {
        const d = Math.hypot(dx, dz)
        if (d > 10) continue
        const x = CENTER + dx
        const z = CENTER + dz
        const ring = Math.floor(d)
        const id = ring % 3 === 0 ? 9 : 8
        this.set(x, y, z, id)
        for (let yy = y + 1; yy < y + 6; yy++) this.set(x, yy, z, AIR)
      }
    }

    // большая радужная арка — под ней проходишь, она не загораживает вид
    const rainbow = [10, 16, 12, 17, 11, 15]
    for (let i = 0; i < rainbow.length; i++) {
      const R = 15 - i
      for (let a = 0; a <= 64; a++) {
        const t = (a / 64) * Math.PI
        const px = Math.round(CENTER + Math.cos(t) * R)
        const py = Math.round(y + Math.sin(t) * R)
        const pz = CENTER
        if (this.get(px, py, pz) === AIR) this.set(px, py, pz, rainbow[i])
      }
    }

    // маленький фонтан по центру
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const edge = Math.max(Math.abs(dx), Math.abs(dz)) === 2
        this.set(CENTER + dx, y + 1, CENTER + dz, edge ? 14 : WATER)
      }
    }
    this.set(CENTER, y + 2, CENTER, WATER)
    this.set(CENTER, y + 3, CENTER, 18)
  }

  /** Площадка темы: цветной пол, ворота-арка, золотые постаменты. */
  buildZone(zc, zone) {
    const y = 12
    for (let dz = -9; dz <= 9; dz++) {
      for (let dx = -9; dx <= 9; dx++) {
        const d = Math.hypot(dx, dz)
        if (d > 9) continue
        const x = zc.x + dx
        const z = zc.z + dz
        const ring = Math.floor(d) % 2 === 0
        this.set(x, y, z, ring ? zc.blockId : 14)
        for (let yy = y + 1; yy < y + 7; yy++) this.set(x, yy, z, AIR)
      }
    }

    // ворота со стороны площади
    const gx = Math.round(zc.x - Math.cos(zc.angle) * 9)
    const gz = Math.round(zc.z - Math.sin(zc.angle) * 9)
    const perpX = -Math.sin(zc.angle)
    const perpZ = Math.cos(zc.angle)
    for (const side of [-3, 3]) {
      const px = Math.round(gx + perpX * side)
      const pz = Math.round(gz + perpZ * side)
      for (let i = 1; i <= 5; i++) this.set(px, y + i, pz, zc.blockId)
      this.set(px, y + 6, pz, 18)
    }
    for (let s = -3; s <= 3; s++) {
      const px = Math.round(gx + perpX * s)
      const pz = Math.round(gz + perpZ * s)
      this.set(px, y + 6, pz, 18)
    }

    // постаменты под кубы со словами
    zone.words.forEach((_, i) => {
      const a = (i / zone.words.length) * Math.PI * 2 + Math.PI / 6
      const px = Math.round(zc.x + Math.cos(a) * 6)
      const pz = Math.round(zc.z + Math.sin(a) * 6)
      this.set(px, y + 1, pz, 18)
    })
  }

  buildClouds() {
    // редкие пухлые облака высоко в небе — небо должно оставаться светлым
    for (let y = 38; y <= 39; y++) {
      for (let z = 0; z < W; z++) {
        for (let x = 0; x < W; x++) {
          const n = this.cloudNoise((x + y * 37) / 19, (z + y * 37) / 19)
          if (n > 0.74) this.set(x, y, z, 19)
        }
      }
    }
  }

  /** Точки спавна кубов со словами (по кругу внутри каждой зоны). */
  wordCubeSpots() {
    const spots = []
    this.zoneCenters.forEach((zc, zi) => {
      const zone = ZONES[zi]
      zone.words.forEach((w, i) => {
        const a = (i / zone.words.length) * Math.PI * 2 + Math.PI / 6
        const x = Math.round(zc.x + Math.cos(a) * 6)
        const z = Math.round(zc.z + Math.sin(a) * 6)
        spots.push({ en: w.en, zone: zone.key, position: [x + 0.5, 14.5, z + 0.5] })
      })
    })
    return spots
  }
}
