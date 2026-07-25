import * as THREE from 'three'
import { WORDS, wordByEn } from './vocab.js'
import { getEmojiAtlas } from './textures.js'

const cache = new Map()

/** Материал куба со словом: нужная ячейка атласа эмодзи + свечение темы. */
export function createEmojiMaterial(en) {
  if (cache.has(en)) return cache.get(en)

  const atlas = getEmojiAtlas(WORDS.map((w) => ({ emoji: w.emoji, en: w.en, color: w.zoneColor })))
  const word = wordByEn[en]
  const i = word.emojiIndex
  const col = i % atlas.cols
  const row = Math.floor(i / atlas.cols)

  const tex = atlas.texture.clone()
  tex.needsUpdate = true
  tex.repeat.set(1 / atlas.cols, 1 / atlas.rows)
  tex.offset.set(col / atlas.cols, 1 - (row + 1) / atlas.rows)

  const material = new THREE.MeshLambertMaterial({
    map: tex,
    emissive: new THREE.Color(word.zoneColor),
    emissiveIntensity: 0.28,
  })
  cache.set(en, material)
  return material
}
