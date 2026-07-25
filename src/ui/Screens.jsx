import { useGame } from '../store.js'
import { controls } from '../game/instance.js'
import { WORDS, ZONES } from '../game/vocab.js'
import { sfx, speak } from '../game/audio.js'
import { QUALITY_PRESETS, QUALITY_ORDER, RENDER_SCALES } from '../game/quality.js'

function resume() {
  const s = useGame.getState()
  s.setOverlay(null)
  controls.current?.lock()
}

/** Стартовый экран. */
export function StartScreen() {
  const start = useGame((s) => s.start)
  return (
    <div className="overlay overlay-start">
      <div className="start-card">
        <div className="start-cubes">🟩 🟨 🟦 🟥</div>
        <h1 className="start-title">English Craft 3D</h1>
        <p className="start-sub">Кубический мир, где английские слова живут внутри блоков</p>

        <div className="start-grid">
          <div className="start-item"><b>🎯 Собирай</b>кубики со словами и учи их</div>
          <div className="start-item"><b>👂 Слушай</b>настоящее произношение</div>
          <div className="start-item"><b>🔤 Составляй</b>слова из букв</div>
          <div className="start-item"><b>🏃 Беги</b>к нужному слову в викторине</div>
          <div className="start-item"><b>🧱 Строй</b>из цветных блоков</div>
          <div className="start-item"><b>⭐ Копи</b>звёзды за каждое слово</div>
        </div>

        <Controls />

        <button
          className="btn btn-huge"
          onClick={() => {
            sfx.star()
            start()
            controls.current?.lock()
          }}
        >
          ▶ Играть!
        </button>
        <div className="start-note">Нажми «Играть» и води мышкой, чтобы смотреть по сторонам</div>
      </div>
    </div>
  )
}

function Controls() {
  return (
    <div className="controls">
      <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> — ходить</div>
      <div><kbd>Space</kbd> — прыжок / плыть</div>
      <div><kbd>Shift</kbd> — бежать</div>
      <div><kbd>E</kbd> — взять слово</div>
      <div><kbd>ЛКМ</kbd> — сломать блок</div>
      <div><kbd>ПКМ</kbd> — поставить блок</div>
      <div><kbd>1</kbd>–<kbd>8</kbd> — цвет блока</div>
      <div><kbd>J</kbd> — словарик</div>
    </div>
  )
}

/** Настройки графики. */
export function Settings() {
  const quality = useGame((s) => s.quality)
  const setQuality = useGame((s) => s.setQuality)
  const glow = useGame((s) => s.glow)
  const toggleGlow = useGame((s) => s.toggleGlow)
  const renderScale = useGame((s) => s.renderScale)
  const setRenderScale = useGame((s) => s.setRenderScale)
  const fps = useGame((s) => s.fps)

  return (
    <div className="settings">
      <div className="settings-row">
        <span className="settings-label">Графика</span>
        <div className="settings-buttons">
          {QUALITY_ORDER.map((key) => (
            <button
              key={key}
              className={`btn btn-mini ${quality === key ? 'active' : ''}`}
              onClick={() => {
                sfx.click()
                setQuality(key)
              }}
            >
              {QUALITY_PRESETS[key].emoji} {QUALITY_PRESETS[key].label}
            </button>
          ))}
        </div>
      </div>
      <div className="settings-row">
        <span className="settings-label">Чёткость</span>
        <div className="settings-buttons">
          {RENDER_SCALES.map((s) => (
            <button
              key={s.value}
              className={`btn btn-mini ${renderScale === s.value ? 'active' : ''}`}
              onClick={() => {
                sfx.click()
                setRenderScale(s.value)
              }}
              title={s.hint}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <div className="settings-row">
        <span className="settings-label">Свечение</span>
        <div className="settings-buttons">
          <button
            className={`btn btn-mini ${glow ? 'active' : ''}`}
            onClick={() => {
              sfx.click()
              toggleGlow()
            }}
          >
            {glow ? '✨ Включено' : '○ Выключено'}
          </button>
          <span className="settings-note">красиво, но заметно тяжелее</span>
        </div>
      </div>
      <div className="settings-fps">
        Сейчас: {fps} кадров в секунду · подробности — клавиша <kbd>F3</kbd>
      </div>
    </div>
  )
}

/** Пауза (Esc). */
export function PauseScreen() {
  return (
    <div className="overlay">
      <div className="card card-narrow">
        <h2 className="card-word">Пауза</h2>
        <p className="card-task">Отдохни и возвращайся в кубический мир!</p>
        <Settings />
        <Controls />
        <button className="btn btn-primary" onClick={() => { sfx.click(); resume() }}>
          ▶ Продолжить
        </button>
      </div>
    </div>
  )
}

/** Как играть. */
export function HelpScreen() {
  return (
    <div className="overlay">
      <div className="card card-narrow">
        <h2 className="card-word">Как играть</h2>
        <ol className="help-list">
          <li>Иди по дорожке к цветным воротам — там 4 темы слов.</li>
          <li>Подойди к парящему кубику и нажми <kbd>E</kbd>.</li>
          <li>Послушай слово, повтори вслух и собери его из букв.</li>
          <li>Иногда появится викторина: слушай и беги к нужному кубику.</li>
          <li>Строй что хочешь из цветных блоков — правой кнопкой мыши.</li>
        </ol>
        <Controls />
        <button className="btn btn-primary" onClick={() => { sfx.click(); resume() }}>
          Понятно! →
        </button>
      </div>
    </div>
  )
}

/** Словарик выученных слов. */
export function Journal() {
  const learned = useGame((s) => s.learned)
  const stars = useGame((s) => s.stars)

  return (
    <div className="overlay">
      <div className="card card-wide">
        <h2 className="card-word">📖 Мой словарик</h2>
        <div className="journal-stats">
          Выучено: <b>{learned.length}</b> из {WORDS.length} &nbsp;·&nbsp; ⭐ {stars}
        </div>

        {ZONES.map((zone) => (
          <div className="journal-zone" key={zone.key} style={{ '--c': zone.color }}>
            <div className="journal-zone-title">
              {zone.title} <span className="journal-zone-en">({zone.titleEn})</span>
            </div>
            <div className="journal-grid">
              {zone.words.map((w) => {
                const got = learned.includes(w.en)
                const full = WORDS.find((x) => x.en === w.en)
                return (
                  <button
                    key={w.en}
                    className={`journal-item ${got ? '' : 'locked'}`}
                    onClick={() => got && speak(w.en, { rate: 0.75 })}
                  >
                    <span className="journal-emoji">{got ? w.emoji : '❔'}</span>
                    <span className="journal-en">{got ? w.en : '???'}</span>
                    <span className="journal-ru">{got ? `${w.ru} · [${full.tr}]` : 'найди кубик'}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}

        <button className="btn btn-primary" onClick={() => { sfx.click(); resume() }}>
          ▶ Вернуться в игру
        </button>
      </div>
    </div>
  )
}

/** Финальный экран. */
export function WinScreen() {
  const stars = useGame((s) => s.stars)
  return (
    <div className="overlay">
      <div className="card">
        <div className="card-emoji">🏆</div>
        <h2 className="card-word">You did it!</h2>
        <div className="card-ru">Ты выучил все 24 слова!</div>
        <div className="card-success">⭐ {stars} звёзд</div>
        <p className="card-task">Теперь можешь строить свой кубический мир сколько хочешь.</p>
        <button className="btn btn-primary" onClick={() => { sfx.star(); resume() }}>
          🧱 Строить дальше
        </button>
      </div>
    </div>
  )
}
