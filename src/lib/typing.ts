/**
 * Digitação de verdade: ele escreve palavras, letra por letra. Cada letra tem a sua mão e o seu dedo, e a mão
 * inteira anda pelo teclado até o dedo cair em cima da tecla certa. Aqui se decide o quê, quando e onde;
 * as imagens são toques prontos (um dedo, cinco quadros), deslocados até a tecla.
 */
import map from '../assets/capa/teclas.json'

/** Sobe, mira, desce, aperta e volta, em ms. */
const PHASES = [42, 36, 22, 58, 44]
const TRAVEL = PHASES[0] + PHASES[1] + PHASES[2]
/** Depois dos 9 toques vêm dois quadros soltos: a mão apoiada e a mão no ar. */
const SPACE = 8, REST = 45, AIR = 46

const WORDS = `select nome from redes where status ativo join bairros order by data import react from mapa camada pontos
linhas vazao pressao python pandas for item in lista return total async await fetch dados rota consumo leitura equipe campo
embasa sistema projeto deploy commit push docker compose nginx cloudflare qgis postgis geometria buffer intersecta
relatorio painel usuario acesso formulario fluxo planilha estoque produto quantidade entrada saida update insert`.split(/\s+/)
/** Quando só a esquerda digita (a direita está no mouse), sobram as letras do lado dela. */
const SOLO = 'asdfgqwertzxcvbasdew'

/** Mão (0 esquerda dele, 1 direita) e toques possíveis de cada letra; o primeiro estica o dedo, o segundo leva a mão. O indicador sempre leva a mão. */
const FINGERS: Record<string, [0 | 1, number[]]> = {
  q: [0, [7]], a: [0, [7]], z: [0, [7]], w: [0, [6, 5]], s: [0, [5]], x: [0, [5]], e: [0, [4, 3]], d: [0, [3]], c: [0, [3]],
  r: [0, [0]], f: [0, [0]], v: [0, [0]], t: [0, [0]], g: [0, [0]], b: [0, [0]],
  y: [1, [0]], u: [1, [0]], h: [1, [0]], j: [1, [0]], n: [1, [0]], m: [1, [0]], i: [1, [4, 3]], k: [1, [3]],
  o: [1, [6, 5]], l: [1, [5]], p: [1, [7]],
}
const KEYS = map.teclas as Record<string, number[]>
const TIPS = [map.dedos.L, map.dedos.R] as number[][][]

/** Quadro da folha e quanto a mão está fora do lugar, em pixels da arte. */
export interface Pose { frame: number; x: number; y: number }

const between = (a: number, b: number) => a + Math.random() * (b - a)
const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v))
const smooth = (t: number) => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v) }

class Hand {
  private x = 0
  private y = 0
  private from = [0, 0]
  private to = [0, 0]
  private since = -1
  private pace = 1
  private stroke = -1
  /** Duração da volta ao lugar, em segundos; zero quando não está voltando. */
  private homing = 0

  get still() { return this.stroke < 0 && !this.homing && this.x === 0 && this.y === 0 }
  /** Pode começar outro toque: parada, ou já soltando a tecla anterior. */
  ready(time: number) { return this.stroke < 0 || (time - this.since) * 1000 > (TRAVEL + PHASES[3]) * this.pace }

  private go(x: number, y: number, time: number) {
    this.from = [this.x, this.y]
    this.to = [x, y]
    this.since = time
  }
  strike(stroke: number, x: number, y: number, time: number) {
    this.go(x, y, time)
    this.stroke = stroke
    this.homing = 0
    this.pace = between(0.88, 1.12) + Math.hypot(x - this.x, y - this.y) / 130
  }
  home(time: number, seconds: number) {
    if (this.stroke >= 0 || this.homing || this.still) return
    this.go(0, 0, time)
    this.homing = seconds
  }
  pose(time: number): Pose {
    const elapsed = time - this.since
    if (this.stroke >= 0) {
      let left = (elapsed * 1000) / this.pace
      const travel = Math.min(1, left / TRAVEL)
      this.move(smooth(travel), Math.sin(Math.PI * travel) * Math.min(3.4, Math.hypot(this.to[0] - this.from[0], this.to[1] - this.from[1]) * 0.1))
      const phase = PHASES.findIndex(ms => (left -= ms) < 0)
      if (phase >= 0) return { frame: this.stroke * PHASES.length + phase, x: this.x, y: this.y - this.hop }
      this.stroke = -1
    }
    if (this.homing) {
      const t = elapsed / this.homing
      this.move(smooth(t), 0)
      if (t >= 1) { this.homing = 0; this.x = this.y = 0 }
      else if (Math.hypot(this.from[0], this.from[1]) > 5 && t > 0.12 && t < 0.88) return { frame: AIR, x: this.x, y: this.y }
    }
    return { frame: REST, x: this.x, y: this.y }
  }
  private hop = 0
  private move(t: number, hop: number) {
    this.x = this.from[0] + (this.to[0] - this.from[0]) * t
    this.y = this.from[1] + (this.to[1] - this.from[1]) * t
    this.hop = hop
  }
}

export class Typist {
  private hands = [new Hand(), new Hand()]
  /** Quem digita: as duas, só a esquerda, ou ninguém. */
  private mode: 'both' | 'solo' | 'none' = 'both'
  private text = ''
  private due = 0
  private side = 1
  private words = 5
  private quick = false

  /** Para de começar toques; as mãos terminam o que estão fazendo e voltam ao lugar. */
  rest(quick = false) { this.mode = 'none'; this.quick = quick }
  /** Só a esquerda continua, mais devagar; a direita volta ao lugar. */
  solo() { if (this.mode !== 'solo') { this.mode = 'solo'; this.text = '' } }
  /** As duas digitando, a partir de `delay` segundos. */
  resume(time: number, delay = 0.35) {
    if (this.mode === 'both') return
    this.mode = 'both'
    this.text = ''
    this.due = time + delay
  }
  get idle() { return this.hands.every(hand => hand.still) }
  get rightFree() { return this.hands[1].still }

  private write() {
    if (this.mode === 'solo') {
      const size = Math.round(between(2, 6))
      this.text = Array.from({ length: size }, () => SOLO[Math.floor(Math.random() * SOLO.length)]).join('') + ' '
    } else this.text = WORDS[Math.floor(Math.random() * WORDS.length)] + ' '
  }

  private strike(time: number) {
    if (!this.text) this.write()
    const letter = this.text[0]
    const solo = this.mode === 'solo'
    if (letter === ' ') {
      const side = solo ? 0 : 1 - this.side
      const hand = this.hands[side]
      if (!hand.ready(time)) return
      hand.strike(SPACE, between(-7, 7), between(-1.5, 1.5), time)
      this.side = side
      this.text = ''
      this.due = time + between(0.12, 0.24) * (solo ? 1.5 : 1)
      if (--this.words <= 0) { this.words = Math.round(between(3, 8)); this.due += between(0.5, 1.5) }
      return
    }
    const [side, strokes] = FINGERS[letter]
    const hand = this.hands[side]
    if (!hand.ready(time)) return
    const stroke = strokes[strokes.length > 1 && Math.random() < 0.6 ? 1 : 0]
    const key = KEYS[letter.toUpperCase()], tip = TIPS[side][stroke]
    hand.strike(stroke, clamp(key[0] - tip[0], 44), clamp(key[1] - tip[1], 14), time)
    this.side = side
    this.text = this.text.slice(1)
    this.due = time + between(0.095, 0.185) * (solo ? 1.7 : 1)
  }

  /** Pose de cada mão neste instante: [esquerda dele, direita dele]. */
  at(time: number): [Pose, Pose] {
    if (this.mode !== 'none' && time >= this.due) this.strike(time)
    const pause = this.due - time > 0.35
    this.hands.forEach((hand, side) => {
      if (this.mode === 'none' || (this.mode === 'solo' && side === 1)) hand.home(time, this.quick ? 0.12 : 0.26)
      else if (pause) hand.home(time, 0.4)
    })
    return this.hands.map(hand => hand.pose(time)) as [Pose, Pose]
  }
}
