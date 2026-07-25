import * as THREE from 'three'
import { BLOCKS, AIR, WATER } from './blocks.js'
import { getAtlas } from './textures.js'
import { CHUNK, H, W } from './world.js'

/**
 * Построение геометрии чанка: отсечение невидимых граней + запечённый AO.
 * Возвращает две геометрии — непрозрачную и воду.
 */

// corners: 4 угла грани в порядке обхода против часовой стрелки (снаружи)
const FACES = [
  { dir: [0, 1, 0], tile: 0, light: 1.0, corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { dir: [0, -1, 0], tile: 1, light: 0.5, corners: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]] },
  { dir: [0, 0, 1], tile: 2, light: 0.84, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { dir: [0, 0, -1], tile: 2, light: 0.76, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
  { dir: [1, 0, 0], tile: 2, light: 0.7, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { dir: [-1, 0, 0], tile: 2, light: 0.92, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
]

const AO_LEVELS = [0.46, 0.63, 0.81, 1.0]

// «непрозрачный» для расчёта AO и отсечения граней
const opaque = (id) => id !== AIR && id !== WATER

function faceUV(rect) {
  // порядок совпадает с corners: 0,1 — низ; 2,3 — верх
  return [
    [rect.u0, rect.v1],
    [rect.u1, rect.v1],
    [rect.u1, rect.v0],
    [rect.u0, rect.v0],
  ]
}

export function buildChunkGeometry(world, cx, cz) {
  const { uv: atlasUV } = getAtlas()

  const pos = []
  const uvs = []
  const col = []
  const nor = []
  const indices = []
  const wPos = []
  const wUv = []
  const wCol = []
  const wNor = []
  const wIndices = []

  const x0 = cx * CHUNK
  const z0 = cz * CHUNK

  for (let y = 0; y < H; y++) {
    for (let lz = 0; lz < CHUNK; lz++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const x = x0 + lx
        const z = z0 + lz
        const id = world.get(x, y, z)
        if (id === AIR) continue

        const isWater = id === WATER
        const block = BLOCKS[id]
        if (!block) continue

        for (let f = 0; f < 6; f++) {
          const face = FACES[f]
          const [dx, dy, dz] = face.dir
          const nId = world.get(x + dx, y + dy, z + dz)

          if (isWater) {
            if (nId === WATER || opaque(nId)) continue
          } else if (opaque(nId)) {
            continue
          }

          const tileIndex = block.tiles[face.tile]
          const rect = atlasUV[tileIndex]
          const uvSet = faceUV(rect)

          const P = isWater ? wPos : pos
          const U = isWater ? wUv : uvs
          const C = isWater ? wCol : col
          const N = isWater ? wNor : nor

          const base = P.length / 3
          for (let c = 0; c < 4; c++) {
            const corner = face.corners[c]
            let vy = y + corner[1]
            // поверхность воды чуть ниже кубика — так красивее
            if (isWater && corner[1] === 1) vy -= 0.12

            P.push(x + corner[0], vy, z + corner[2])
            U.push(uvSet[c][0], uvSet[c][1])
            N.push(dx, dy, dz)

            let shade = face.light
            if (!isWater) shade *= ambientOcclusion(world, x, y, z, face.dir, corner)
            C.push(shade, shade, shade)
          }

          const idxArr = isWater ? wIndices : indices
          idxArr.push(base, base + 1, base + 2, base, base + 2, base + 3)
        }
      }
    }
  }

  return {
    opaque: makeGeometry(pos, uvs, col, nor, indices),
    water: makeGeometry(wPos, wUv, wCol, wNor, wIndices),
  }
}

function ambientOcclusion(world, x, y, z, dir, corner) {
  // оси в плоскости грани
  const axis = dir[0] !== 0 ? 0 : dir[1] !== 0 ? 1 : 2
  const a = (axis + 1) % 3
  const b = (axis + 2) % 3

  const da = corner[a] * 2 - 1
  const db = corner[b] * 2 - 1

  const off = (oa, ob) => {
    const p = [x, y, z]
    p[axis] += dir[axis]
    p[a] += oa
    p[b] += ob
    return opaque(world.get(p[0], p[1], p[2])) ? 1 : 0
  }

  const s1 = off(da, 0)
  const s2 = off(0, db)
  const cor = off(da, db)
  const level = s1 && s2 ? 0 : 3 - (s1 + s2 + cor)
  return AO_LEVELS[level]
}

function makeGeometry(pos, uvs, col, nor, indices) {
  if (pos.length === 0) return null
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setIndex(indices)
  g.computeBoundingSphere()
  return g
}

export const CHUNKS_PER_SIDE = W / CHUNK
