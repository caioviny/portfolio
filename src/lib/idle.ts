/** Roteiro do personagem parado: descansa, pisca, olha em volta, dá um tchau e, depois de um tempo, toma um café. */
export type Sheet = 'still' | 'live' | 'coffee' | 'gesture'
interface Step { at: number; sheet: Sheet; frame: number }
export interface Script { steps: Step[]; calm: number; intro: number; length: number }

// folha "live": 0 piscada, 1-16 levanta a mão, 17-28 balança
const BLINK = 0, RAISE = 1, RAISED = 16, SWING = 17, SWUNG = 28
// 29 olha para a legenda, 30 para o cenário, 31 olhos a meio caminho, 32 pensa um instante
const LEGEND = 29, SCENE = 30, HALF = 31, AWAY = 32
// folha "coffee": 0-5 mão às costas, 6-11 mostra a caneca, 12-20 bebe
const BEHIND = 5, SHOWN = 11, MOUTH = 20

const range = (from: number, to: number) => {
  const step = from <= to ? 1 : -1
  return Array.from({ length: Math.abs(to - from) + 1 }, (_, k) => from + k * step)
}

export function idleScript(coffee: boolean, wave: boolean): Script {
  const steps: Step[] = []
  let at = 0
  const add = (sheet: Sheet, frame: number, time: number) => { steps.push({ at, sheet, frame }); at += time }
  const play = (sheet: Sheet, frames: number[], fps: number) => frames.forEach(f => add(sheet, f, 1 / fps))
  const blink = () => { add('live', HALF, 0.045); add('live', BLINK, 0.075); add('live', HALF, 0.06) }
  const look = (frame: number, time: number) => add('live', frame, time)
  const rest = () => {
    add('still', 0, 1.7); blink()
    look(LEGEND, 1.1); add('still', 0, 1.6); blink()
    add('still', 0, 0.16); blink()
    look(SCENE, 0.9); add('still', 0, 1.8)
    look(AWAY, 0.8); blink()
    add('still', 0, 1.2)
  }
  const hello = () => {
    play('live', range(RAISE, RAISED), 24)
    play('live', [...range(SWING, SWUNG), ...range(SWUNG - 1, SWING), ...range(SWING + 1, SWUNG), ...range(SWUNG - 1, SWING)], 20)
    play('live', range(RAISED, RAISE), 26)
  }
  const drink = () => {
    const sip = () => { play('coffee', range(SHOWN + 1, MOUTH - 1), 16); add('coffee', MOUTH, 1.1); play('coffee', range(MOUTH - 1, SHOWN + 1), 16) }
    play('coffee', range(0, BEHIND), 16)
    add('coffee', BEHIND, 0.25)
    play('coffee', range(BEHIND + 1, SHOWN), 16)
    add('coffee', SHOWN, 1.6); sip()
    add('coffee', SHOWN, 3.2); sip()
    add('coffee', SHOWN, 1.6)
    play('coffee', range(SHOWN, BEHIND + 1), 16)
    add('coffee', BEHIND, 0.2)
    play('coffee', range(BEHIND, 0), 16)
  }

  add('still', 0, 0.3)
  if (wave) hello()
  const calm = at
  rest()
  const intro = at
  if (coffee) { drink(); rest(); rest() }
  if (wave) hello()
  rest()
  return { steps, calm, intro, length: at }
}

/** Quadro do instante `t`, em segundos. */
export function idleAt({ steps, intro, length }: Script, t: number): Step {
  const time = t < length ? t : intro + ((t - intro) % (length - intro))
  let a = 0, b = steps.length - 1
  while (a < b) { const m = (a + b + 1) >> 1; if (steps[m].at <= time) a = m; else b = m - 1 }
  return steps[a]
}

/**
 * Gestos que respondem à pessoa. Folha "gesture": 0-9 estica o braço até a legenda, 10-31 arrasta a tela para cima.
 * `contact` é o instante em que a mão encosta (ou começa a puxar).
 */
export interface Gesture { steps: Step[]; contact: number; length: number }

const gesture = (parts: [Sheet, number[], number][], contactAfter: number): Gesture => {
  const steps: Step[] = []
  let at = 0, contact = 0
  parts.forEach(([sheet, frames, fps], k) => {
    if (k === contactAfter) contact = at
    frames.forEach(frame => { steps.push({ at, sheet, frame }); at += 1 / fps })
  })
  return { steps, contact, length: at }
}
/** Legenda ao lado: braço estendido. */
export const TOUCH_SIDE = gesture([['gesture', range(0, 8), 24], ['gesture', [9], 5], ['gesture', range(8, 0), 24]], 1)
/** Legenda em cima, no celular: mão para o alto. */
export const TOUCH_UP = gesture([['live', range(RAISE, RAISED - 1), 34], ['live', [RAISED], 5], ['live', range(RAISED - 1, RAISE), 34]], 1)
/** Arrasta a tela para cima, como no celular: o dedo encosta na altura da cintura, sobe (a página vai junto) e relaxa. */
const SCROLL: [Sheet, number[], number][] = [['gesture', range(10, 15), 26], ['gesture', range(16, 24), 26], ['gesture', [24], 5], ['gesture', range(25, 31), 20]]
/** O mesmo gesto a partir de qualquer momento: se a mão está no café ou no tchau, ela volta ligeiro antes. */
export function scrollFrom({ sheet, frame }: Step): Gesture {
  const back = sheet === 'coffee' ? range(frame, 0) : sheet === 'live' && frame >= RAISE && frame <= SWUNG ? range(Math.min(frame, SWING), RAISE) : []
  return gesture([[sheet, back.filter((_, i) => i % 2 === 0), 40], ...SCROLL], 2)
}

export function gestureAt({ steps }: Gesture, t: number): Step {
  let s = steps[0]
  for (const step of steps) if (step.at <= t) s = step
  return s
}
