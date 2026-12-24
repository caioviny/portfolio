/** Roteiro do personagem parado: respira e pisca, dá um tchau e, depois de um tempo, toma um café. */
export type Sheet = 'live' | 'coffee'
interface Step { at: number; for: number; sheet: Sheet; frame: number; next: number }
export interface Script { steps: Step[]; intro: number; length: number }

// folha "live": 0-31 respiração, 32 piscada, 33-36 passagem para o aceno, 37-47 levanta a mão, 48-55 balança
const BREATHS = 32, BLINK = 32, READY = 33, RAISE = 37, SWING = 48
// folha "coffee": 0-5 mão às costas, 6-11 mostra a caneca, 12-20 bebe, 21-23 passagem da respiração, 24-25 caneca oscilando
const TO_COFFEE = 21, SWAY = 24
const BREATH = 4.4

const range = (from: number, to: number) => {
  const step = from <= to ? 1 : -1
  return Array.from({ length: Math.abs(to - from) + 1 }, (_, k) => from + k * step)
}

export function idleScript(coffee: boolean, wave: boolean): Script {
  const steps: Step[] = []
  let at = 0
  const add = (sheet: Sheet, frame: number, time: number, next = frame) => { steps.push({ at, for: time, sheet, frame, next }); at += time }
  const play = (sheet: Sheet, frames: number[], fps: number) => frames.forEach(f => add(sheet, f, 1 / fps))
  const breathe = (times: number) => {
    for (let n = 0; n < times; n++) {
      for (let k = 0; k < BREATHS; k++) add('live', k, BREATH / BREATHS, (k + 1) % BREATHS)
      add('live', BLINK, 0.12)
    }
  }
  const hello = () => {
    add('live', 0, 0.12)
    play('live', range(READY, READY + 3), 18)
    play('live', range(RAISE, RAISE + 10), 20)
    play('live', [...range(SWING, SWING + 7), ...range(SWING + 6, SWING), ...range(SWING + 1, SWING + 7), ...range(SWING + 6, SWING)], 13)
    play('live', range(RAISE + 10, RAISE), 22)
    play('live', range(READY + 3, READY), 18)
  }
  const sip = () => {
    play('coffee', range(12, 19), 15)
    add('coffee', 20, 1.1)
    play('coffee', range(19, 12), 15)
  }
  const hold = (times: number) => { for (let n = 0; n < times; n++) play('coffee', [11, SWAY, SWAY + 1, 12, SWAY + 1, SWAY], 3.4) }
  const drink = () => {
    play('coffee', range(TO_COFFEE, TO_COFFEE + 2), 16)
    play('coffee', range(0, 5), 14)
    add('coffee', 5, 0.3)
    play('coffee', range(6, 11), 14)
    hold(1); sip(); hold(2); sip(); hold(1)
    play('coffee', range(11, 6), 14)
    add('coffee', 5, 0.25)
    play('coffee', range(5, 0), 14)
    play('coffee', range(TO_COFFEE + 2, TO_COFFEE), 16)
  }

  if (wave) hello()
  breathe(1)
  const intro = at
  if (coffee) { drink(); breathe(3) } else breathe(1)
  if (wave) hello()
  breathe(1)
  return { steps, intro, length: at }
}

/** Quadro do instante `t`, em segundos; `blend` suaviza vizinhos a menos de um pixel de distância. */
export function idleAt({ steps, intro, length }: Script, t: number) {
  const time = t < length ? t : intro + ((t - intro) % (length - intro))
  let a = 0, b = steps.length - 1
  while (a < b) { const m = (a + b + 1) >> 1; if (steps[m].at <= time) a = m; else b = m - 1 }
  const s = steps[a]
  return { sheet: s.sheet, frame: s.frame, next: s.next, blend: s.next === s.frame ? 0 : Math.min(1, (time - s.at) / s.for) }
}
