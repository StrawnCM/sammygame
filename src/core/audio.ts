// Retro bleeps synthesized with WebAudio — no audio files, so the single-file
// build stays small. The context is created on the first user gesture.

type SoundName =
  | 'shoot'
  | 'hit'
  | 'explode'
  | 'correct'
  | 'wrong'
  | 'coin'
  | 'heart'
  | 'hurt'
  | 'levelup'
  | 'boss'
  | 'win'
  | 'lose'
  | 'click'

class Audio {
  private ctx: AudioContext | null = null
  enabled = true

  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext()
      } catch {
        this.ctx = null
      }
    }
    void this.ctx?.resume()
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
    slide = 0,
  ) {
    if (!this.ctx || !this.enabled) return
    const t0 = this.ctx.currentTime + delay
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur)
    gain.gain.setValueAtTime(vol, t0)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    osc.connect(gain).connect(this.ctx.destination)
    osc.start(t0)
    osc.stop(t0 + dur + 0.02)
  }

  private noise(dur: number, vol: number, delay = 0) {
    if (!this.ctx || !this.enabled) return
    const t0 = this.ctx.currentTime + delay
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const src = this.ctx.createBufferSource()
    src.buffer = buffer
    const gain = this.ctx.createGain()
    gain.gain.setValueAtTime(vol, t0)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 1400
    src.connect(filter).connect(gain).connect(this.ctx.destination)
    src.start(t0)
  }

  play(name: SoundName) {
    switch (name) {
      case 'shoot': this.tone(880, 0.08, 'square', 0.06, 0, -500); break
      case 'hit': this.tone(220, 0.1, 'sawtooth', 0.08, 0, -80); break
      case 'explode': this.noise(0.28, 0.16); this.tone(90, 0.25, 'triangle', 0.1, 0, -40); break
      case 'correct':
        this.tone(523, 0.09, 'square', 0.07)
        this.tone(659, 0.09, 'square', 0.07, 0.09)
        this.tone(784, 0.16, 'square', 0.07, 0.18)
        break
      case 'wrong': this.tone(160, 0.25, 'sawtooth', 0.08, 0, -60); break
      case 'coin': this.tone(988, 0.05, 'square', 0.05); this.tone(1319, 0.12, 'square', 0.05, 0.05); break
      case 'heart': this.tone(659, 0.09, 'triangle', 0.09); this.tone(880, 0.14, 'triangle', 0.09, 0.09); break
      case 'hurt': this.noise(0.15, 0.12); this.tone(140, 0.18, 'square', 0.07, 0, -60); break
      case 'levelup':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.12, 'square', 0.07, i * 0.1))
        break
      case 'boss': this.tone(70, 0.5, 'sawtooth', 0.12, 0, 30); this.tone(65, 0.5, 'square', 0.08, 0.5, 20); break
      case 'win':
        [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.14, 'square', 0.08, i * 0.12))
        break
      case 'lose':
        [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.1, i * 0.18))
        break
      case 'click': this.tone(600, 0.04, 'square', 0.04); break
    }
  }
}

export const audio = new Audio()
