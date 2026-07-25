import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { world, onChunkDirty } from '../game/instance.js'
import { buildChunkGeometry, CHUNKS_PER_SIDE } from '../game/mesher.js'
import { getAtlas } from '../game/textures.js'

/**
 * Материалы намеренно Lambert, а не Standard: освещение здесь плоское,
 * а объём даёт запечённый AO — PBR-расчёт на каждый пиксель просто съедал бы кадры.
 */
function useMaterials() {
  return useMemo(() => {
    const { texture } = getAtlas()
    const opaque = new THREE.MeshLambertMaterial({
      map: texture,
      vertexColors: true,
    })
    const water = new THREE.MeshLambertMaterial({
      map: texture,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      emissive: new THREE.Color('#0a3d66'),
      emissiveIntensity: 0.12,
    })
    return { opaque, water }
  }, [])
}

function Chunk({ cx, cz, materials }) {
  const [version, setVersion] = useState(0)

  useEffect(() => {
    return onChunkDirty((key) => {
      if (key === `${cx},${cz}`) setVersion((v) => v + 1)
    })
  }, [cx, cz])

  const geos = useMemo(() => buildChunkGeometry(world, cx, cz), [cx, cz, version])

  useEffect(() => {
    return () => {
      geos.opaque?.dispose()
      geos.water?.dispose()
    }
  }, [geos])

  return (
    <group>
      {geos.opaque && <mesh geometry={geos.opaque} material={materials.opaque} castShadow receiveShadow />}
      {geos.water && <mesh geometry={geos.water} material={materials.water} renderOrder={2} />}
    </group>
  )
}

export default function Chunks() {
  const materials = useMaterials()
  const list = useMemo(() => {
    const out = []
    for (let cz = 0; cz < CHUNKS_PER_SIDE; cz++) {
      for (let cx = 0; cx < CHUNKS_PER_SIDE; cx++) out.push({ cx, cz })
    }
    return out
  }, [])

  return (
    <group>
      {list.map(({ cx, cz }) => (
        <Chunk key={`${cx},${cz}`} cx={cx} cz={cz} materials={materials} />
      ))}
    </group>
  )
}
