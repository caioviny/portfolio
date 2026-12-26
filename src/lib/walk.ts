/** Metros de um ciclo (dois passos); entre duas fases cabem exatamente dois ciclos, a saída e a parada. */
export const STRIDE = 1.327
export const RAMP = 0.72
export const LEG = 2 * RAMP + 2 * STRIDE
/** Passo normal e passo de quem ainda tem mais de uma fase pela frente, em metros por segundo. */
const CRUISE = 1.5, HURRY = 2.05
/** Aceleração que faz a saída e a parada caberem na rampa. */
const PUSH = (CRUISE * CRUISE) / (2 * RAMP)
/** Quanto a velocidade pode mudar por segundo ao virar no meio do caminho. */
const TURN = 4

/**
 * Quem anda de uma fase à outra. A rolagem só escolhe a fase (`goal`); o ritmo é dele: sai devagar, mantém o passo
 * e para, sem depender de quanto o dedo andou.
 */
export class Walker {
  position = 0
  goal = 0
  private speed = 0
  private from = 0

  place(stage: number) { this.position = this.goal = this.from = stage; this.speed = 0 }

  get walking() { return this.position !== this.goal || this.speed !== 0 }

  /** `ready` diz se já dá para sair de uma fase rumo à vizinha. */
  advance(dt: number, ready: (from: number, to: number) => boolean) {
    const wanted = Math.sign(this.goal - this.position)
    if (Number.isInteger(this.position)) {
      if (!wanted || !ready(this.position, this.position + wanted)) { this.speed = 0; this.from = this.position; return }
      if (Math.sign(this.speed) === -wanted) this.speed = 0
    }
    const way = Math.sign(this.speed) || wanted
    const next = way > 0 ? Math.floor(this.position) + 1 : Math.ceil(this.position) - 1
    const left = Math.abs(next - this.position) * LEG, done = LEG - left
    let pace = Math.abs(this.speed)
    if (way === wanted) {
      const top = Math.abs(this.goal - this.position) > 1.02 ? HURRY : CRUISE
      const target = Math.min(top,
        Math.sqrt(2 * PUSH * done) + (next - way === this.from ? 0.12 : 0.5),
        Math.sqrt(2 * PUSH * left) + (next === this.goal ? 0.05 : 0.5))
      pace += Math.min(TURN * dt, Math.max(-TURN * dt, target - pace))
    } else pace = Math.max(0, pace - TURN * dt) // mudou de ideia: freia e vira
    this.speed = way * pace
    if (left - pace * dt < 0.003) {
      this.position = next
      if (next === this.goal || way !== wanted) { this.speed = 0; this.from = next }
    } else this.position += (way * pace * dt) / LEG
  }
}
