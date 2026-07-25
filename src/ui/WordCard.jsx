import { useEffect, useMemo, useState } from 'react'
import { useGame } from '../store.js'
import { speak, sfx, stopSpeaking } from '../game/audio.js'
import { sentenceFor } from '../game/vocab.js'
import { controls } from '../game/instance.js'

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export default function WordCard() {
  const word = useGame((s) => s.activeWord)
  const finishCard = useGame((s) => s.finishCard)
  const [step, setStep] = useState(0)
  const [typed, setTyped] = useState([])
  const [shake, setShake] = useState(false)

  const letters = useMemo(() => {
    if (!word) return []
    const base = word.en.toUpperCase().split('')
    // добавляем пару лишних букв — так интереснее
    const extra = 'ABCDEFGHIJKLMNOPRSTUVWY'
    const pool = [...base]
    while (pool.length < Math.min(base.length + 2, 8)) {
      pool.push(extra[Math.floor(Math.random() * extra.length)])
    }
    return shuffle(pool).map((ch, i) => ({ ch, id: `${ch}-${i}` }))
  }, [word])

  useEffect(() => {
    setStep(0)
    setTyped([])
    if (word) setTimeout(() => speak(word.en, { rate: 0.75 }), 350)
  }, [word])

  if (!word) return null

  const target = word.en.toUpperCase()
  const used = new Set(typed.map((t) => t.id))

  const clickLetter = (item) => {
    if (used.has(item.id)) return
    const next = typed.length
    if (item.ch === target[next]) {
      const nextTyped = [...typed, item]
      setTyped(nextTyped)
      sfx.click()
      if (nextTyped.length === target.length) {
        sfx.success()
        setTimeout(() => {
          speak(sentenceFor(word), { rate: 0.8 })
          setStep(2)
        }, 350)
      }
    } else {
      sfx.wrong()
      setShake(true)
      setTimeout(() => setShake(false), 400)
    }
  }

  const done = () => {
    stopSpeaking()
    finishCard()
    controls.current?.lock()
  }

  return (
    <div className="overlay">
      <div className="card" style={{ '--accent': word.zoneColor }}>
        <div className="card-glow" />

        <div className="card-emoji">{word.emoji}</div>

        <h2 className="card-word">{word.en}</h2>
        <div className="card-tr">[{word.tr}]</div>
        <div className="card-ru">{word.ru}</div>

        <div className="card-audio">
          <button className="btn btn-sound" onClick={() => speak(word.en, { rate: 0.7 })}>
            🔊 Слово
          </button>
          <button className="btn btn-sound" onClick={() => speak(sentenceFor(word), { rate: 0.8 })}>
            💬 Фраза
          </button>
        </div>

        {step === 0 && (
          <>
            <p className="card-task">Послушай и повтори вслух 3 раза 🎤</p>
            <button className="btn btn-primary" onClick={() => { sfx.click(); setStep(1) }}>
              Дальше →
            </button>
          </>
        )}

        {step === 1 && (
          <>
            <p className="card-task">Собери слово из букв:</p>
            <div className={`slots ${shake ? 'shake' : ''}`}>
              {target.split('').map((ch, i) => (
                <div key={i} className={`slot ${typed[i] ? 'filled' : ''}`}>
                  {typed[i] ? typed[i].ch : ''}
                </div>
              ))}
            </div>
            <div className="letters">
              {letters.map((item) => (
                <button
                  key={item.id}
                  className={`letter ${used.has(item.id) ? 'used' : ''}`}
                  onClick={() => clickLetter(item)}
                  disabled={used.has(item.id)}
                >
                  {item.ch}
                </button>
              ))}
            </div>
            <div className="hint-small">Подсказка: смотри на слово наверху 👆</div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="card-success">Отлично! +2 ⭐</div>
            <p className="card-task">Слово <b>{word.en}</b> теперь твоё!</p>
            <button className="btn btn-primary" onClick={done}>
              Играть дальше →
            </button>
          </>
        )}
      </div>
    </div>
  )
}
