/**
 * Puxar a camisa pela ponta: perto da borda da roupa, ou em um bico da gola, o dedo pega o pano e ele estica em um bico
 * que sai do corpo, com as pregas correndo da ponta até a base. Ao soltar, volta como tecido, com um balanço curto.
 */
import edge from '../assets/capa/borda.json'

/** `into`: normais dos dois lados de um bico solto, para dentro do pano; na borda da camisa não há. */
interface Hold { x: number; y: number; nx: number; ny: number; wide: number; deep: number; most: number; into: number[] }
/** Contorno de fora da camisa: x, y e a direção para fora. */
const RIM: Hold[] = []
for (let i = 0; i < edge.length; i += 4) RIM.push({ x: edge[i], y: edge[i + 1], nx: edge[i + 2], ny: edge[i + 3], wide: 150, deep: 104, most: 132, into: [0, 0, 0, 0] })
const TIPS: Hold[] = [
  { x: 1123, y: 768, nx: -0.296, ny: 0.955, wide: 74, deep: 112, most: 62, into: [0.995, -0.097, -0.767, -0.642] },
  { x: 1283, y: 769, nx: 0.282, ny: 0.959, wide: 74, deep: 112, most: 62, into: [-0.999, -0.052, 0.81, -0.584] },
]
/** Distância de um ponto da camisa até a gola; dentro dela é negativa. O desenho usa a mesma conta. */
const COLLAR = [1202, 94, 775]
const collar = (x: number, y: number) => Math.max(Math.abs(x - COLLAR[0]) - COLLAR[1], y - COLLAR[2])
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const near = (list: Hold[], x: number, y: number) => {
  let best = list[0], least = 1e9
  for (const hold of list) { const d = Math.hypot(hold.x - x, hold.y - y); if (d < least) { least = d; best = hold } }
  return { hold: best, distance: least }
}

/** O que há em volta do dedo quando um gesto tirou o braço do lugar: pano embaixo dele, e a beirada mais próxima. */
export interface Felt { cloth: boolean; hold: Hold; distance: number; cuff: Cuff | null }
/** Onde a manga termina: centro da mão e distância até o punho. */
interface Cuff { x: number; y: number; r: number }
/** Punhos com as mãos no teclado. */
const CUFFS: Cuff[] = [{ x: 1058, y: 1150, r: 60 }, { x: 1342, y: 1150, r: 60 }]
/** Quadro lido da tela: pontos por lado e quanto ele cobre da arte. */
export const FEEL = { size: 150, span: 360 }

/** Acha a beirada da camisa no desenho lido em volta de (x, y). */
export function feelEdge(bytes: Uint8Array, x: number, y: number): Felt {
  const { size, span } = FEEL, unit = span / size, half = size / 2
  // 1 pano, 2 fundo (parede, mesa ou notebook), 3 pele, 0 o resto; a leitura vem de baixo para cima
  const kind = new Uint8Array(size * size)
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const k = ((size - 1 - j) * size + i) * 4, r = bytes[k], g = bytes[k + 1], b = bytes[k + 2], a = bytes[k + 3]
    kind[j * size + i] = a < 110 ? 2 : b - r > 0.2 * a && r < 0.5 * b ? 1 : Math.min(r, g, b) > 0.5 * a ? 2 : r > g * 1.12 && g > b * 1.08 && r > 0.25 * a ? 3 : 0
  }
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= size || j >= size ? 0 : kind[Math.round(j) * size + Math.round(i)])
  let distance = 1e9, within = 1e9, hold = RIM[0]
  const most = Math.ceil(70 / unit)
  for (let j = half - most; j < half + most; j++) for (let i = half - most; i < half + most; i++) {
    if (kind[j * size + i] !== 1) continue
    const far = Math.hypot(i + 0.5 - half, j + 0.5 - half) * unit
    if (far >= distance || (at(i + 1, j) === 1 && at(i - 1, j) === 1 && at(i, j + 1) === 1 && at(i, j - 1) === 1)) continue
    let nx = 0, ny = 0
    for (let v = -11; v <= 11; v++) for (let u = -11; u <= 11; u++) if (u * u + v * v <= 121 && at(i + u, j + v) === 1) { nx -= u; ny -= v }
    const long = Math.hypot(nx, ny)
    if (long < 60) continue
    nx /= long
    ny /= long
    if (at(i + nx * 4, j + ny * 4) !== 2) continue
    // com mais camisa logo adiante é o lado de dentro do braço, e não uma ponta
    let ahead = false
    for (const turn of [0, -0.5, 0.5]) {
      const ux = nx * Math.cos(turn) - ny * Math.sin(turn), uy = nx * Math.sin(turn) + ny * Math.cos(turn)
      for (let k = 6; k < 42 && !ahead; k++) ahead = at(i + ux * k, j + uy * k) === 1
    }
    if (ahead) { within = Math.min(within, far); continue }
    // onde o corpo some atrás da mesa não há ponta para puxar
    const wx = x + (i + 0.5 - half) * unit, wy = y + (j + 0.5 - half) * unit
    if (ny > 0.5 && wy > 1090 && wx > 1020 && wx < 1395) continue
    distance = far
    hold = { ...RIM[0], x: wx, y: wy, nx, ny }
  }
  if (within < distance) distance = 1e9
  return { cloth: at(half, half) === 1, hold, distance, cuff: distance < 1e9 ? wrist(kind, x, y, hold) : null }
}

/** Acha a mão mais perto da ponta puxada: o pano fica preso no punho dela. */
function wrist(kind: Uint8Array, x: number, y: number, hold: Hold): Cuff | null {
  const { size, span } = FEEL, unit = span / size, half = size / 2
  const skin: [number, number, number][] = []
  for (let j = 1; j < size - 1; j++) for (let i = 1; i < size - 1; i++) {
    const k = j * size + i
    if (kind[k] !== 3 || kind[k - 1] !== 3 || kind[k + 1] !== 3 || kind[k - size] !== 3 || kind[k + size] !== 3) continue
    const wx = x + (i + 0.5 - half) * unit, wy = y + (j + 0.5 - half) * unit
    if (wy > 790) skin.push([wx, wy, Math.hypot(wx - hold.x, wy - hold.y)]) // acima disso é o pescoço
  }
  if (skin.length < 12) return null
  const near = skin.reduce((a, b) => (b[2] < a[2] ? b : a))
  const palm = skin.filter(([a, b]) => Math.hypot(a - near[0], b - near[1]) < 80)
  const cx = palm.reduce((sum, [a]) => sum + a, 0) / palm.length, cy = palm.reduce((sum, [, b]) => sum + b, 0) / palm.length
  return { x: cx, y: cy, r: Math.hypot(near[0] - cx, near[1] - cy) + 6 }
}

export class Tug {
  hold: Hold | null = null
  /** Quanto a ponta está fora do lugar. */
  dx = 0
  dy = 0
  /** Em quantos pixels, a partir da gola, o pano passa de preso a solto; 0 quando a ponta puxada é a da gola. */
  tie = 0
  /** O mesmo para o punho: centro da mão, raio e quantos pixels até ficar solto. */
  cuff = [0, 0, 0, 0]
  private most = 0
  private vx = 0
  private vy = 0
  private hand: { x: number; y: number; toX: number; toY: number } | null = null
  private owed = 0

  /** Distância até a borda da camisa. */
  static rim(x: number, y: number) { return near(RIM, x, y).distance }

  /** Tenta pegar uma ponta em volta do dedo; `size` é o raio dele. */
  grab(x: number, y: number, size: number, felt: Felt | null = null) {
    const tip = near(TIPS, x, y), rim = felt ?? near(RIM, x, y)
    const found = tip.distance < Math.max(30, size * 0.9) ? tip.hold : rim.distance < Math.max(44, size * 1.25) ? rim.hold : null
    if (!found) return false
    if (found !== this.hold) { this.dx = this.dy = this.vx = this.vy = 0 }
    this.hold = found
    // perto da gola a costura segura: o pano cede menos, e a gola não sai do pescoço
    const wrist = felt ? felt.cuff : CUFFS[found.x < 1200 ? 0 : 1]
    const seam = collar(found.x, found.y), end = wrist ? Math.hypot(found.x - wrist.x, found.y - wrist.y) - wrist.r : 1e3
    const loose = found.into[0] ? 1 : Math.min(1, Math.max(0.3, Math.min(seam, end) / 95)), ramp = (v: number) => Math.min(80, Math.max(24, v))
    this.tie = found.into[0] ? 0 : ramp(seam)
    this.cuff = wrist && !found.into[0] ? [wrist.x, wrist.y, wrist.r, ramp(end)] : [0, 0, 0, 0]
    this.most = found.most * loose * (found.ny < -0.5 ? 0.8 : 1)
    this.hand = { x, y, toX: this.dx, toY: this.dy }
    return true
  }
  move(x: number, y: number) {
    const { hand, hold } = this
    if (!hand || !hold) return
    const mx = x - hand.x, my = y - hand.y
    // para fora o pano vem; para dentro só encosta no corpo
    const out = mx * hold.nx + my * hold.ny, side = my * hold.nx - mx * hold.ny
    // na direção da gola ou do punho o pano encosta na costura em vez de dobrar por cima dela
    const [cx, cy, cr, ct] = this.cuff
    const slack = (ax: number, ay: number, far: number) => (side * (hold.nx * (ay - hold.y) - hold.ny * (ax - hold.x)) > 0 ? 0.12 + 0.68 * clamp01((far - 20) / 230) : 0.85)
    const along = side * (hold.into[0] ? 0.85 : Math.min(slack(COLLAR[0], 680, collar(hold.x, hold.y)), ct ? slack(cx, cy, Math.hypot(hold.x - cx, hold.y - cy) - cr) : 1))
    const o = out > 0 ? out : out * 0.12, size = Math.hypot(o, along) || 1, reach = this.most * Math.tanh(size / this.most) / size
    hand.toX = (o * hold.nx - along * hold.ny) * reach
    hand.toY = (o * hold.ny + along * hold.nx) * reach
  }
  /** Solta e devolve para onde o pano vai voltar com força. */
  release() {
    const was = this.hand && this.hold ? { x: this.hold.x, y: this.hold.y, dx: this.dx, dy: this.dy } : null
    this.hand = null
    return was
  }
  get held() { return !!this.hand }
  get size() { return Math.hypot(this.dx, this.dy) }
  /** O que se vê: na volta, o pano bate no corpo e não passa para dentro. */
  get shown() {
    const { hold, dx, dy } = this
    if (!hold) return [0, 0]
    const k = this.hand ? 1 : clamp01((dx * hold.nx + dy * hold.ny) / 5)
    return [dx * k, dy * k]
  }

  update(dt: number) {
    if (!this.hold) return
    this.owed += Math.min(dt, 0.05)
    for (; this.owed >= 1 / 240; this.owed -= 1 / 240) {
      const { hand } = this, stiff = hand ? 900 : 420, damp = hand ? 52 : 15
      this.vx += ((hand ? hand.toX : 0) - this.dx) * stiff / 240 - this.vx * damp / 240
      this.vy += ((hand ? hand.toY : 0) - this.dy) * stiff / 240 - this.vy * damp / 240
      this.dx += this.vx / 240
      this.dy += this.vy / 240
    }
    if (!this.hand && this.size < 0.3 && Math.hypot(this.vx, this.vy) < 6) { this.hold = null; this.dx = this.dy = this.vx = this.vy = 0 }
  }
}

/** Desenho do pano esticado: precisa de `posed` (ele como está agora) e de `crease` (a luz da dobra), de lib/desk.ts. */
export const TUG = `
uniform vec4 tug; // de onde a ponta saiu e quanto foi levada
uniform vec4 tugAt; // para fora da roupa, largura e fundo do pano que vem junto
uniform vec4 tugIn;
uniform float tugTie;
uniform vec4 tugCuff;
/** Quanto cada ponto do pano acompanha a ponta: 1 nela, 0 onde a roupa já está presa ao corpo. */
float lead(vec2 q) {
  float along = q.y * tugAt.x - q.x * tugAt.y, out_ = dot(q, tugAt.xy);
  vec2 e = vec2(along, min(0.0, out_)) / tugAt.zw;
  float k = pow(max(0.0, 1.0 - max(0.0, length(e) - 0.035)), 1.65);
  // o que está adiante da beirada é outra parte da roupa (o peito, ao puxar a manga por dentro) e fica no lugar
  k *= smoothstep(1.0, 0.0, (out_ - 8.0 - 0.3 * abs(along)) / 16.0);
  if (tugTie < 0.5 || k < 0.001) return k;
  vec2 at = q + tug.xy;
  if (tugCuff.w > 0.5) k *= smoothstep(0.0, 1.0, (length(at - tugCuff.xy) - tugCuff.z) / tugCuff.w);
  return k * smoothstep(0.0, 1.0, max(abs(at.x - ${COLLAR[0]}.0) - ${COLLAR[1]}.0, at.y - ${COLLAR[2]}.0) / tugTie);
}
vec4 pulled(vec4 c, vec2 p) {
  vec2 d = tug.zw, q = p - tug.xy;
  float far = length(d);
  if (far < 0.4 || length(q - d * 0.5) > far * 0.5 + max(tugAt.z, tugAt.w)) return c;
  // de que ponto do pano parado veio este ponto da tela: procura do mais esticado para o menos
  float low = 0.0, high = 1.0, found = 0.0;
  for (int i = 0; i < 14; i++) {
    float k = 1.0 - (float(i) + 1.0) / 14.0;
    if (found < 0.5) { if (lead(q - d * k) >= k) { found = 1.0; low = k; } else high = k; }
  }
  for (int i = 0; i < 6; i++) { float k = 0.5 * (low + high); if (lead(q - d * k) >= k) low = k; else high = k; }
  float t = 0.5 * (low + high);
  if (t < 0.004) return c;
  vec2 s = p - d * t;
  vec4 l = posed(s);
  // bico da gola: ele saiu do lugar, e embaixo aparece a camisa
  if (dot(tugIn, tugIn) > 0.5) {
    float depth = -dot(q, tugAt.xy), bare = clamp((dot(q, tugIn.xy) + 9.0) / 4.0, 0.0, 1.0) * clamp((dot(q, tugIn.zw) + 12.0) / 4.0, 0.0, 1.0);
    bare *= smoothstep(0.02, 0.10, t) * smoothstep(72.0, 58.0, depth) * smoothstep(-14.0, -8.0, depth) * smoothstep(0.17, 0.30, (c.b - c.r) / max(c.a, 0.02));
    if (bare > 0.004) c = mix(c, posed(p + tugAt.xy * (max(depth, 0.0) * 1.35 + 24.0)), bare);
  }
  float m = smoothstep(0.45, 1.0, l.a) * smoothstep(0.17, 0.30, (l.b - l.r) / max(l.a, 0.02)) * smoothstep(0.58, 0.42, l.r / max(l.b, 0.02));
  if (dot(tugIn, tugIn) > 0.5) m *= clamp(dot(s - tug.xy, tugIn.xy) + 2.0, 0.0, 1.0) * clamp(dot(s - tug.xy, tugIn.zw) + 2.0, 0.0, 1.0);
  m *= smoothstep(1174.0, 1167.0, s.y); // o teclado tem tecla azul, e ela não é camisa
  if (m < 0.004) return c;
  // pregas: saem da ponta em leque e somem na base
  vec2 back = -d / far, v = q - d, side = vec2(-back.y, back.x);
  float r = length(v), a = atan(dot(v, side), dot(v, back));
  float strain = smoothstep(4.0, 95.0, far);
  float wave = 3.6 * sin(a * 6.0 + 0.7) + 3.0 * sin(a * 9.5 + 2.1) + 1.6 * sin(a * 17.0 + 4.0);
  float fan = strain * smoothstep(0.0, 0.22, t) * smoothstep(3.0, 26.0, r) * exp(-r / (34.0 + 0.62 * far)) * smoothstep(1.7, 0.7, abs(a));
  vec2 slope = side * dot(v, back) - back * dot(v, side);
  slope = slope / max(r, 1.0) * wave * fan * 0.15;
  // o pano no ar vira um pouco para os lados: um lado pega luz e o outro não
  slope += side * clamp(dot(v, side) / (12.0 + r * 0.5), -1.0, 1.0) * 0.30 * strain * t;
  float light = clamp(crease(slope), 0.58, 1.34);
  vec3 cloth = min(l.rgb / max(l.a, 0.02) * light, vec3(1.0));
  return c * (1.0 - m) + vec4(cloth, 1.0) * m;
}
`
