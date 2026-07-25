import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { world, playerState, setBlock, wordSpots, SPAWN } from '../game/instance.js'
import { movePlayer, raycastVoxel, PLAYER } from '../game/physics.js'
import { AIR, WATER, PALETTE } from '../game/blocks.js'
import { useGame } from '../store.js'
import { sfx } from '../game/audio.js'

const WALK = 5.4
const SPRINT = 8.4
const GRAVITY = -26
const JUMP = 9.2
const REACH = 2.9

export default function Player() {
  const { camera, gl } = useThree()
  const keys = useRef({})
  const nearest = useRef(null)
  const highlight = useRef()
  const bob = useRef(0)
  const forward = useMemo(() => new THREE.Vector3(), [])
  const right = useMemo(() => new THREE.Vector3(), [])
  const wish = useMemo(() => new THREE.Vector3(), [])
  const delta = useMemo(() => new THREE.Vector3(), [])
  const aim = useMemo(() => new THREE.Vector3(), []) // переиспользуем: луч кидается каждый кадр

  // --- клавиатура ------------------------------------------------------
  useEffect(() => {
    const down = (e) => {
      const store = useGame.getState()
      if (e.code === 'F3') {
        e.preventDefault()
        store.toggleDiag()
        return
      }
      if (e.code === 'KeyJ' && store.phase === 'playing') {
        e.preventDefault()
        store.setOverlay(store.overlay === 'journal' ? null : 'journal')
        return
      }
      if (store.overlay) return

      keys.current[e.code] = true

      if (e.code === 'KeyE' && nearest.current) {
        sfx.click()
        store.openCard(nearest.current)
        nearest.current = null
        store.setHint(null)
      }
      if (e.code === 'KeyR') store.repeatQuiz()

      const digit = Number(e.code.replace('Digit', ''))
      if (e.code.startsWith('Digit') && digit >= 1 && digit <= PALETTE.length) {
        store.selectBlock(PALETTE[digit - 1].id)
        sfx.click()
      }
    }
    const up = (e) => {
      keys.current[e.code] = false
    }
    const blur = () => {
      keys.current = {}
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [])

  // --- ломать / ставить блоки ------------------------------------------
  useEffect(() => {
    const dom = gl.domElement
    const onPointerDown = (e) => {
      if (!document.pointerLockElement) return
      const store = useGame.getState()
      if (store.overlay) return

      const dir = camera.getWorldDirection(new THREE.Vector3())
      const hit = raycastVoxel(world, camera.position, dir, 6)
      if (!hit.hit) return

      if (e.button === 0) {
        const [x, y, z] = hit.block
        if (y <= 1) return
        setBlock(x, y, z, AIR)
        sfx.break()
      } else if (e.button === 2) {
        const [x, y, z] = hit.block
        const nx = x + hit.normal[0]
        const ny = y + hit.normal[1]
        const nz = z + hit.normal[2]
        if (ny < 0 || ny > 45) return
        // не ставим блок внутрь игрока
        const p = playerState.pos
        const overlapXZ =
          Math.abs(nx + 0.5 - p.x) < PLAYER.halfWidth + 0.5 &&
          Math.abs(nz + 0.5 - p.z) < PLAYER.halfWidth + 0.5
        const overlapY = ny + 1 > p.y && ny < p.y + PLAYER.height
        if (overlapXZ && overlapY) return
        setBlock(nx, ny, nz, store.selectedBlock)
        sfx.place()
      }
    }
    const noMenu = (e) => e.preventDefault()
    dom.addEventListener('pointerdown', onPointerDown)
    dom.addEventListener('contextmenu', noMenu)
    return () => {
      dom.removeEventListener('pointerdown', onPointerDown)
      dom.removeEventListener('contextmenu', noMenu)
    }
  }, [camera, gl])

  // --- главный цикл ----------------------------------------------------
  useFrame((state, rawDt) => {
    const store = useGame.getState()
    const dt = Math.min(rawDt, 0.05)
    const pos = playerState.pos
    const vel = playerState.vel
    const paused = store.phase !== 'playing' || !!store.overlay

    // направления движения из поворота камеры
    camera.getWorldDirection(forward)
    forward.y = 0
    if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1)
    forward.normalize()
    right.crossVectors(forward, camera.up).normalize()

    const k = keys.current
    let fwd = 0
    let side = 0
    if (!paused) {
      if (k.KeyW || k.ArrowUp) fwd += 1
      if (k.KeyS || k.ArrowDown) fwd -= 1
      if (k.KeyD || k.ArrowRight) side += 1
      if (k.KeyA || k.ArrowLeft) side -= 1
    }

    const head = world.get(Math.floor(pos.x), Math.floor(pos.y + 1.2), Math.floor(pos.z))
    const feet = world.get(Math.floor(pos.x), Math.floor(pos.y + 0.2), Math.floor(pos.z))
    const inWater = head === WATER || feet === WATER
    playerState.inWater = inWater

    const sprinting = !!k.ShiftLeft && fwd > 0 && !inWater
    const speed = (sprinting ? SPRINT : WALK) * (inWater ? 0.62 : 1)

    wish.set(0, 0, 0)
    wish.addScaledVector(forward, fwd)
    wish.addScaledVector(right, side)
    if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(speed)

    vel.x = wish.x
    vel.z = wish.z

    // прыжок / плавание
    if (inWater) {
      vel.y += GRAVITY * 0.22 * dt
      if (!paused && k.Space) vel.y = 3.6
      vel.y = Math.max(vel.y, -3.2)
    } else {
      vel.y += GRAVITY * dt
      if (!paused && k.Space && playerState.onGround) {
        vel.y = JUMP
        playerState.onGround = false
      }
    }
    vel.y = Math.max(vel.y, -32)

    delta.set(vel.x * dt, vel.y * dt, vel.z * dt)
    const res = movePlayer(world, pos, delta, playerState.onGround)
    playerState.onGround = res.onGround
    if (res.hitY) vel.y = 0

    // упал за карту — возвращаем на площадь
    if (pos.y < -6) {
      pos.copy(SPAWN)
      vel.set(0, 0, 0)
    }

    // покачивание головы при ходьбе
    const moving = (fwd !== 0 || side !== 0) && playerState.onGround
    bob.current += moving ? dt * (sprinting ? 13 : 9) : 0
    const bobY = moving ? Math.sin(bob.current) * 0.045 : 0

    camera.position.set(pos.x, pos.y + PLAYER.eye + bobY, pos.z)

    // лёгкое «ускорение» через угол обзора
    const targetFov = sprinting ? 82 : 75
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6)
      camera.updateProjectionMatrix()
    }

    if (paused) return

    // --- подсветка блока под прицелом ---------------------------------
    const dir = camera.getWorldDirection(new THREE.Vector3())
    const hit = raycastVoxel(world, camera.position, dir, 6)
    if (highlight.current) {
      if (hit.hit) {
        highlight.current.visible = true
        highlight.current.position.set(hit.block[0] + 0.5, hit.block[1] + 0.5, hit.block[2] + 0.5)
      } else {
        highlight.current.visible = false
      }
    }

    // --- ближайший куб со словом --------------------------------------
    let best = null
    let bestDist = REACH
    for (const spot of wordSpots) {
      if (store.collectedCubes.includes(spot.en)) continue
      const dx = spot.position[0] - pos.x
      const dy = spot.position[1] - (pos.y + 1)
      const dz = spot.position[2] - pos.z
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
      if (d < bestDist) {
        bestDist = d
        best = spot.en
      }
    }
    nearest.current = best
    store.setHint(best)

    // --- викторина ------------------------------------------------------
    if (store.pendingQuiz && !store.quiz) {
      spawnQuiz(store, pos, forward, right)
    }
    if (store.quiz) {
      for (const opt of store.quiz.options) {
        const dx = opt.position[0] - pos.x
        const dz = opt.position[2] - pos.z
        const dy = opt.position[1] - (pos.y + 1)
        if (Math.hypot(dx, dz) < 1.25 && Math.abs(dy) < 2.4) {
          store.answerQuiz(opt.en)
          break
        }
      }
    }
  })

  return (
    <mesh ref={highlight} visible={false}>
      <boxGeometry args={[1.005, 1.005, 1.005]} />
      <meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.55} />
    </mesh>
  )
}

/** Расставляем три кубика перед игроком: один правильный, два — отвлекающие. */
function spawnQuiz(store, pos, forward, right) {
  const pool = [...store.learned]
  if (pool.length < 3) return

  const picks = []
  while (picks.length < 3 && pool.length) {
    picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
  }
  const answer = picks[Math.floor(Math.random() * picks.length)]

  const options = picks.map((en, i) => {
    const offset = (i - 1) * 3.4
    const x = pos.x + forward.x * 8 + right.x * offset
    const z = pos.z + forward.z * 8 + right.z * offset
    const bx = Math.floor(x)
    const bz = Math.floor(z)
    const y = world.groundY(bx, bz) + 2.2
    return { en, position: [bx + 0.5, y, bz + 0.5] }
  })

  store.startQuiz(options, answer)
}
