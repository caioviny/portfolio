/**
 * Mexer na capa: descobre o que está debaixo do dedo ou do cursor e guarda como cada coisa reage. A camisa amassa, os
 * olhos piscam, o cabelo bagunça, a caneca e o vaso balançam, o papel ondula e as teclas afundam. Quem desenha é lib/desk.ts.
 */
import zones from '../assets/capa/zonas.json'
import { Mug, Paper, Shirt } from './fabric'
import type { Hair } from './hair'
import { Tug, type Felt } from './tug'

export type Zone = 'nada' | 'camisa' | 'cabelo' | 'mao-esquerda' | 'mao-direita' | 'olho-direito' | 'olho-esquerdo' | 'caneca' | 'mapa' | 'mouse' | 'teclado' | 'tela' | 'folhas' | 'vaso'
const NAMES: Zone[] = ['nada', 'camisa', 'cabelo', 'mao-esquerda', 'mao-direita', 'olho-direito', 'olho-esquerdo', 'caneca', 'mapa', 'mouse', 'teclado', 'tela', 'folhas', 'vaso']
/** O que se segura e arrasta; o resto responde só ao toque. */
export const SOFT: Zone[] = ['camisa', 'cabelo', 'caneca', 'mapa', 'folhas', 'vaso']
const CELL = 8
const KEYS = zones.teclas as number[][]

/** Piscada com um olho só: [até quando, em s, quadro da pálpebra]. */
const WINK = [[0.03, 1], [0.06, 2], [0.1, 3], [0.27, 4], [0.32, 3], [0.37, 2], [0.42, 1]]
const spring = { stiff: 190, damp: 5.2 }

/** Passa da tela inclinada (4 cantos, na arte) para um retângulo de 0 a 1. Matriz 3×3 em colunas. */
function flatten([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]: number[][]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3
  const det = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det
  const [a, b, c, d, e, f] = [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0]
  // inversa
  const m = [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d]
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]].map(v => v / m[8])
}
export const SCREEN_MAP = flatten(zones.tela)

export class Play {
  readonly shirt: Shirt
  /** Ponta da camisa esticada. */
  readonly tug = new Tug()
  /** Beirada da camisa como está na tela, quando um gesto tirou o braço do lugar (quem lê é lib/desk.ts); `quick` aceita a leitura de há pouco. */
  feel: ((x: number, y: number, quick: boolean) => Felt | null) | null = null
  /** Chega depois das outras peças. */
  hair: Hair | null = null
  readonly paper = new Paper()
  readonly mug = new Mug(1746, 0.95, 230, 2.6)
  readonly pot = new Mug(148, 0.6, 170, 3.4)
  /** Folhas da planta: quanto pendem para o lado. */
  leaf = { bend: 0, speed: 0, pull: null as number | null, from: 0 }
  wink = [-1, -1]
  key = { at: -1, press: 0, down: false, since: 0 }
  /** Botões do mouse: 1 é o de cima, 2 o de baixo. */
  click = { side: 1, press: 0, down: false, since: 0 }
  /** Cursor dentro da tela dele, na arte. */
  cursor: { x: number; y: number } | null = null
  /** Quando mexeram no cabelo pela última vez. */
  ruffled = -1
  private ids: Uint8Array
  private wide: number
  private held: Zone = 'nada'
  private time = 0

  constructor(map: HTMLImageElement) {
    const canvas = document.createElement('canvas')
    const w = canvas.width = map.naturalWidth, h = canvas.height = map.naturalHeight
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(map, 0, 0)
    const { data } = ctx.getImageData(0, 0, w, h)
    this.wide = w
    this.ids = new Uint8Array(w * h)
    for (let i = 0; i < w * h; i++) this.ids[i] = Math.round(data[i * 4] / 16)
    const loose = (x: number, y: number) => {
      const c = Math.min(w - 1.01, Math.max(0, x / CELL - 0.5)), r = Math.min(h - 1.01, Math.max(0, y / CELL - 0.5)), i = Math.floor(c), j = Math.floor(r)
      const g = (a: number, b: number) => data[(b * w + a) * 4 + 1] / 255
      const top = g(i, j) + (g(i + 1, j) - g(i, j)) * (c - i), low = g(i, j + 1) + (g(i + 1, j + 1) - g(i, j + 1)) * (c - i)
      return top + (low - top) * (r - j)
    }
    this.shirt = new Shirt(loose)
    
  }

  /** `size`: folga em volta do dedo; encostar bem na beirada da camisa também pega. */
  zone(x: number, y: number, size = 0, quick = false): Zone {
    const zone = this.under(x, y), felt = zone === 'nada' || zone === 'camisa' ? this.feel?.(x, y, quick) : null
    if (felt) return felt.cloth || felt.distance < size ? 'camisa' : 'nada'
    return zone === 'nada' && size && Tug.rim(x, y) < size ? 'camisa' : zone
  }
  private under(x: number, y: number): Zone {
    const c = Math.floor(x / CELL), r = Math.floor(y / CELL)
    if (c < 0 || r < 0 || c >= this.wide || r * this.wide + c >= this.ids.length) return 'nada'
    return NAMES[this.ids[r * this.wide + c]] ?? 'nada'
  }
  /** Tecla debaixo do ponto: as fileiras se sobrepõem, e a da frente ganha. */
  static keyAt(x: number, y: number) {
    let found = -1
    KEYS.forEach(([x0, y0, x1, y1], i) => { if (x > x0 && x < x1 && y > y0 && y < y1 && (found < 0 || y0 > KEYS[found][1])) found = i })
    return found
  }
  /** Parte à vista da tecla: embaixo, ela some atrás da fileira da frente. */
  static keyBox(i: number) {
    const [x0, y0, x1, y1] = KEYS[i]
    const front = Math.min(...KEYS.filter(([, y]) => y > y0 + 6).map(([, y]) => y), y1)
    return [x0, y0, x1, front]
  }

  press(zone: Zone, x: number, y: number, tip = 0) {
    this.held = zone
    if (zone === 'camisa') { if (!this.tug.grab(x, y, tip, this.feel?.(x, y, false))) this.shirt.grab(x, y) }
    else if (zone === 'cabelo') { this.hair?.grab(x, y, tip); this.ruffled = this.time }
    else if (zone === 'mapa') this.paper.grab(x, y)
    else if (zone === 'caneca') this.mug.grab(x)
    else if (zone === 'vaso') { this.pot.grab(x); this.leaf.speed += x < 148 ? 1.2 : -1.2 }
    else if (zone === 'folhas') { this.leaf.pull = 0; this.leaf.from = x; this.leaf.speed += x < 148 ? 2.6 : -2.6 }
    else if (zone === 'olho-direito') this.wink[0] = this.time
    else if (zone === 'olho-esquerdo') this.wink[1] = this.time
    else if (zone === 'teclado') { const at = Play.keyAt(x, y); if (at >= 0) this.key = { at, press: this.key.at === at ? this.key.press : 0, down: true, since: this.time } }
    else if (zone === 'mouse') this.click = { side: (x - 859) * 57 > (y - 1159) * 41 ? 1 : 2, press: 0, down: true, since: this.time }
  }
  drag(x: number, y: number, dt: number) {
    if (this.held === 'camisa') { if (this.tug.held) this.tug.move(x, y); else this.shirt.move(x, y, dt) }
    else if (this.held === 'cabelo') { this.hair?.move(x, y); this.ruffled = this.time }
    else if (this.held === 'mapa') this.paper.move(x, y, dt)
    else if (this.held === 'caneca') this.mug.move(x)
    else if (this.held === 'vaso') this.pot.move(x)
    else if (this.held === 'folhas') this.leaf.pull = Math.max(-1, Math.min(1, (x - this.leaf.from) / 90))
  }
  release() {
    if (this.held === 'cabelo') this.ruffled = this.time
    const freed = this.tug.release()
    if (freed) this.shirt.flick(freed.x, freed.y, freed.dx, freed.dy)
    this.shirt.release(); this.hair?.release(); this.paper.release(); this.mug.release(); this.pot.release()
    this.leaf.pull = null
    this.key.down = this.click.down = false
    this.held = 'nada'
  }
  get holding() { return this.held }

  /** Pálpebra de cada olho durante a piscada de um lado só; 0 é aberta. */
  lids() { return this.wink.map(since => (since < 0 ? 0 : WINK.find(([end]) => this.time - since < end)?.[1] ?? 0)) }
  /** Piscou há pouco: ele dá um meio sorriso junto. */
  get winked() { return this.time - Math.max(...this.wink) < 1.5 && Math.max(...this.wink) >= 0 }

  update(time: number, dt: number) {
    this.time = time
    // se ele não puder se pentear, os cachos assentam sozinhos
    if (this.ruffled >= 0 && this.held !== 'cabelo' && time - this.ruffled > 14 && this.hair?.messy) this.hair.comb(dt, 1.5)
    this.tug.update(dt)
    this.mug.update(dt)
    this.pot.update(dt)
    const { leaf } = this
    for (let left = Math.min(dt, 0.05); left > 1e-4; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120), held = leaf.pull !== null && Math.abs(leaf.pull) > 0.04
      leaf.speed += (((held ? leaf.pull! : 0) - this.pot.tilt * 2.2 - leaf.bend) * spring.stiff * (held ? 1.4 : 1) - leaf.speed * (held ? 22 : spring.damp)) * h
      leaf.bend += leaf.speed * h
    }
    if (Math.abs(leaf.bend) + Math.abs(leaf.speed) * 0.05 < 0.002 && leaf.pull === null) leaf.bend = leaf.speed = 0
    // um toque bem rápido também afunda até o fim
    for (const button of [this.key, this.click]) {
      const down = button.down || time - button.since < 0.1
      button.press += ((down ? 1 : 0) - button.press) * Math.min(1, dt * (down ? 60 : 20))
      if (button.press < 0.01) button.press = 0
    }
  }
}
