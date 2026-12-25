/**
 * Mão no mouse: vai do teclado até ele, desliza entre quatro paradas de um caminho ondulado, clica (às vezes duas
 * vezes) e volta. São 32 quadros: 8 de ida, 16 posições do caminho e 4 paradas com o dedo levantado (meio e inteiro).
 */
const GO = 8, PATH = 8, CLICK = 24, HOME = 5
const STOPS = [0, 5, 10, 15]
/** Um clique, em ms: levanta, desce e aperta. */
const TAP: [number, number][] = [[0, 45], [1, 75], [0, 34], [-1, 105]]

const between = (a: number, b: number) => a + Math.random() * (b - a)
const smooth = (t: number) => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v) }

export class MouseHand {
  private phase: 'off' | 'go' | 'use' | 'back' = 'off'
  private since = 0
  private speed = 1
  private spot = HOME
  private glide: { from: number; to: number; start: number; span: number } | null = null
  private taps: { start: number; times: number } | null = null
  private wait = 0
  /** Parada em que já clicou, para não repetir o clique no mesmo lugar. */
  private clicked = HOME
  private leaving = false

  start(time: number) {
    Object.assign(this, { phase: 'go', since: time, speed: 1, spot: HOME, glide: null, taps: null, wait: time + 0.75, leaving: false })
  }
  /** Volta para o teclado; `speed` maior quando alguém clicou em um botão. */
  leave(time: number, speed = 1) {
    if (this.leaving && speed <= this.speed) return
    this.leaving = true
    this.speed = speed
    if (speed > 1.5) { this.glide = null; this.taps = null; this.wait = time }
    if (this.phase === 'go') { // ainda indo: dá meia-volta de onde está
      const done = Math.min(GO - 1, Math.floor(((time - this.since) * 1000) / 62))
      this.phase = 'back'
      this.since = time - ((GO - 1 - done) * 58) / 1000 / speed
    } else this.wait = Math.min(this.wait, time)
  }

  private slide(to: number, time: number) {
    const far = Math.abs(to - this.spot)
    this.glide = { from: this.spot, to, start: time, span: (0.16 + far * 0.045) * between(0.85, 1.25) / this.speed }
  }

  /** Quadro neste instante; -1 quando a mão já está de volta no teclado. */
  at(time: number): number {
    if (this.phase === 'go') {
      const n = Math.floor(((time - this.since) * 1000) / 62)
      if (n < GO) return n
      this.phase = 'use'
    }
    if (this.phase === 'back') {
      const n = GO - 1 - Math.floor(((time - this.since) * 1000 * this.speed) / 58)
      if (n >= 0) return Math.min(GO - 1, n)
      this.phase = 'off'
    }
    if (this.phase === 'off') return -1
    if (this.glide) {
      const { from, to, start, span } = this.glide
      const t = (time - start) / span
      this.spot = from + (to - from) * smooth(t)
      if (t >= 1) { this.spot = to; this.glide = null; this.wait = time + between(0.08, 0.3) }
      return PATH + Math.round(this.spot)
    }
    if (this.taps) {
      let left = (time - this.taps.start) * 1000
      const stop = STOPS.indexOf(this.spot)
      for (let i = 0; i < this.taps.times; i++) for (const [lift, ms] of TAP) {
        if ((left -= ms) < 0) return lift < 0 ? PATH + this.spot : CLICK + stop * 2 + lift
      }
      this.taps = null
      this.wait = time + between(0.25, 1.1)
      return PATH + this.spot
    }
    if (time >= this.wait) {
      if (this.leaving) {
        if (this.spot === HOME) { this.phase = 'back'; this.since = time; return PATH + HOME }
        this.slide(HOME, time)
      } else if (this.clicked !== this.spot && STOPS.includes(this.spot) && Math.random() < 0.8) {
        this.clicked = this.spot
        this.taps = { start: time, times: Math.random() < 0.25 ? 2 : 1 }
      } else {
        const next = STOPS.filter(s => s !== this.spot)
        this.clicked = -1
        this.slide(next[Math.floor(Math.random() * next.length)], time)
      }
    }
    return PATH + Math.round(this.spot)
  }
}
