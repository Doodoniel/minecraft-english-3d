/**
 * Пресеты качества.
 *
 * Замеры GPU-таймерами (1920×1080) показали, где уходит кадр:
 *   геометрия сцены            3.5 мс
 *   + тени, карта каждый кадр  6.6 мс
 *   + тени замороженные        3.6 мс   ← держим так
 *   + постобработка (bloom)   10.9 мс
 *   + постобработка MSAA×4    24.1 мс   ← было по умолчанию, отсюда и просадка
 *
 * Поэтому постобработка вынесена в отдельный необязательный тумблер «свечение»
 * и никогда не включает MSAA композитора — сглаживание берём бесплатное,
 * из основного буфера (antialias у Canvas).
 */
export const QUALITY_PRESETS = {
  high: {
    label: 'Красиво',
    emoji: '✨',
    shadows: true,
    shadowSize: 2048,
    shadowRadius: 32,
    sparkles: true,
    labelDistance: 28,
  },
  medium: {
    label: 'Средне',
    emoji: '🙂',
    shadows: true,
    shadowSize: 1024,
    shadowRadius: 24,
    sparkles: true,
    labelDistance: 20,
  },
  low: {
    label: 'Быстро',
    emoji: '🚀',
    shadows: false,
    shadowSize: 512,
    shadowRadius: 20,
    sparkles: false,
    labelDistance: 16,
  },
}

export const QUALITY_ORDER = ['high', 'medium', 'low']

/**
 * Масштаб рендера — главный рычаг, потому что сцена упирается в филлрейт:
 * замеры показали падение 109 → 49 FPS при росте пикселей в 2.25 раза.
 * Пиксель-арт спокойно переживает рендер в неполном разрешении.
 */
export const RENDER_SCALES = [
  { value: 0.75, label: 'Мягко', hint: 'быстрее всего' },
  { value: 1, label: 'Обычно', hint: '' },
  { value: 1.25, label: 'Чётко', hint: '' },
  { value: 1.5, label: 'Максимум', hint: 'самое тяжёлое' },
]

export function lowerQuality(current) {
  const i = QUALITY_ORDER.indexOf(current)
  return i >= 0 && i < QUALITY_ORDER.length - 1 ? QUALITY_ORDER[i + 1] : current
}
