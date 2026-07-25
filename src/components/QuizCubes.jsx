import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { createEmojiMaterial } from '../game/cubeMaterial.js'
import { wordByEn } from '../game/vocab.js'
import { useGame } from '../store.js'

function QuizCube({ option, index }) {
  const group = useRef()
  const ring = useRef()
  const material = useMemo(() => createEmojiMaterial(option.en), [option.en])
  const word = wordByEn[option.en]

  useFrame((state) => {
    const t = state.clock.elapsedTime + index * 0.9
    if (group.current) {
      group.current.position.y = option.position[1] + Math.sin(t * 2) * 0.22
      group.current.rotation.y = Math.sin(t * 0.8) * 0.6
    }
    if (ring.current) {
      ring.current.rotation.z = t * 1.2
      ring.current.scale.setScalar(1 + Math.sin(t * 3) * 0.08)
    }
  })

  return (
    <group ref={group} position={option.position}>
      <mesh castShadow material={material}>
        <boxGeometry args={[1.1, 1.1, 1.1]} />
      </mesh>

      {/* световое кольцо под кубом — видно, куда бежать */}
      <mesh ref={ring} position={[0, -0.9, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.8, 1.15, 32]} />
        <meshBasicMaterial
          color={word.zoneColor}
          transparent
          opacity={0.65}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      <Sparkles count={22} scale={3} size={5} speed={0.7} color="#ffe14f" />
    </group>
  )
}

export default function QuizCubes() {
  const quiz = useGame((s) => s.quiz)
  if (!quiz) return null
  return (
    <group>
      {quiz.options.map((o, i) => (
        <QuizCube key={o.en} option={o} index={i} />
      ))}
    </group>
  )
}
