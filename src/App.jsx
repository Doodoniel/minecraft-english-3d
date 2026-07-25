import { Suspense, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import Scene from './components/Scene.jsx'
import Hud from './ui/Hud.jsx'
import WordCard from './ui/WordCard.jsx'
import { StartScreen, PauseScreen, HelpScreen, Journal, WinScreen } from './ui/Screens.jsx'
import { useGame } from './store.js'
import { CENTER } from './game/world.js'

export default function App() {
  const phase = useGame((s) => s.phase)
  const overlay = useGame((s) => s.overlay)
  const [ready, setReady] = useState(false)

  // сначала рисуем загрузку, потом строим мир (он тяжёлый)
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 80)
    return () => clearTimeout(t)
  }, [])

  // любое окно поверх игры отпускает мышь
  useEffect(() => {
    if (overlay && document.pointerLockElement) document.exitPointerLock()
  }, [overlay])

  return (
    <div className="app">
      {ready && (
        <Canvas
          shadows="percentage"
          dpr={[1, 1.5]}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          camera={{ fov: 75, near: 0.1, far: 400, position: [CENTER, 16, CENTER + 10] }}
          onCreated={(state) => {
            state.gl.toneMapping = THREE.LinearToneMapping
            state.gl.toneMappingExposure = 1.06
            if (import.meta.env.DEV) window.__three = state
          }}
        >
          <Suspense fallback={null}>
            <Scene />
          </Suspense>
        </Canvas>
      )}

      {!ready && (
        <div className="overlay overlay-start">
          <div className="loader">
            <div className="loader-cubes">🟩🟨🟦</div>
            Строим кубический мир…
          </div>
        </div>
      )}

      {phase === 'playing' && !overlay && <Hud />}
      {overlay === 'card' && <WordCard />}
      {overlay === 'pause' && <PauseScreen />}
      {overlay === 'help' && <HelpScreen />}
      {overlay === 'journal' && <Journal />}
      {overlay === 'win' && <WinScreen />}
      {phase === 'menu' && ready && <StartScreen />}
    </div>
  )
}
