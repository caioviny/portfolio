/**
 * Digitação sorteada: cada mão tem dez toques prontos (um dedo, uma tecla), com quatro quadros cada
 * (sobe, mira, aperta, volta). Aqui se decide qual mão, qual tecla e quando, em palavras, espaços e pausas.
 */
const PHASES = [44, 34, 62, 50]
/** Peso de cada tecla no sorteio: as da fileira do meio saem mais; a terceira e a quarta ficam longe demais do dedo. O último toque é o polegar no espaço. */
const WEIGHTS = [6, 5, 0, 0, 5, 5, 5, 4, 4]
const SPACE = 9

interface Hand { stroke: number; since: number; pace: number; last: number }

const between = (a: number, b: number) => a + Math.random() * (b - a)

export class Typist {
  private hands: Hand[] = [0, 1].map(() => ({ stroke: -1, since: 0, pace: 1, last: -1 }))
  private due = 0
  private side = 0
  private letters = 4
  private words = 3
  private resting = false

  /** Para de começar toques novos; os que estão no meio terminam. */
  rest() { this.resting = true }
  get idle() { return this.hands.every(hand => hand.stroke < 0) }
  /** Volta a digitar depois de `delay` segundos. */
  resume(time: number, delay = 0.35) {
    if (!this.resting) return
    this.resting = false
    this.due = time + delay
  }

  private pick(hand: Hand) {
    const total = WEIGHTS.reduce((sum, w, i) => sum + (i === hand.last ? 0 : w), 0)
    let left = Math.random() * total
    return WEIGHTS.findIndex((w, i) => i !== hand.last && (left -= w) < 0)
  }

  private strike(time: number) {
    // As mãos se alternam na maior parte das vezes, como em um texto de verdade.
    if (Math.random() < 0.68) this.side = 1 - this.side
    const hand = this.hands[this.side].stroke < 0 ? this.hands[this.side] : this.hands[1 - this.side]
    if (hand.stroke >= 0) return
    const space = this.letters <= 0
    hand.stroke = space ? SPACE : Math.max(0, this.pick(hand))
    hand.last = hand.stroke
    hand.since = time
    hand.pace = between(0.86, 1.2)
    this.due = time + between(0.095, 0.2)
    if (!space) { this.letters--; return }
    this.letters = Math.round(between(2, 8))
    this.due += between(0.04, 0.16)
    if (--this.words <= 0) { this.words = Math.round(between(3, 8)); this.due += between(0.6, 1.7) }
  }

  /** Quadro de cada mão neste instante (-1 é a mão em descanso): [esquerda dele, direita dele]. */
  at(time: number): [number, number] {
    if (!this.resting && time >= this.due) this.strike(time)
    return this.hands.map(hand => {
      if (hand.stroke < 0) return -1
      let left = ((time - hand.since) * 1000) / hand.pace
      const phase = PHASES.findIndex(ms => (left -= ms) < 0)
      if (phase >= 0) return hand.stroke * PHASES.length + phase
      hand.stroke = -1
      return -1
    }) as [number, number]
  }
}
