import { create } from 'zustand'
import { WORDS, ZONES, wordByEn } from './game/vocab.js'
import { sfx, speak } from './game/audio.js'
import { QUALITY_PRESETS, lowerQuality } from './game/quality.js'

const ZONE_BY_KEY = Object.fromEntries(ZONES.map((z) => [z.key, z]))

export const useGame = create((set, get) => ({
  // --- фазы -----------------------------------------------------------
  phase: 'menu', // menu | playing
  overlay: null, // null | 'card' | 'journal' | 'help' | 'win'
  started: false,

  // --- прогресс -------------------------------------------------------
  learned: [], // список en-слов
  stars: 0,
  collectedCubes: [], // en-слова, кубы которых уже собраны
  zonesDone: [],

  // --- текущие сущности -----------------------------------------------
  activeWord: null, // слово в открытой карточке
  quest: null, // { en } — «найди слово» (TPR)
  quiz: null, // { answer, options: [{en, position}] }
  pendingQuiz: false,
  toast: null,
  hint: null, // подсказка под прицелом
  selectedBlock: 10,

  // --- производительность ---------------------------------------------
  quality: 'high',
  autoQuality: true, // пока игрок сам не выбрал — подстраиваемся под железо
  glow: false, // постобработка: красиво, но стоит дороже всей остальной сцены
  renderScale: 1,
  fps: 0,
  showDiag: false,
  diag: null, // { calls, tris, width, height, gpu }

  // --- действия -------------------------------------------------------
  start: () => set({ phase: 'playing', started: true, overlay: null }),

  setHint: (hint) => {
    if (get().hint !== hint) set({ hint })
  },

  showToast: (text, emoji = '✨', ms = 2600) => {
    const id = Math.random()
    set({ toast: { text, emoji, id } })
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null })
    }, ms)
  },

  selectBlock: (id) => set({ selectedBlock: id }),

  /** Открыть карточку слова (куб собран игроком). */
  openCard: (en) => {
    const word = wordByEn[en]
    if (!word) return
    sfx.collect()
    set({ activeWord: word, overlay: 'card' })
  },

  closeCard: () => set({ activeWord: null, overlay: null }),

  /** Слово выучено: карточка пройдена, буквы собраны. */
  finishCard: () => {
    const { activeWord, learned, collectedCubes, stars, zonesDone } = get()
    if (!activeWord) return
    const en = activeWord.en
    const nextLearned = learned.includes(en) ? learned : [...learned, en]
    const nextCubes = collectedCubes.includes(en) ? collectedCubes : [...collectedCubes, en]
    let nextStars = stars + 2
    let nextZones = zonesDone

    // бонус за полностью пройденную тему
    const zone = ZONE_BY_KEY[activeWord.zone]
    const zoneWords = zone.words.map((w) => w.en)
    const zoneComplete = zoneWords.every((w) => nextLearned.includes(w))
    if (zoneComplete && !zonesDone.includes(zone.key)) {
      nextZones = [...zonesDone, zone.key]
      nextStars += 5
      setTimeout(() => {
        get().showToast(`Тема «${zone.title}» пройдена! +5 ⭐`, '🏆', 4000)
        sfx.star()
      }, 700)
    }

    set({
      learned: nextLearned,
      collectedCubes: nextCubes,
      stars: nextStars,
      zonesDone: nextZones,
      activeWord: null,
      overlay: null,
    })

    // каждые 3 слова — мини-викторина «найди на слух»
    if (nextLearned.length > 0 && nextLearned.length % 3 === 0 && nextLearned.length < WORDS.length) {
      setTimeout(() => set({ pendingQuiz: true }), 900)
    }

    if (nextLearned.length === WORDS.length) {
      setTimeout(() => set({ overlay: 'win' }), 900)
    }
  },

  /** Викторина: кубы уже расставлены компонентом сцены. */
  startQuiz: (options, answer) => {
    set({ quiz: { options, answer }, pendingQuiz: false })
    const word = wordByEn[answer]
    get().showToast('Слушай и беги к нужному кубику!', '👂', 3200)
    setTimeout(() => speak(`Where is the ${word.en}? Find the ${word.en}!`), 400)
  },

  repeatQuiz: () => {
    const quiz = get().quiz
    if (quiz) speak(`Find the ${quiz.answer}!`)
  },

  answerQuiz: (en) => {
    const quiz = get().quiz
    if (!quiz) return
    if (en === quiz.answer) {
      sfx.success()
      speak(`Yes! ${en}. Well done!`)
      set({ quiz: null, stars: get().stars + 3 })
      get().showToast('Правильно! +3 ⭐', '🎉', 3000)
    } else {
      sfx.wrong()
      const word = wordByEn[quiz.answer]
      get().showToast(`Это ${wordByEn[en]?.ru || '?'}. Ищи: ${word.ru}`, '🤔', 3000)
      setTimeout(() => speak(`Try again. Find the ${quiz.answer}.`), 300)
    }
  },

  cancelQuiz: () => set({ quiz: null }),

  setOverlay: (overlay) => set({ overlay }),

  setFps: (fps) => {
    if (get().fps !== fps) set({ fps })
  },

  /** Выбор игрока — отключает автоподстройку. */
  setQuality: (quality) => set({ quality, autoQuality: false }),

  toggleGlow: () => set({ glow: !get().glow }),

  setRenderScale: (renderScale) => set({ renderScale }),

  toggleDiag: () => set({ showDiag: !get().showDiag }),

  setDiag: (diag) => set({ diag }),

  /** Автоматическое понижение, если кадры проседают. */
  dropQuality: () => {
    const { quality, autoQuality, renderScale } = get()
    if (!autoQuality) return

    const next = lowerQuality(quality)
    if (next !== quality) {
      set({ quality: next })
      get().showToast(
        `Настроили графику под твой компьютер: «${QUALITY_PRESETS[next].label}»`,
        '⚙️',
        3500,
      )
      return
    }

    // пресеты кончились — снижаем разрешение рендера, оно решает больше всего
    if (renderScale > 0.75) {
      set({ renderScale: 0.75 })
      get().showToast('Уменьшили разрешение, чтобы стало плавнее', '⚙️', 3500)
    }
  },

  reset: () =>
    set({
      learned: [],
      stars: 0,
      collectedCubes: [],
      zonesDone: [],
      quiz: null,
      overlay: null,
      activeWord: null,
    }),
}))

export { ZONE_BY_KEY }

// в dev-режиме удобно дёргать состояние из консоли
if (import.meta.env.DEV) window.useGame = useGame
