/**
 * Dev-утилита: профилирование ЖИВОЙ сцены игры (без создания новых WebGL-контекстов —
 * лишние контексты на встроенной графике сами по себе роняют FPS).
 *
 * Из консоли:  const p = await import('/src/debug/profile.js'); await p.gpu()
 */

function timer(ctx) {
  const ext =
    ctx.getExtension('EXT_disjoint_timer_query_webgl2') ||
    ctx.getExtension('EXT_disjoint_timer_query')
  if (!ext) return null

  return async function measure(fn, runs = 24) {
    const samples = []
    for (let i = 0; i < runs; i++) {
      const q = ctx.createQuery()
      ctx.beginQuery(ext.TIME_ELAPSED_EXT, q)
      fn()
      ctx.endQuery(ext.TIME_ELAPSED_EXT)
      for (let t = 0; t < 400; t++) {
        await new Promise((r) => setTimeout(r, 1))
        if (ctx.getParameter(ext.GPU_DISJOINT_EXT)) break
        if (ctx.getQueryParameter(q, ctx.QUERY_RESULT_AVAILABLE)) {
          samples.push(ctx.getQueryParameter(q, ctx.QUERY_RESULT) / 1e6)
          break
        }
      }
      ctx.deleteQuery(q)
    }
    if (!samples.length) return null
    samples.sort((a, b) => a - b)
    return +samples[Math.floor(samples.length / 2)].toFixed(2)
  }
}

function classify(scene) {
  const groups = { sky: [], sprites: [], sparkles: [], cubes: [], glow: [], chunks: [], water: [] }
  scene.traverse((o) => {
    if (o.isSprite) groups.sprites.push(o)
    else if (o.isPoints) groups.sparkles.push(o)
    else if (o.isMesh) {
      const m = o.material
      if (m?.type === 'ShaderMaterial' && m.uniforms?.sunPosition) groups.sky.push(o)
      else if (o.geometry?.type === 'BoxGeometry') {
        if (m?.blending === 2 /* AdditiveBlending */) groups.glow.push(o)
        else groups.cubes.push(o)
      } else if (m?.transparent) groups.water.push(o)
      else groups.chunks.push(o)
    }
  })
  return groups
}

/** Стоимость каждой группы объектов на GPU (мс на кадр). */
export async function gpu() {
  const state = window.__three
  if (!state) return { error: 'сцена ещё не создана' }
  const { gl, scene, camera } = state
  const measure = timer(gl.getContext())
  if (!measure) return { error: 'нет timer query' }

  const groups = classify(scene)
  const render = () => gl.render(scene, camera)
  const out = { counts: {}, ms: {} }
  Object.entries(groups).forEach(([k, v]) => (out.counts[k] = v.length))

  out.ms.full = await measure(render)

  for (const [name, objects] of Object.entries(groups)) {
    if (!objects.length) continue
    objects.forEach((o) => (o.visible = false))
    const without = await measure(render)
    objects.forEach((o) => (o.visible = true))
    out.ms[`without_${name}`] = without
    out.ms[`cost_${name}`] = +(out.ms.full - without).toFixed(2)
  }

  // стоимость самой карты теней
  const auto = gl.shadowMap.autoUpdate
  gl.shadowMap.autoUpdate = true
  out.ms.shadowsEveryFrame = await measure(render)
  gl.shadowMap.autoUpdate = auto
  out.ms.shadowMapCost = +(out.ms.shadowsEveryFrame - out.ms.full).toFixed(2)

  out.info = {
    canvas: [gl.domElement.width, gl.domElement.height],
    calls: gl.info.render.calls,
    tris: gl.info.render.triangles,
  }
  return out
}

/** Сколько времени кадра уходит на JS (React/useFrame), а не на GPU. */
export async function cpu(seconds = 3) {
  return new Promise((resolve) => {
    const frames = []
    let last = performance.now()
    const t0 = last
    function tick() {
      const now = performance.now()
      frames.push(now - last)
      last = now
      if (now - t0 < seconds * 1000) requestAnimationFrame(tick)
      else {
        frames.sort((a, b) => a - b)
        resolve({
          frames: frames.length,
          medianMs: +frames[Math.floor(frames.length / 2)].toFixed(2),
          p95Ms: +frames[Math.floor(frames.length * 0.95)].toFixed(2),
          fps: Math.round(1000 / frames[Math.floor(frames.length / 2)]),
        })
      }
    }
    requestAnimationFrame(tick)
  })
}
