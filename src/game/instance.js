import * as THREE from 'three'
import { World, CHUNK, CENTER } from './world.js'

// реэкспорт — удобно для отладочных снимков сцены из консоли
export * as THREE from 'three'

/** Единственный экземпляр мира + общее состояние игрока (без ре-рендеров React). */
export const world = new World(20260724)

/** Ссылка на PointerLockControls — чтобы UI мог захватывать мышь. */
export const controls = { current: null }

/** Точки, где парят кубы со словами. */
export const wordSpots = world.wordCubeSpots()

export const SPAWN = new THREE.Vector3(
  CENTER + 0.5,
  world.groundY(CENTER, CENTER + 9) + 1.2,
  CENTER + 9.5,
)

export const playerState = {
  pos: SPAWN.clone(),
  vel: new THREE.Vector3(),
  onGround: false,
  yaw: 0,
  inWater: false,
}

// --- «грязные» чанки: пересобираем меш после изменения блока ------------
const listeners = new Set()

export function onChunkDirty(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function setBlock(x, y, z, id) {
  world.set(x, y, z, id)
  const cx = Math.floor(x / CHUNK)
  const cz = Math.floor(z / CHUNK)
  const affected = new Set([`${cx},${cz}`])
  // соседние чанки, если блок стоит на границе
  if (x % CHUNK === 0) affected.add(`${cx - 1},${cz}`)
  if (x % CHUNK === CHUNK - 1) affected.add(`${cx + 1},${cz}`)
  if (z % CHUNK === 0) affected.add(`${cx},${cz - 1}`)
  if (z % CHUNK === CHUNK - 1) affected.add(`${cx},${cz + 1}`)
  affected.forEach((key) => listeners.forEach((fn) => fn(key)))
}
