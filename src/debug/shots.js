/**
 * Dev-утилита: собирает сцену вручную и сохраняет кадры через /__shot.
 * Не импортируется приложением — только из консоли:
 *   const s = await import('/src/debug/shots.js'); await s.run()
 */
import * as THREE from 'three'
import { world, wordSpots, SPAWN } from '../game/instance.js'
import { buildChunkGeometry, CHUNKS_PER_SIDE } from '../game/mesher.js'
import { getAtlas, makeLabelTexture } from '../game/textures.js'
import { createEmojiMaterial } from '../game/cubeMaterial.js'
import { wordByEn } from '../game/vocab.js'
import { CENTER } from '../game/world.js'

export function buildScene(width = 1000, height = 560) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const gl = new THREE.WebGLRenderer({ canvas, antialias: true })
  gl.setPixelRatio(1)
  gl.shadowMap.enabled = true
  gl.shadowMap.type = THREE.PCFSoftShadowMap
  gl.toneMapping = THREE.LinearToneMapping
  gl.toneMappingExposure = 1.06
  gl.outputColorSpace = THREE.SRGBColorSpace

  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#bfe7ff')
  scene.fog = new THREE.Fog('#cdeeff', 70, 190)

  // материалы должны совпадать с игрой, иначе замеры врут
  const { texture } = getAtlas()
  const mo = new THREE.MeshLambertMaterial({ map: texture, vertexColors: true })
  const mw = new THREE.MeshLambertMaterial({
    map: texture, vertexColors: true, transparent: true, opacity: 0.78,
    side: THREE.DoubleSide, depthWrite: false,
  })

  for (let cz = 0; cz < CHUNKS_PER_SIDE; cz++) {
    for (let cx = 0; cx < CHUNKS_PER_SIDE; cx++) {
      const g = buildChunkGeometry(world, cx, cz)
      if (g.opaque) {
        const m = new THREE.Mesh(g.opaque, mo)
        m.castShadow = true
        m.receiveShadow = true
        scene.add(m)
      }
      if (g.water) scene.add(new THREE.Mesh(g.water, mw))
    }
  }

  for (const s of wordSpots) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), createEmojiMaterial(s.en))
    m.position.set(s.position[0], s.position[1], s.position[2])
    m.castShadow = true
    scene.add(m)

    const lab = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeLabelTexture(s.en, { accent: wordByEn[s.en].zoneColor }),
        transparent: true,
        depthWrite: false,
      }),
    )
    lab.position.set(s.position[0], s.position[1] + 1.25, s.position[2])
    lab.scale.set(2.3, 0.72, 1)
    scene.add(lab)
  }

  scene.add(new THREE.HemisphereLight('#d6f2ff', '#8fdc6a', 1.05))
  scene.add(new THREE.AmbientLight(0xffffff, 0.32))

  const dir = new THREE.DirectionalLight('#fff6e2', 2.1)
  dir.castShadow = true
  dir.shadow.mapSize.set(2048, 2048)
  const c = dir.shadow.camera
  c.left = -40; c.right = 40; c.top = 40; c.bottom = -40; c.near = 1; c.far = 160
  c.updateProjectionMatrix()
  scene.add(dir.target)
  scene.add(dir)

  const cam = new THREE.PerspectiveCamera(75, width / height, 0.1, 400)

  const shot = async (pos, look, name, fov = 75) => {
    cam.fov = fov
    cam.updateProjectionMatrix()
    cam.position.set(...pos)
    cam.lookAt(...look)
    dir.position.set(pos[0] + 26, pos[1] + 44, pos[2] + 18)
    dir.target.position.set(...look)
    dir.target.updateMatrixWorld()
    gl.render(scene, cam)
    const data = canvas.toDataURL('image/jpeg', 0.75)
    const r = await fetch('/__shot', { method: 'POST', headers: { 'x-shot-name': name }, body: data })
    return r.ok ? r.text() : `ERR ${r.status}`
  }

  return { shot, scene, gl, cam }
}

export async function run() {
  const { shot, gl } = buildScene()
  const eye = [SPAWN.x, SPAWN.y + 1.52, SPAWN.z]
  const out = {}
  out.spawn = await shot(eye, [CENTER, 15, CENTER], '01-spawn')
  out.aerial = await shot([CENTER, 46, CENTER + 52], [CENTER, 10, CENTER], '02-aerial', 60)
  const zc = world.zoneCenters[0]
  out.zone = await shot([zc.x - 13, 16.5, zc.z + 2], [zc.x, 14, zc.z], '03-zone-animals')
  out.arch = await shot([CENTER + 20, 18, CENTER + 20], [CENTER, 14, CENTER], '04-arch', 70)
  out.stats = { calls: gl.info.render.calls, tris: gl.info.render.triangles }
  return out
}
