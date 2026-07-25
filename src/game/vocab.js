/**
 * Словарь уровня: 4 темы по 6 слов (A0, для начинающих детей).
 * emojiIndex проставляется автоматически и используется как UV-смещение
 * в атласе эмодзи для кубов со словами.
 */

export const ZONES = [
  {
    key: 'animals',
    title: 'Ферма зверей',
    titleEn: 'Animals',
    color: '#6ff2c8',
    blockId: 17, // mint
    angle: -Math.PI / 4,
    words: [
      { en: 'cat', ru: 'кот', emoji: '🐱' },
      { en: 'dog', ru: 'собака', emoji: '🐶' },
      { en: 'bird', ru: 'птица', emoji: '🐦' },
      { en: 'fish', ru: 'рыба', emoji: '🐟' },
      { en: 'frog', ru: 'лягушка', emoji: '🐸' },
      { en: 'bee', ru: 'пчела', emoji: '🐝' },
    ],
  },
  {
    key: 'food',
    title: 'Сад вкусняшек',
    titleEn: 'Food',
    color: '#ff6b6b',
    blockId: 10, // red
    angle: Math.PI / 4,
    words: [
      { en: 'apple', ru: 'яблоко', emoji: '🍎' },
      { en: 'banana', ru: 'банан', emoji: '🍌' },
      { en: 'milk', ru: 'молоко', emoji: '🥛' },
      { en: 'cake', ru: 'торт', emoji: '🍰' },
      { en: 'egg', ru: 'яйцо', emoji: '🥚' },
      { en: 'carrot', ru: 'морковь', emoji: '🥕' },
    ],
  },
  {
    key: 'nature',
    title: 'Волшебный луг',
    titleEn: 'Nature',
    color: '#5aa9ff',
    blockId: 11, // blue
    angle: (3 * Math.PI) / 4,
    words: [
      { en: 'tree', ru: 'дерево', emoji: '🌳' },
      { en: 'flower', ru: 'цветок', emoji: '🌸' },
      { en: 'sun', ru: 'солнце', emoji: '☀️' },
      { en: 'star', ru: 'звезда', emoji: '⭐' },
      { en: 'cloud', ru: 'облако', emoji: '☁️' },
      { en: 'rain', ru: 'дождь', emoji: '🌧️' },
    ],
  },
  {
    key: 'things',
    title: 'Городок вещей',
    titleEn: 'Things',
    color: '#b98cff',
    blockId: 15, // purple
    angle: (-3 * Math.PI) / 4,
    words: [
      { en: 'house', ru: 'дом', emoji: '🏠' },
      { en: 'ball', ru: 'мяч', emoji: '⚽' },
      { en: 'book', ru: 'книга', emoji: '📖' },
      { en: 'boat', ru: 'лодка', emoji: '⛵' },
      { en: 'car', ru: 'машина', emoji: '🚗' },
      { en: 'hat', ru: 'шляпа', emoji: '🎩' },
    ],
  },
]

/** Простая русская транскрипция — детям 5–9 лет так легче начать говорить. */
const TR = {
  cat: 'кэт', dog: 'дог', bird: 'бёрд', fish: 'фиш', frog: 'фрог', bee: 'би',
  apple: 'эпл', banana: 'бэна́на', milk: 'милк', cake: 'кейк', egg: 'эг', carrot: 'кэ́рот',
  tree: 'три', flower: 'фла́уэр', sun: 'сан', star: 'стар', cloud: 'клауд', rain: 'рэйн',
  house: 'ха́ус', ball: 'бол', book: 'бук', boat: 'бо́ут', car: 'кар', hat: 'хэт',
}

// плоский список слов с индексами в атласе эмодзи
export const WORDS = []
ZONES.forEach((zone) => {
  zone.words.forEach((w) => {
    WORDS.push({
      ...w,
      tr: TR[w.en] || '',
      zone: zone.key,
      zoneTitle: zone.title,
      zoneColor: zone.color,
      emojiIndex: WORDS.length,
    })
  })
})

export const EMOJIS = WORDS.map((w) => w.emoji)
export const wordByEn = Object.fromEntries(WORDS.map((w) => [w.en, w]))

/** Короткая фраза для озвучки при сборе слова. */
export function sentenceFor(word) {
  const vowel = /^[aeiou]/i.test(word.en)
  if (word.zone === 'animals') return `This is a ${word.en}. Hello, ${word.en}!`
  if (word.zone === 'food') return `${vowel ? 'An' : 'A'} ${word.en}. Yummy!`
  if (word.zone === 'nature') return `Look! ${vowel ? 'An' : 'A'} ${word.en}.`
  return `I have ${vowel ? 'an' : 'a'} ${word.en}.`
}
