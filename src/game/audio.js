/** Озвучка слов (Web Speech API) и простые звуки на Web Audio — без внешних файлов. */

let voice = null
let voicesReady = false

function pickVoice() {
  if (!('speechSynthesis' in window)) return null
  const voices = window.speechSynthesis.getVoices()
  if (!voices.length) return null
  const en = voices.filter((v) => /^en(-|_)/i.test(v.lang))
  // предпочитаем женские/детские голоса — они звучат дружелюбнее
  const nice =
    en.find((v) => /zira|samantha|female|aria|jenny|google us/i.test(v.name)) ||
    en.find((v) => /en-US/i.test(v.lang)) ||
    en[0]
  voicesReady = true
  return nice || null
}

if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    voice = pickVoice()
  }
}

export function speak(text, { rate = 0.85, pitch = 1.15 } = {}) {
  if (!('speechSynthesis' in window)) return
  if (!voicesReady) voice = pickVoice()
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  if (voice) u.voice = voice
  u.lang = voice?.lang || 'en-US'
  u.rate = rate
  u.pitch = pitch
  u.volume = 1
  window.speechSynthesis.speak(u)
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}

// --- звуки ------------------------------------------------------------

let ctx = null
function audioCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

function tone(freq, start, dur, type = 'sine', gain = 0.18) {
  const ac = audioCtx()
  const osc = ac.createOscillator()
  const g = ac.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, ac.currentTime + start)
  g.gain.setValueAtTime(0, ac.currentTime + start)
  g.gain.linearRampToValueAtTime(gain, ac.currentTime + start + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + dur)
  osc.connect(g).connect(ac.destination)
  osc.start(ac.currentTime + start)
  osc.stop(ac.currentTime + start + dur + 0.05)
}

export const sfx = {
  collect() {
    tone(880, 0, 0.18, 'triangle')
    tone(1320, 0.08, 0.22, 'triangle')
  },
  success() {
    ;[523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.3, 'triangle', 0.16))
  },
  star() {
    ;[784, 988, 1319].forEach((f, i) => tone(f, i * 0.07, 0.35, 'sine', 0.14))
  },
  wrong() {
    tone(220, 0, 0.16, 'sawtooth', 0.08)
    tone(180, 0.1, 0.2, 'sawtooth', 0.07)
  },
  click() {
    tone(660, 0, 0.07, 'square', 0.06)
  },
  place() {
    tone(320, 0, 0.09, 'square', 0.05)
  },
  break() {
    tone(200, 0, 0.11, 'sawtooth', 0.05)
  },
}
