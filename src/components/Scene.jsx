import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { PointerLockControls, Sparkles } from '@react-three/drei'
import GradientSky from './GradientSky.jsx'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import Chunks from './Chunks.jsx'
import WordCubes from './WordCubes.jsx'
import QuizCubes from './QuizCubes.jsx'
import Player from './Player.jsx'
import { controls, playerState, onChunkDirty } from '../game/instance.js'
import { CENTER } from '../game/world.js'
import { QUALITY_PRESETS } from '../game/quality.js'
import { useGame } from '../store.js'

/**
 * Солнце следует за игроком. Карта теней пересчитывается не каждый кадр,
 * а только когда игрок заметно сместился или изменился блок — это самая
 * дорогая часть кадра, и держать её «замороженной» почти бесплатно.
 */
function Sun({ settings }) {
  const { gl } = useThree()
  const light = useRef()
  const target = useMemo(() => new THREE.Object3D(), [])
  const lastShadowPos = useRef(new THREE.Vector3(1e9, 0, 0))
  const worldDirty = useRef(false)

  useEffect(() => onChunkDirty(() => (worldDirty.current = true)), [])

  useEffect(() => {
    gl.shadowMap.enabled = settings.shadows
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    lastShadowPos.current.set(1e9, 0, 0)
    // смена режима теней требует пересборки шейдеров у материалов
    gl.info.programs?.forEach(() => {})
    return () => {
      gl.shadowMap.autoUpdate = true
    }
  }, [gl, settings.shadows])

  useFrame(() => {
    const p = playerState.pos
    if (!light.current) return
    light.current.position.set(p.x + 26, p.y + 44, p.z + 18)
    target.position.set(p.x, p.y, p.z)
    target.updateMatrixWorld()

    if (!settings.shadows) return
    if (worldDirty.current || lastShadowPos.current.distanceTo(p) > 1.2) {
      gl.shadowMap.needsUpdate = true
      worldDirty.current = false
      lastShadowPos.current.copy(p)
    }
  })

  const r = settings.shadowRadius

  return (
    <>
      <primitive object={target} />
      <directionalLight
        ref={light}
        target={target}
        castShadow={settings.shadows}
        intensity={2.1}
        color="#fff6e2"
        shadow-mapSize-width={settings.shadowSize}
        shadow-mapSize-height={settings.shadowSize}
        shadow-camera-near={1}
        shadow-camera-far={140}
        shadow-camera-left={-r}
        shadow-camera-right={r}
        shadow-camera-top={r}
        shadow-camera-bottom={-r}
        shadow-bias={-0.0008}
        shadow-normalBias={0.04}
      />
    </>
  )
}

/**
 * Следит за кадрами: показывает FPS и понижает качество, если реально тяжело.
 *
 * Важно: свёрнутая вкладка получает requestAnimationFrame раз в ~2 секунды.
 * Наивный счётчик видел бы «1 FPS» и навсегда испортил бы графику после
 * обычного alt-tab, поэтому такие замеры отбрасываем.
 */
function PerfGuard() {
  const { gl } = useThree()
  const setFps = useGame((s) => s.setFps)
  const setDiag = useGame((s) => s.setDiag)
  const dropQuality = useGame((s) => s.dropQuality)
  const frames = useRef(0)
  const acc = useRef(0)
  const slowSeconds = useRef(0)
  const gpuName = useRef('')

  useEffect(() => {
    try {
      const ctx = gl.getContext()
      const ext = ctx.getExtension('WEBGL_debug_renderer_info')
      gpuName.current = ext
        ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL)
        : ctx.getParameter(ctx.RENDERER)
    } catch {
      gpuName.current = 'неизвестно'
    }
  }, [gl])

  const reset = () => {
    frames.current = 0
    acc.current = 0
    slowSeconds.current = 0
  }

  useFrame((_, dt) => {
    // огромный шаг = вкладку сворачивали или система тормознула, замер не считается
    if (dt > 0.2 || document.hidden) {
      reset()
      return
    }

    frames.current++
    acc.current += dt
    if (acc.current < 1) return

    const fps = Math.round(frames.current / acc.current)
    const enoughSamples = frames.current >= 8
    frames.current = 0
    acc.current = 0

    if (!enoughSamples) {
      slowSeconds.current = 0
      return
    }

    setFps(fps)
    if (useGame.getState().showDiag) {
      setDiag({
        calls: gl.info.render.calls,
        tris: gl.info.render.triangles,
        width: gl.domElement.width,
        height: gl.domElement.height,
        frameMs: +(1000 / fps).toFixed(1),
        gpu: gpuName.current,
      })
    }

    if (fps < 45) {
      slowSeconds.current++
      if (slowSeconds.current >= 3) {
        slowSeconds.current = 0
        dropQuality()
      }
    } else {
      slowSeconds.current = 0
    }
  })

  return null
}

/** Масштаб рендера — сцена фрагмент-ограничена, это самый сильный рычаг. */
function RenderScale() {
  const scale = useGame((s) => s.renderScale)
  const setDpr = useThree((s) => s.setDpr)
  useEffect(() => {
    setDpr(scale)
  }, [scale, setDpr])
  return null
}

export default function Scene() {
  const phase = useGame((s) => s.phase)
  const quality = useGame((s) => s.quality)
  const glow = useGame((s) => s.glow)
  const settings = QUALITY_PRESETS[quality]

  return (
    <>
      <color attach="background" args={['#bfe7ff']} />
      <fog attach="fog" args={['#cdeeff', 60, 165]} />

      <GradientSky sunPosition={[60, 34, 22]} />

      <hemisphereLight args={['#d6f2ff', '#8fdc6a', 1.05]} />
      <ambientLight intensity={0.32} />
      <Sun settings={settings} />

      <Chunks />
      <WordCubes settings={settings} />
      <QuizCubes />
      <Player />

      {settings.sparkles && (
        <Sparkles
          count={50}
          scale={[26, 10, 26]}
          position={[CENTER, 17, CENTER]}
          size={4}
          speed={0.25}
          color="#ffe9a8"
        />
      )}

      <PointerLockControls
        ref={controls}
        onUnlock={() => {
          const s = useGame.getState()
          if (s.phase === 'playing' && !s.overlay) s.setOverlay('pause')
        }}
      />

      <RenderScale />
      <PerfGuard />

      {/* MSAA композитора здесь не используем никогда: он стоил дороже всей сцены */}
      {phase === 'playing' && glow && (
        <EffectComposer disableNormalPass multisampling={0}>
          <Bloom intensity={0.55} luminanceThreshold={0.78} luminanceSmoothing={0.3} mipmapBlur />
          <Vignette offset={0.22} darkness={0.42} />
        </EffectComposer>
      )}
    </>
  )
}
