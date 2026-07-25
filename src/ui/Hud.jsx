import { useGame } from '../store.js'
import { PALETTE } from '../game/blocks.js'
import { QUALITY_PRESETS } from '../game/quality.js'
import { WORDS, ZONES, wordByEn } from '../game/vocab.js'
import { sfx, speak } from '../game/audio.js'

export default function Hud() {
  const stars = useGame((s) => s.stars)
  const learned = useGame((s) => s.learned)
  const hint = useGame((s) => s.hint)
  const toast = useGame((s) => s.toast)
  const quiz = useGame((s) => s.quiz)
  const fps = useGame((s) => s.fps)
  const quality = useGame((s) => s.quality)
  const glow = useGame((s) => s.glow)
  const renderScale = useGame((s) => s.renderScale)
  const showDiag = useGame((s) => s.showDiag)
  const diag = useGame((s) => s.diag)
  const selectedBlock = useGame((s) => s.selectedBlock)
  const selectBlock = useGame((s) => s.selectBlock)
  const setOverlay = useGame((s) => s.setOverlay)
  const repeatQuiz = useGame((s) => s.repeatQuiz)

  const hintWord = hint ? wordByEn[hint] : null

  return (
    <div className="hud">
      {/* прогресс по темам */}
      <div className="panel panel-tl">
        <div className="brand">
          <span className="brand-cube">🟩</span> English Craft
        </div>
        <div className="progress-main">
          Слова: <b>{learned.length}</b> / {WORDS.length}
        </div>
        <div className="zones">
          {ZONES.map((z) => {
            const got = z.words.filter((w) => learned.includes(w.en)).length
            return (
              <div className="zone-chip" key={z.key} style={{ '--c': z.color }}>
                <span className="zone-dot" />
                <span className="zone-name">{z.titleEn}</span>
                <span className="zone-count">
                  {got}/{z.words.length}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* звёзды и кнопки */}
      <div className="panel panel-tr">
        <div className="stars">⭐ {stars}</div>
        <div className="perf">{fps} FPS · {QUALITY_PRESETS[quality].label}</div>
        <div className="panel-buttons">
          <button
            className="btn btn-mini"
            onClick={() => {
              sfx.click()
              setOverlay('journal')
            }}
          >
            📖 Словарик <kbd>J</kbd>
          </button>
          <button
            className="btn btn-mini"
            onClick={() => {
              sfx.click()
              setOverlay('help')
            }}
          >
            ❓ Как играть
          </button>
        </div>
      </div>

      {/* викторина */}
      {quiz && (
        <div className="quiz-banner">
          <span className="quiz-ear">👂</span>
          <div>
            <div className="quiz-title">Слушай и беги к правильному кубику!</div>
            <div className="quiz-sub">Нажми <kbd>R</kbd>, чтобы послушать ещё раз</div>
          </div>
          <button className="btn btn-sound" onClick={() => repeatQuiz()}>
            🔊 Ещё раз
          </button>
        </div>
      )}

      {/* прицел */}
      <div className="crosshair">
        <span />
        <span />
      </div>

      {/* подсказка про куб рядом */}
      {hintWord && (
        <div className="reach-hint">
          <span className="reach-emoji">{hintWord.emoji}</span>
          Нажми <kbd>E</kbd> — выучить слово <b>{hintWord.en}</b>
        </div>
      )}

      {/* панель цветных блоков (заодно учим цвета) */}
      <div className="hotbar">
        {PALETTE.map((p, i) => (
          <button
            key={p.id}
            className={`slot-block ${selectedBlock === p.id ? 'active' : ''}`}
            style={{ '--c': p.color }}
            onClick={() => {
              sfx.click()
              selectBlock(p.id)
              speak(p.label, { rate: 0.8 })
            }}
            title={p.ru}
          >
            <span className="slot-color" />
            <span className="slot-label">{p.label}</span>
            <span className="slot-key">{i + 1}</span>
          </button>
        ))}
      </div>

      {showDiag && diag && (
        <div className="diag">
          <div className="diag-title">Диагностика (F3)</div>
          <div>
            {fps} FPS · {diag.frameMs} мс на кадр
          </div>
          <div>
            Рендер: {diag.width}×{diag.height} (×{renderScale})
          </div>
          <div>
            Вызовов отрисовки: {diag.calls} · треугольников: {diag.tris.toLocaleString('ru')}
          </div>
          <div>
            Качество: {QUALITY_PRESETS[quality].label} · свечение: {glow ? 'вкл' : 'выкл'}
          </div>
          <div className="diag-gpu">{diag.gpu}</div>
        </div>
      )}

      {toast && (
        <div className="toast" key={toast.id}>
          <span className="toast-emoji">{toast.emoji}</span>
          {toast.text}
        </div>
      )}
    </div>
  )
}
