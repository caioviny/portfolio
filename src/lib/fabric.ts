/**
 * O que cede ao toque na capa: a camisa (tecido), o cabelo (mechas) e o mapa (papel). Cada um é uma malha de pontos em
 * cima da arte; o resultado, em pixels da arte, vai para uma textura pequena que o desenho usa para entortar e sombrear.
 */
export interface Patch { x: number; y: number; step: number; cols: number; rows: number; /** alcance do deslocamento, em pixels */ reach: number }
export const SHIRT: Patch = { x: 860, y: 556, step: 11, cols: 62, rows: 56, reach: 32 }
export const MAP: Patch = { x: 30, y: 1140, step: 12, cols: 60, rows: 16, reach: 32 }
/** Inclinação máxima guardada na textura. */
export const SLOPE = 1.6

type Loose = (x: number, y: number) => number
/** Passo da simulação, em segundos. */
const STEP = 1 / 60
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const byte = (v: number, reach: number) => Math.round(clamp(v / reach, -1, 1) * 127) + 128
/** Ruído suave e fixo, para o tecido e o cabelo não reagirem todos iguais. */
const noise = (x: number, y: number) => Math.sin(x * 1.7 + y * 0.9) * 0.5 + Math.sin(x * 0.63 - y * 1.31 + 2.1) * 0.3 + Math.sin(x * 2.9 + y * 2.3 + 0.7) * 0.2

abstract class Mesh {
  readonly at: Patch
  readonly n: number
  /** Deslocamento de cada ponto. */
  u: Float32Array
  v: Float32Array
  protected du: Float32Array
  protected dv: Float32Array
  protected free: Float32Array
  readonly bytes: Uint8Array
  /** Ainda em movimento: só então a conta é feita e a textura é reenviada. */
  awake = false
  protected hand: { x: number; y: number; vx: number; vy: number; since: number } | null = null
  protected still = 0
  /** Tempo que ainda falta simular. */
  private owed = 0

  constructor(at: Patch, loose: Loose) {
    this.at = at
    this.n = at.cols * at.rows
    const list = () => new Float32Array(this.n)
    this.u = list(); this.v = list(); this.du = list(); this.dv = list(); this.free = list()
    this.bytes = new Uint8Array(this.n * 4).fill(128)
    for (let k = 0; k < this.n; k++) {
      const c = k % at.cols, r = (k - c) / at.cols
      const edge = c === 0 || r === 0 || c === at.cols - 1 || r === at.rows - 1
      this.free[k] = edge ? 0 : loose(at.x + c * at.step, at.y + r * at.step)
    }
  }
  grab(x: number, y: number) { this.hand = { x, y, vx: 0, vy: 0, since: 0 }; this.awake = true; this.still = 0 }
  move(x: number, y: number, dt: number) {
    if (!this.hand) return
    const t = Math.max(dt, 1 / 240)
    this.hand.vx = clamp((x - this.hand.x) / t, -2600, 2600)
    this.hand.vy = clamp((y - this.hand.y) / t, -2600, 2600)
    this.hand.x = x; this.hand.y = y
  }
  release() { this.hand = null }
  get held() { return !!this.hand }

  update(dt: number) {
    if (!this.awake) return false
    // passo sempre igual: um resto de fração de milissegundo, comum no celular, faria o pano explodir
    this.owed += Math.min(dt, 0.05)
    const steps = Math.round(this.owed / STEP)
    this.owed -= steps * STEP
    for (let i = 0; i < steps; i++) this.step(STEP)
    if (this.hand) this.hand.since += dt
    const energy = this.encode()
    if (!(energy < 400)) { this.rest(); return true } // por segurança: volta ao lugar em vez de desenhar lixo
    this.still = this.hand || energy > 0.12 ? 0 : this.still + dt
    if (this.still > 0.4) { this.rest(); this.awake = false }
    return true
  }
  protected rest() { this.u.fill(0); this.v.fill(0); this.du.fill(0); this.dv.fill(0); this.bytes.fill(128) }
  protected abstract step(dt: number): void
  /** Escreve a textura e devolve o maior deslocamento. */
  protected abstract encode(): number
}

/**
 * Camisa: pontos ligados por fios que quase não esticam. Quando a mão empurra, sobra pano, e ele levanta em dobras na
 * frente do dedo. Depois que solta, o amassado fica um instante e vai alisando.
 */
export class Shirt extends Mesh {
  private w: Float32Array
  private dw: Float32Array
  private au: Float32Array
  private av: Float32Array
  private aw: Float32Array
  private grain: Float32Array
  private links: Int32Array
  private lengths: Float32Array
  private loose = 0

  constructor(loose: Loose) {
    super(SHIRT, loose)
    const { cols, rows, step } = this.at, list = () => new Float32Array(this.n)
    this.w = list(); this.dw = list(); this.au = list(); this.av = list(); this.aw = list(); this.grain = list()
    for (let k = 0; k < this.n; k++) this.grain[k] = noise((k % cols) * 0.8, Math.floor(k / cols) * 0.72) * 1.5
    const links: number[] = [], lengths: number[] = []
    // fios: vizinhos, diagonais e, de dois em dois, o que impede dobra fina demais
    for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1], [2, 0], [0, 2]]) for (let r = 0; r + b < rows; r++) for (let c = Math.max(0, -a); c + Math.max(0, a) < cols; c++) {
      const i = r * cols + c, j = i + b * cols + a
      if (this.free[i] + this.free[j] < 0.02) continue
      links.push(i, j)
      lengths.push(Math.hypot(a, b) * step)
    }
    this.links = Int32Array.from(links)
    this.lengths = Float32Array.from(lengths)
  }

  release() { super.release(); this.loose = 0 }

  protected step(dt: number) {
    const { u, v, w, du, dv, dw, au, av, aw, free, hand, grain, n } = this, { x, y, step, cols } = this.at
    this.loose = hand ? 0 : this.loose + dt
    const drag = Math.exp(-dt * 13), hold = hand ? 46 : 30
    const keep = hand ? 1 : Math.exp(-dt * (this.loose < 0.6 ? 0.25 : 1.5))
    const press = hand ? Math.min(1, hand.since / 0.09) : 0
    for (let k = 0; k < n; k++) {
      const f = free[k]
      if (f < 0.01) continue
      au[k] *= keep; av[k] *= keep; aw[k] *= keep
      du[k] = (du[k] - (u[k] - au[k]) * hold * dt) * drag
      dv[k] = (dv[k] - (v[k] - av[k]) * hold * dt) * drag
      dw[k] = (dw[k] - (w[k] - aw[k]) * 60 * dt) * drag
      if (hand) {
        const c = k % cols, r = (k - c) / cols, dx = x + c * step + u[k] - hand.x, dy = y + r * step + v[k] - hand.y, d2 = dx * dx + dy * dy
        if (d2 < 19600) {
          const grip = Math.exp(-d2 / 2300)
          // a palma leva o pano junto até ele escorregar
          const slip = clamp(1 - Math.hypot(u[k], v[k]) / 34, 0, 1)
          du[k] += (hand.vx * 0.85 - du[k]) * grip * slip * 0.55
          dv[k] += (hand.vy * 0.85 - dv[k]) * grip * slip * 0.55
          // o dedo afunda e puxa o pano em volta para dentro
          const pull = Math.exp(-d2 / 5200) * press * 330 * dt
          du[k] -= dx * pull * 0.55
          dv[k] -= dy * pull * 0.55
          dw[k] -= grip * press * 420 * dt
        }
        // o pano marca: onde a mão passou, a dobra fica
        const mark = Math.min(1, dt * 7) * Math.exp(-d2 / 14000)
        au[k] += (u[k] * 0.92 - au[k]) * mark
        av[k] += (v[k] * 0.92 - av[k]) * mark
        aw[k] += (w[k] * 0.9 - aw[k]) * mark
      }
    }
    if (hand) { hand.vx *= 0.6; hand.vy *= 0.6 }
    const pu = u.slice(), pv = v.slice(), pw = w.slice()
    for (let k = 0; k < n; k++) { u[k] += du[k] * dt * free[k]; v[k] += dv[k] * dt * free[k]; w[k] += dw[k] * dt * free[k] }
    const { links, lengths } = this
    for (let pass = 0; pass < 5; pass++) for (let l = 0, e = 0; l < links.length; l += 2, e++) {
      const i = links[l], j = links[l + 1], rest = lengths[e], ci = i % cols, cj = j % cols
      const dx = (cj - ci) * step + u[j] - u[i], dy = (((j - cj) - (i - ci)) / cols) * step + v[j] - v[i], dz = w[j] - w[i] + grain[j] - grain[i]
      const size = Math.sqrt(dx * dx + dy * dy + dz * dz) || rest, total = free[i] + free[j]
      const bend = rest > step * 1.5
      const give = ((size - rest) / size) * (bend ? 0.07 : size > rest ? 0.55 : 0.42) / total
      const gx = dx * give, gy = dy * give, gz = dz * give, fi = free[i], fj = free[j]
      u[i] += gx * fi; v[i] += gy * fi; w[i] += gz * fi
      u[j] -= gx * fj; v[j] -= gy * fj; w[j] -= gz * fj
    }
    for (let k = 0; k < n; k++) {
      if (w[k] < -9) w[k] = -9
      du[k] = (u[k] - pu[k]) / dt; dv[k] = (v[k] - pv[k]) / dt; dw[k] = (w[k] - pw[k]) / dt
    }
  }

  protected encode() {
    const { u, v, w, bytes, n } = this, { cols, step, reach } = this.at
    let most = 0
    for (let k = cols + 1; k < n - cols - 1; k++) {
      const o = k * 4
      bytes[o] = byte(u[k], reach); bytes[o + 1] = byte(v[k], reach)
      bytes[o + 2] = byte((w[k + 1] - w[k - 1]) / (2 * step), SLOPE); bytes[o + 3] = byte((w[k + cols] - w[k - cols]) / (2 * step), SLOPE)
      most = Math.max(most, Math.abs(u[k]), Math.abs(v[k]), Math.abs(w[k]))
    }
    return most
  }
  protected rest() { super.rest(); this.w.fill(0); this.dw.fill(0); this.au.fill(0); this.av.fill(0); this.aw.fill(0) }
}

/** Jeitos de bagunçar, na ordem das linhas da folha: para a direita de quem vê, para a esquerda, para cima e embolado. */
const RIGHT = 0, LEFT = 1, UP = 2, TANGLE = 3
const LAST = 8

/** Até onde um clique levanta os cachos, em quadros, e quanto é preciso segurar (s) ou arrastar (px) para desarrumar. */
const NUDGE = 3, HOLD = 0.38, PULL = 26

/**
 * Cabelo: os cachos do modelo foram simulados fio a fio enquanto dedos passavam por eles, e a folha guarda 8 quadros de
 * cada jeito de bagunçar (os dedos entram, mexem, saem e o cabelo assenta desarrumado). Aqui se decide em que quadro ele
 * está. Um clique só levanta os cachos, e eles voltam sozinhos; segurar ou arrastar desarruma de verdade.
 */
export class Mane {
  /** Jeito atual e o anterior, com o quadro de cada um e a passagem de um para o outro. */
  now = TANGLE
  before = TANGLE
  phase = 0
  past = 0
  blend = 1
  /** Ficou desarrumado: só volta quando ele se pentear. */
  messy = false
  private hand: { x: number; y: number; since: number; still: number; path: number; dx: number; dy: number } | null = null
  /** Clique: subindo, ou já voltando ao lugar. */
  private lift: 'up' | 'down' | null = null

  /** Há algo fora do lugar para desenhar. */
  get on() { return this.phase > 0.01 }
  get held() { return !!this.hand }

  private use(way: number, phase = Math.min(this.phase, 4)) {
    if (way === this.now && Math.abs(phase - this.phase) < 0.5) return
    this.before = this.now
    this.past = this.phase
    this.now = way
    this.phase = phase
    this.blend = 0
  }
  grab(x: number, y: number) {
    this.hand = { x, y, since: 0, still: 0, path: 0, dx: 0, dy: 0 }
    this.lift = 'up'
    if (this.messy) this.use(TANGLE, 5) // já desarrumado: só mexe mais um pouco
    else if (!this.on) this.now = this.before = TANGLE
  }
  move(x: number, y: number) {
    const { hand } = this
    if (!hand) return
    const far = Math.hypot(x - hand.x, y - hand.y)
    hand.path += far
    if (hand.path > PULL) this.messy = true
    hand.dx = hand.dx * 0.8 + (x - hand.x); hand.dy = hand.dy * 0.8 + (y - hand.y)
    if (this.messy) {
      if (Math.hypot(hand.dx, hand.dy) > 14) this.use(Math.abs(hand.dx) > Math.abs(hand.dy) * 0.8 ? (hand.dx > 0 ? RIGHT : LEFT) : hand.dy < 0 ? UP : TANGLE)
      this.phase = Math.max(this.phase, Math.min(6, this.phase + far / 20))
    }
    if (far > 1.5) hand.still = 0
    hand.x = x; hand.y = y
  }
  release() { this.hand = null }
  /** Volta ao penteado; `pace` em quadros por segundo. */
  settle(dt: number, pace: number) {
    this.phase = Math.max(0, this.phase - dt * pace)
    this.messy = this.on
    this.lift = null
  }

  update(dt: number) {
    const { hand } = this
    this.blend = Math.min(1, this.blend + dt / 0.13)
    if (hand) {
      hand.since += dt
      hand.still += dt
      if (hand.since > HOLD) this.messy = true
      // com a mão parada em cima, os dedos continuam mexendo; quando ela sai, o cabelo assenta desarrumado
      if (this.messy && hand.still > HOLD) { this.phase += (4.3 + 1.7 * Math.sin((hand.since - HOLD) * 8) - this.phase) * Math.min(1, dt * 7); return }
      if (this.phase >= 6) return
    }
    if (this.messy) { if (this.lift) this.phase = Math.min(LAST, this.phase + dt * 15); return }
    if (this.lift === 'up') {
      this.phase += (NUDGE + 0.15 - this.phase) * Math.min(1, dt * 13)
      if (this.phase >= NUDGE) { this.phase = NUDGE; if (!hand) this.lift = 'down' }
    } else if (this.lift === 'down') {
      this.phase = Math.max(0, this.phase - dt * (1.1 + this.phase * 2.4))
      if (!this.on) this.lift = null
    }
  }
}

/** Mapa: papel solto na mesa. O toque faz uma onda que corre até as pontas, e arrastar leva a folha um pouco. */
export class Paper extends Mesh {
  /** Folha inteira: deslocamento e giro. */
  slide = { x: 0, y: 0, turn: 0, vx: 0, vy: 0, vturn: 0 }
  private from = { x: 0, y: 0 }

  constructor() { super(MAP, () => 1) }

  grab(x: number, y: number) {
    super.grab(x, y)
    this.from = { x: x - this.slide.x, y: y - this.slide.y }
    // o ar embaixo do papel sai para os lados: levanta em volta do dedo
    this.kick(x, y, 150, 620)
  }
  release() {
    if (this.hand) this.kick(this.hand.x, this.hand.y, 70, 420)
    super.release()
  }
  private kick(x: number, y: number, radius: number, force: number) {
    const { cols, step } = this.at
    for (let k = 0; k < this.n; k++) {
      const c = k % cols, r = (k - c) / cols, d = Math.hypot(this.at.x + c * step - x, (this.at.y + r * step - y) * 2.2) / radius
      this.dv[k] += force * d * d * Math.exp(1 - d * d) * 0.6
    }
  }

  protected step(dt: number) {
    const { v, dv, hand, slide, n } = this, { x, y, step, cols, rows } = this.at
    const drag = Math.exp(-dt * 3.4)
    for (let k = 0; k < n; k++) {
      const c = k % cols, r = (k - c) / cols
      const left = c ? v[k - 1] : v[k], right = c < cols - 1 ? v[k + 1] : v[k], up = r ? v[k - cols] : v[k], down = r < rows - 1 ? v[k + cols] : v[k]
      // o miolo pesa e fica na mesa; as pontas batem mais
      const tip = Math.abs(c / (cols - 1) - 0.5) * 2
      dv[k] = (dv[k] + ((left + right - 2 * v[k]) * 900 + (up + down - 2 * v[k]) * 500 - v[k] * (210 - 120 * tip)) * dt) * drag
      if (hand) {
        const d2 = (x + c * step - hand.x) ** 2 + ((y + r * step - hand.y) * 2) ** 2
        const down_ = Math.exp(-d2 / 900)
        dv[k] *= 1 - down_
        v[k] *= 1 - down_ * 0.6
      }
    }
    for (let k = 0; k < n; k++) v[k] += dv[k] * dt
    if (hand) {
      // vai com o dedo, cada vez menos
      const pull = (d: number, most: number) => most * Math.tanh(d / most)
      const tx = pull(hand.x - this.from.x, 34), ty = pull(hand.y - this.from.y, 14), arm = clamp((hand.x - 390) / 330, -1, 1)
      slide.vx += ((tx - slide.x) * 420 - slide.vx * 34) * dt
      slide.vy += ((ty - slide.y) * 420 - slide.vy * 34) * dt
      slide.vturn += ((ty * arm * 0.0011 - slide.turn) * 420 - slide.vturn * 34) * dt
    } else {
      slide.vx += (-slide.x * 46 - slide.vx * 9) * dt
      slide.vy += (-slide.y * 46 - slide.vy * 9) * dt
      slide.vturn += (-slide.turn * 46 - slide.vturn * 9) * dt
    }
    slide.x += slide.vx * dt; slide.y += slide.vy * dt; slide.turn += slide.vturn * dt
  }

  protected encode() {
    const { v, bytes, slide, n } = this, { cols, rows, step, reach } = this.at
    let most = Math.max(Math.abs(slide.x), Math.abs(slide.y), Math.abs(slide.turn) * 330)
    for (let k = 0; k < n; k++) {
      const c = k % cols, r = (k - c) / cols, o = k * 4
      const a = v[c ? k - 1 : k], b = v[c < cols - 1 ? k + 1 : k], t = v[r ? k - cols : k], d = v[r < rows - 1 ? k + cols : k]
      // na mesa o papel só pode subir
      bytes[o + 1] = byte(Math.max(0, v[k]), reach)
      bytes[o + 2] = byte((Math.max(0, b) - Math.max(0, a)) / (2 * step), SLOPE)
      bytes[o + 3] = byte((Math.max(0, d) - Math.max(0, t)) / (2 * step), SLOPE)
      most = Math.max(most, Math.abs(v[k]))
    }
    return most
  }
  protected rest() { super.rest(); this.slide = { x: 0, y: 0, turn: 0, vx: 0, vy: 0, vturn: 0 } }
}

/** Caneca e vaso: balançam apoiados na borda do fundo; o café continua mexendo depois que a caneca para. */
export class Mug {
  tilt = 0
  slosh = 0
  wave = 0
  time = 0
  /** Lado da borda em que ela se apoia agora. */
  side = 1
  awake = false
  private vt = 0
  private vs = 0
  private middle: number
  private kick: number
  private stiff: number
  private damp: number
  private pull: number | null = null
  private from = 0

  constructor(middle: number, kick: number, stiff: number, damp: number) { this.middle = middle; this.kick = kick; this.stiff = stiff; this.damp = damp }

  grab(x: number) {
    this.awake = true
    this.from = x
    this.pull = 0
    this.time = 0
    this.vt += (x < this.middle ? 1 : -1) * this.kick
    this.wave = 1
  }
  move(x: number) { if (this.pull !== null) this.pull = clamp((x - this.from) * 0.0022, -0.17, 0.17) }
  release() { this.pull = null }
  get held() { return this.pull !== null }

  update(dt: number) {
    if (!this.awake) return
    this.time += dt
    for (let left = Math.min(dt, 0.05); left > 1e-4; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240), before = this.vt
      const goal = this.pull ?? 0, held = this.pull !== null && Math.abs(this.pull) > 0.01
      this.vt += ((goal - this.tilt) * (held ? 300 : this.stiff) - this.vt * (held ? 20 : this.damp)) * h
      this.tilt = clamp(this.tilt + this.vt * h, -0.2, 0.2)
      this.vs += (-(this.slosh + this.tilt * 1.6) * 150 - this.vs * 1.7) * h - (this.vt - before) * 0.35
      this.slosh = clamp(this.slosh + this.vs * h, -0.6, 0.6)
    }
    if (Math.abs(this.tilt) > 0.002) this.side = this.tilt > 0 ? 1 : -1
    const moving = Math.abs(this.tilt) + Math.abs(this.vt) * 0.06 + Math.abs(this.slosh) * 0.3 + Math.abs(this.vs) * 0.02
    this.wave = this.held ? Math.max(this.wave, 0.5) : this.wave * Math.exp(-dt * 0.85)
    if (!this.held && moving < 0.0035 && this.wave < 0.06) { this.tilt = this.vt = this.slosh = this.vs = this.wave = 0; this.awake = false }
  }
}
