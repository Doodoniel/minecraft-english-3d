/**
 * Dev-утилита: честный замер стоимости кадра через GPU timer queries
 * (EXT_disjoint_timer_query_webgl2). performance.now() тут врёт —
 * команды WebGL асинхронные, и finish() в этом окружении не синхронизирует.
 *
 * Из консоли:  const b = await import('/src/debug/bench.js'); await b.run()
 */
import * as THREE from 'three'
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  VignetteEffect,
} from 'postprocessing'
import { buildScene } from './shots.js'
import { SPAWN } from '../game/instance.js'
import { CENTER } from '../game/world.js'

function makeTimer(ctx) {
  const ext =
    ctx.getExtension('EXT_disjoint_timer_query_webgl2') ||
    ctx.getExtension('EXT_disjoint_timer_query')
  if (!ext) return null

  return async function measure(fn, runs = 20) {
    const samples = []
    for (let i = 0; i < runs; i++) {
      const q = ctx.createQuery()
      ctx.beginQuery(ext.TIME_ELAPSED_EXT, q)
      fn()
      ctx.endQuery(ext.TIME_ELAPSED_EXT)

      // ждём готовности результата
      for (let tries = 0; tries < 600; tries++) {
        await new Promise((r) => setTimeout(r, 1))
        const available = ctx.getQueryParameter(q, ctx.QUERY_RESULT_AVAILABLE)
        const disjoint = ctx.getParameter(ext.GPU_DISJOINT_EXT)
        if (available && !disjoint) {
          samples.push(ctx.getQueryParameter(q, ctx.QUERY_RESULT) / 1e6)
          break
        }
        if (disjoint) break
      }
      ctx.deleteQuery(q)
    }
    if (!samples.length) return null
    samples.sort((a, b) => a - b)
    const median = samples[Math.floor(samples.length / 2)]
    return { ms: +median.toFixed(2), fps: Math.round(1000 / median), n: samples.length }
  }
}

export async function run({ width = 1920, height = 1080 } = {}) {
  const { gl, scene, cam } = buildScene(width, height)
  const ctx = gl.getContext()
  const measure = makeTimer(ctx)
  if (!measure) return { error: 'нет расширения timer query' }

  cam.position.set(SPAWN.x, SPAWN.y + 1.52, SPAWN.z)
  cam.lookAt(CENTER, 15, CENTER)

  const light = scene.children.find((o) => o.isDirectionalLight)
  const sky = scene.children.find((o) => o.isMesh && o.material?.type === 'ShaderMaterial')
  const render = () => gl.render(scene, cam)
  const out = { size: [width, height] }

  // 1. только геометрия, без теней
  gl.shadowMap.enabled = false
  out.geometryOnly = await measure(render)

  // 2. с тенями, карта пересобирается каждый кадр (было так)
  gl.shadowMap.enabled = true
  gl.shadowMap.autoUpdate = true
  gl.shadowMap.type = THREE.PCFSoftShadowMap
  out.shadowsEveryFrame = await measure(render)

  // 3. с тенями, но карта заморожена (стало так)
  gl.shadowMap.autoUpdate = false
  gl.shadowMap.needsUpdate = true
  render()
  out.shadowsFrozen = await measure(render)

  // 4. вклад неба
  if (sky) {
    sky.visible = false
    out.withoutSky = await measure(render)
    sky.visible = true
  }

  // 5. постобработка
  const bloom = new BloomEffect({
    intensity: 0.5,
    luminanceThreshold: 0.78,
    luminanceSmoothing: 0.3,
    mipmapBlur: true,
  })
  const vignette = new VignetteEffect({ offset: 0.22, darkness: 0.42 })

  const makeComposer = (multisampling) => {
    const composer = new EffectComposer(gl, { multisampling })
    composer.addPass(new RenderPass(scene, cam))
    composer.addPass(new EffectPass(cam, bloom, vignette))
    composer.setSize(width, height)
    return composer
  }

  for (const ms of [0, 2, 4]) {
    const c = makeComposer(ms)
    c.render(0.016)
    out[`post_msaa${ms}`] = await measure(() => c.render(0.016))
    c.dispose()
  }

  out.info = {
    dpr: window.devicePixelRatio,
    calls: gl.info.render.calls,
    tris: gl.info.render.triangles,
    programs: gl.info.programs.length,
    textures: gl.info.memory.textures,
  }

  gl.dispose()
  return out
}
