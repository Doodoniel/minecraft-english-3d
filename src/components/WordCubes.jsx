import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { wordSpots, world, playerState } from '../game/instance.js'
import { wordByEn } from '../game/vocab.js'
import { makeLabelTexture } from '../game/textures.js'
import { createEmojiMaterial } from '../game/cubeMaterial.js'
import { useGame } from '../store.js'

function WordCube({ spot, index, labelDistance }) {
  const group = useRef()
  const glow = useRef()
  const label = useRef()
  const material = useMemo(() => createEmojiMaterial(spot.en), [spot.en])
  const word = wordByEn[spot.en]

  const labelMap = useMemo(
    () => makeLabelTexture(word.en, { accent: word.zoneColor }),
    [word.en, word.zoneColor],
  )

  useFrame((state) => {
    const t = state.clock.elapsedTime + index * 0.7
    const g = group.current
    if (!g) return

    // далёкие кубики не анимируем и прячем у них подписи
    const dx = spot.position[0] - playerState.pos.x
    const dz = spot.position[2] - playerState.pos.z
    const dist2 = dx * dx + dz * dz
    if (label.current) label.current.visible = dist2 < labelDistance * labelDistance
    if (dist2 > 46 * 46) return

    g.position.y = spot.position[1] + Math.sin(t * 1.4) * 0.18
    g.rotation.y = t * 0.5

    if (glow.current) {
      const s = 1.18 + Math.sin(t * 2.2) * 0.05
      glow.current.scale.setScalar(s)
      glow.current.material.opacity = 0.16 + Math.sin(t * 2.2) * 0.05
    }
  })

  return (
    <group ref={group} position={spot.position}>
      <mesh castShadow material={material}>
        <boxGeometry args={[0.9, 0.9, 0.9]} />
      </mesh>

      <mesh ref={glow}>
        <boxGeometry args={[0.9, 0.9, 0.9]} />
        <meshBasicMaterial
          color={word.zoneColor}
          transparent
          opacity={0.18}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      <sprite ref={label} position={[0, 1.25, 0]} scale={[2.3, 0.72, 1]}>
        <spriteMaterial map={labelMap} transparent depthWrite={false} />
      </sprite>
    </group>
  )
}

/** Одно облако искр на всю зону вместо искр у каждого кубика. */
function ZoneSparkles() {
  return (
    <group>
      {world.zoneCenters.map((zc) => (
        <Sparkles
          key={zc.key}
          count={26}
          scale={[14, 5, 14]}
          position={[zc.x, 15, zc.z]}
          size={4}
          speed={0.35}
          color="#ffffff"
        />
      ))}
    </group>
  )
}

export default function WordCubes({ settings }) {
  const collected = useGame((s) => s.collectedCubes)
  return (
    <group>
      {wordSpots
        .filter((s) => !collected.includes(s.en))
        .map((spot, i) => (
          <WordCube key={spot.en} spot={spot} index={i} labelDistance={settings.labelDistance} />
        ))}
      {settings.sparkles && <ZoneSparkles />}
    </group>
  )
}
