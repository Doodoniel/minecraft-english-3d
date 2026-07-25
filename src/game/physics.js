import { isSolid } from './blocks.js'

export const PLAYER = {
  halfWidth: 0.32,
  height: 1.72,
  eye: 1.52,
}

/** Пересекается ли AABB игрока (по «ногам» в точке x,y,z) с твёрдыми блоками. */
export function collides(world, x, y, z) {
  const hw = PLAYER.halfWidth
  const x0 = Math.floor(x - hw)
  const x1 = Math.floor(x + hw)
  const z0 = Math.floor(z - hw)
  const z1 = Math.floor(z + hw)
  const y0 = Math.floor(y + 0.001)
  const y1 = Math.floor(y + PLAYER.height - 0.001)

  for (let bx = x0; bx <= x1; bx++) {
    for (let by = y0; by <= y1; by++) {
      for (let bz = z0; bz <= z1; bz++) {
        if (isSolid(world.get(bx, by, bz))) return true
      }
    }
  }
  return false
}

/**
 * Движение с коллизиями по осям + автоподъём на один блок
 * (детям так гораздо проще — не застреваешь на ступеньках).
 */
export function movePlayer(world, pos, delta, grounded) {
  let onGround = false

  // X
  if (delta.x !== 0) {
    const nx = pos.x + delta.x
    if (!collides(world, nx, pos.y, pos.z)) {
      pos.x = nx
    } else if (grounded && !collides(world, nx, pos.y + 1.02, pos.z)) {
      pos.x = nx
      pos.y += 1.02
    }
  }

  // Z
  if (delta.z !== 0) {
    const nz = pos.z + delta.z
    if (!collides(world, pos.x, pos.y, nz)) {
      pos.z = nz
    } else if (grounded && !collides(world, pos.x, pos.y + 1.02, nz)) {
      pos.z = nz
      pos.y += 1.02
    }
  }

  // Y
  if (delta.y !== 0) {
    const ny = pos.y + delta.y
    if (!collides(world, pos.x, ny, pos.z)) {
      pos.y = ny
    } else {
      if (delta.y < 0) {
        pos.y = Math.floor(pos.y) + 0.0001
        onGround = true
      }
      return { onGround, hitY: true }
    }
  }

  // проверка «стою ли на земле»
  if (!onGround && collides(world, pos.x, pos.y - 0.06, pos.z)) onGround = true

  return { onGround, hitY: false }
}

/** Луч по вокселям (алгоритм Amanatides & Woo) для ломания/установки блоков. */
export function raycastVoxel(world, origin, dir, maxDist = 6) {
  let x = Math.floor(origin.x)
  let y = Math.floor(origin.y)
  let z = Math.floor(origin.z)

  const stepX = Math.sign(dir.x)
  const stepY = Math.sign(dir.y)
  const stepZ = Math.sign(dir.z)

  const tDeltaX = stepX !== 0 ? Math.abs(1 / dir.x) : Infinity
  const tDeltaY = stepY !== 0 ? Math.abs(1 / dir.y) : Infinity
  const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dir.z) : Infinity

  const boundary = (o, s) => (s > 0 ? Math.floor(o) + 1 - o : o - Math.floor(o))
  let tMaxX = stepX !== 0 ? boundary(origin.x, stepX) * tDeltaX : Infinity
  let tMaxY = stepY !== 0 ? boundary(origin.y, stepY) * tDeltaY : Infinity
  let tMaxZ = stepZ !== 0 ? boundary(origin.z, stepZ) * tDeltaZ : Infinity

  let normal = [0, 0, 0]
  let t = 0

  while (t <= maxDist) {
    if (isSolid(world.get(x, y, z))) {
      return { hit: true, block: [x, y, z], normal }
    }
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX
      t = tMaxX
      tMaxX += tDeltaX
      normal = [-stepX, 0, 0]
    } else if (tMaxY < tMaxZ) {
      y += stepY
      t = tMaxY
      tMaxY += tDeltaY
      normal = [0, -stepY, 0]
    } else {
      z += stepZ
      t = tMaxZ
      tMaxZ += tDeltaZ
      normal = [0, 0, -stepZ]
    }
  }
  return { hit: false }
}
