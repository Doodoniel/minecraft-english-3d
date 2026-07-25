import { TILE_INDEX } from './textures.js'

const T = TILE_INDEX

/**
 * Типы блоков. Порядок важен — id используется в массиве вокселей.
 * tiles: [верх, низ, бок]
 */
export const BLOCKS = [
  null, // 0 — воздух
  { id: 1, name: 'grass', tiles: [T.grass_top, T.dirt, T.grass_side], solid: true },
  { id: 2, name: 'dirt', tiles: [T.dirt, T.dirt, T.dirt], solid: true },
  { id: 3, name: 'stone', tiles: [T.stone, T.stone, T.stone], solid: true },
  { id: 4, name: 'sand', tiles: [T.sand, T.sand, T.sand], solid: true },
  { id: 5, name: 'log', tiles: [T.log_top, T.log_top, T.log_side], solid: true },
  { id: 6, name: 'leaves', tiles: [T.leaves, T.leaves, T.leaves], solid: true },
  { id: 7, name: 'water', tiles: [T.water, T.water, T.water], solid: false, liquid: true },
  { id: 8, name: 'planks', tiles: [T.planks, T.planks, T.planks], solid: true },
  { id: 9, name: 'path', tiles: [T.path, T.path, T.path], solid: true },
  { id: 10, name: 'red', tiles: [T.red, T.red, T.red], solid: true },
  { id: 11, name: 'blue', tiles: [T.blue, T.blue, T.blue], solid: true },
  { id: 12, name: 'yellow', tiles: [T.yellow, T.yellow, T.yellow], solid: true },
  { id: 13, name: 'pink', tiles: [T.pink, T.pink, T.pink], solid: true },
  { id: 14, name: 'white', tiles: [T.white, T.white, T.white], solid: true },
  { id: 15, name: 'purple', tiles: [T.purple, T.purple, T.purple], solid: true },
  { id: 16, name: 'orange', tiles: [T.orange, T.orange, T.orange], solid: true },
  { id: 17, name: 'mint', tiles: [T.mint, T.mint, T.mint], solid: true },
  { id: 18, name: 'gold', tiles: [T.gold, T.gold, T.gold], solid: true },
  { id: 19, name: 'cloud', tiles: [T.cloud, T.cloud, T.cloud], solid: true },
]

export const AIR = 0
export const WATER = 7

export const isSolid = (id) => id !== AIR && BLOCKS[id] && BLOCKS[id].solid
export const isOpaque = (id) => id !== AIR && id !== WATER

/** Блоки, доступные ребёнку для строительства (нижняя панель). */
export const PALETTE = [
  { id: 10, label: 'red', ru: 'красный', color: '#ff6b6b' },
  { id: 16, label: 'orange', ru: 'оранжевый', color: '#ffa94d' },
  { id: 12, label: 'yellow', ru: 'жёлтый', color: '#ffe14f' },
  { id: 17, label: 'green', ru: 'зелёный', color: '#6ff2c8' },
  { id: 11, label: 'blue', ru: 'синий', color: '#5aa9ff' },
  { id: 15, label: 'purple', ru: 'фиолетовый', color: '#b98cff' },
  { id: 13, label: 'pink', ru: 'розовый', color: '#ff8ad8' },
  { id: 14, label: 'white', ru: 'белый', color: '#fdfdff' },
]
