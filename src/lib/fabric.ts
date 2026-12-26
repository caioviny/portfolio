/**
 * O que cede ao toque na capa: a camisa (tecido), o cabelo (mechas) e o mapa (papel). Cada um é uma malha de pontos em
 * cima da arte; o resultado, em pixels da arte, vai para uma textura pequena que o desenho usa para entortar e sombrear.
 */
export interface Patch { x: number; y: number; step: number; cols: number; rows: number; /** alcance do deslocamento, em pixels */ reach: number }
export const SHIRT: Patch = { x: 860, y: 556, step: 11, cols: 62, rows: 56, reach: 32 }
export const HAIR: Patch = { x: 1040, y: 252, step: 10, cols: 32, rows: 24, reach: 48 }
export const MAP: Patch = { x: 30, y: 1140, step: 12, cols: 60, rows: 16, reach: 32 }
/** Inclinação máxima guardada na textura. */
export const SLOPE = 1.6

type Loose = (x: number, y: number) => number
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
    for (let left = Math.min(dt, 0.05); left > 1e-4; left -= 1 / 60) this.step(Math.min(left, 1 / 60))
    if (this.hand) this.hand.since += dt
    const energy = this.encode()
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
      const size = Math.sqrt(dx * dx + dy * dy + dz * dz), total = free[i] + free[j]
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

/** Cabelo: a raiz fica presa, as mechas vão com o dedo, cada uma um pouco diferente, e param bagunçadas até ele ajeitar. */
export class Hair extends Mesh {
  private au: Float32Array
  private av: Float32Array
  private tuft: Float32Array

  constructor(loose: Loose) {
    super(HAIR, loose)
    const { cols } = this.at, list = () => new Float32Array(this.n)
    this.au = list(); this.av = list(); this.tuft = list()
    for (let k = 0; k < this.n; k++) this.tuft[k] = 1 + 0.75 * noise((k % cols) * 1.05, Math.floor(k / cols) * 0.8)
  }

  /** Quanto está bagunçado: o maior deslocamento que ficou. */
  get mess() {
    let most = 0
    for (let k = 0; k < this.n; k++) most = Math.max(most, Math.hypot(this.au[k], this.av[k]) * this.free[k])
    return most
  }
  grab(x: number, y: number) { super.grab(x, y); this.ruffle(x, y, 24); this.next = 0.2 }
  private next = 0
  private shake = 0
  /** Passa os dedos e desarruma: cada mecha em volta vai para um lado, e fica. */
  private ruffle(x: number, y: number, force: number) {
    const { au, av, free, at: { cols, step } } = this, seed = ++this.shake * 2.3
    for (let k = 0; k < this.n; k++) {
      if (free[k] < 0.01) continue
      const c = k % cols, r = (k - c) / cols, dx = this.at.x + c * step - x, dy = this.at.y + r * step - y
      // umas mechas levantam, outras caem para o lado: é a diferença entre vizinhas que parece desarrumado
      const near = force * Math.exp(-((Math.hypot(dx, dy) / 84) ** 2))
      const side = Math.sin(c * 1.25 + r * 0.35 + seed) + 0.6 * Math.sin(c * 0.6 - r * 0.9 - seed * 1.7)
      const rise = Math.sin(c * 1.05 - r * 0.25 + seed * 1.9) + 0.5 * Math.sin(c * 1.9 + r * 0.5 - seed)
      au[k] = clamp(au[k] * 0.7 + side * 0.85 * near, -30, 30)
      av[k] = clamp(av[k] * 0.7 - (rise * 0.75 + 0.28) * near, -36, 22)
    }
  }
  /** Sozinho, o cabelo cede devagar, cada mecha no seu tempo. */
  settle(dt: number) {
    for (let k = 0; k < this.n; k++) {
      const ease = Math.exp(-dt * 0.9 * this.tuft[k])
      this.au[k] *= ease; this.av[k] *= ease
    }
  }
  /** A mão dele passa por aqui e o cabelo volta ao lugar. */
  comb(x: number, y: number, radius: number, dt: number) {
    const { au, av, at: { cols, step }, n } = this
    for (let k = 0; k < n; k++) {
      const c = k % cols, r = (k - c) / cols, d = Math.hypot(this.at.x + c * step - x, this.at.y + r * step - y)
      const fix = Math.exp(-dt * 26 * clamp(1.4 - d / radius, 0, 1))
      au[k] *= fix; av[k] *= fix
    }
  }

  protected step(dt: number) {
    const { u, v, du, dv, au, av, free, tuft, hand, n } = this, { x, y, step, cols } = this.at
    // segurando, os dedos continuam mexendo
    if (hand && (this.next -= dt) < 0) { this.next = 0.17; this.ruffle(hand.x, hand.y, 15) }
    const drag = Math.exp(-dt * 7), moving = !!hand && Math.hypot(hand.vx, hand.vy) > 60
    for (let k = 0; k < n; k++) {
      if (free[k] < 0.01) continue
      const c = k % cols, r = (k - c) / cols
      // cada mecha puxa um pouco as vizinhas
      const mu = (u[k - 1] + u[k + 1] + u[k - cols] + u[k + cols]) / 4 - u[k], mv = (v[k - 1] + v[k + 1] + v[k - cols] + v[k + cols]) / 4 - v[k]
      du[k] = (du[k] + ((au[k] - u[k]) * 230 + mu * 260) * dt) * drag
      dv[k] = (dv[k] + ((av[k] - v[k]) * 230 + mv * 260) * dt) * drag
      if (hand && moving) {
        const dx = x + c * step + u[k] * 0.6 - hand.x, dy = y + r * step + v[k] * 0.6 - hand.y, d2 = dx * dx + dy * dy
        const grip = Math.exp(-d2 / 1500) * tuft[k]
        if (grip > 0.02) {
          const slip = clamp(1 - Math.hypot(u[k], v[k]) / 44, 0, 1), g = Math.min(1, grip) * 0.5
          du[k] += (hand.vx * 0.9 * tuft[k] - du[k]) * g * slip
          dv[k] += (hand.vy * 0.9 * tuft[k] - dv[k]) * g * slip
          // só encostar já levanta umas mechas
          const lift = grip * Math.max(0, 1 - hand.since / 0.16) * 900 * dt, d = Math.sqrt(d2) + 8
          du[k] += (dx / d) * lift * 1.4
          dv[k] += (dy / d - 0.7) * lift
          const stay = Math.min(1, dt * 14) * Math.min(1, grip)
          au[k] += (u[k] * 0.86 - au[k]) * stay
          av[k] += (v[k] * 0.86 - av[k]) * stay
        }
      }
    }
    if (hand) { hand.vx *= 0.6; hand.vy *= 0.6 }
    for (let k = 0; k < n; k++) { u[k] += du[k] * dt * (free[k] > 0.01 ? 1 : 0); v[k] += dv[k] * dt * (free[k] > 0.01 ? 1 : 0) }
  }

  protected encode() {
    const { u, v, free, bytes, n } = this, { cols, reach, step } = this.at
    let most = 0
    for (let k = cols; k < n - cols; k++) {
      const o = k * 4, f = free[k]
      bytes[o] = byte(u[k] * f, reach); bytes[o + 1] = byte(v[k] * f, reach)
      // mecha comprimida pega menos luz; esticada, um pouco mais
      bytes[o + 2] = byte(((u[k + 1] - u[k - 1] + v[k + cols] - v[k - cols]) * f) / (2 * step), SLOPE)
      most = Math.max(most, Math.abs(u[k]), Math.abs(v[k]))
    }
    return most
  }
  protected rest() { super.rest(); this.au.fill(0); this.av.fill(0) }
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
