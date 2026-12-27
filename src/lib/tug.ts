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
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const near = (list: Hold[], x: number, y: number) => {
  let best = list[0], least = 1e9
  for (const hold of list) { const d = Math.hypot(hold.x - x, hold.y - y); if (d < least) { least = d; best = hold } }
  return { hold: best, distance: least }
}

/** O que há em volta do dedo quando um gesto tirou o braço do lugar: pano embaixo dele, e a beirada mais próxima. */
export interface Felt { cloth: boolean; hold: Hold; distance: number }
/** Quadro lido da tela: pontos por lado e quanto ele cobre da arte. */
export const FEEL = { size: 120, span: 240 }

/** Acha a beirada da camisa no desenho lido em volta de (x, y). */
export function feelEdge(bytes: Uint8Array, x: number, y: number): Felt {
  const { size, span } = FEEL, unit = span / size, half = size / 2
  // 1 pano, 2 fundo (parede, mesa ou notebook), 0 pele e o resto; a leitura vem de baixo para cima
  const kind = new Uint8Array(size * size)
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const k = ((size - 1 - j) * size + i) * 4, r = bytes[k], g = bytes[k + 1], b = bytes[k + 2], a = bytes[k + 3]
    kind[j * size + i] = a < 110 ? 2 : b - r > 0.2 * a && r < 0.5 * b ? 1 : Math.min(r, g, b) > 0.5 * a ? 2 : 0
  }
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= size || j >= size ? 0 : kind[Math.round(j) * size + Math.round(i)])
  let distance = 1e9, hold = RIM[0]
  for (let j = 12; j < size - 12; j++) for (let i = 12; i < size - 12; i++) {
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
    distance = far
    hold = { ...RIM[0], x: x + (i + 0.5 - half) * unit, y: y + (j + 0.5 - half) * unit, nx, ny }
  }
  return { cloth: at(half, half) === 1, hold, distance }
}

export class Tug {
  hold: Hold | null = null
  /** Quanto a ponta está fora do lugar. */
  dx = 0
  dy = 0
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
    this.hand = { x, y, toX: this.dx, toY: this.dy }
    return true
  }
  move(x: number, y: number) {
    const { hand, hold } = this
    if (!hand || !hold) return
    const mx = x - hand.x, my = y - hand.y
    // para fora o pano vem; para dentro só encosta no corpo
    const out = mx * hold.nx + my * hold.ny, along = my * hold.nx - mx * hold.ny
    const o = out > 0 ? out : out * 0.12, size = Math.hypot(o, along) || 1, reach = hold.most * Math.tanh(size / hold.most) / size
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
/** Quanto cada ponto do pano acompanha a ponta: 1 nela, 0 onde a roupa já está presa ao corpo. */
float lead(vec2 q) {
  vec2 e = vec2(q.y * tugAt.x - q.x * tugAt.y, min(0.0, dot(q, tugAt.xy))) / tugAt.zw;
  return pow(max(0.0, 1.0 - max(0.0, length(e) - 0.035)), 1.65);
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
  if (m < 0.004) return c;
  // pregas: saem da ponta em leque e somem na base
  vec2 back = -d / far, v = q - d, side = vec2(-back.y, back.x);
  float r = length(v), a = atan(dot(v, side), dot(v, back));
  float strain = smoothstep(4.0, 95.0, far);
  float wave = 3.6 * sin(a * 6.0 + 0.7) + 3.0 * sin(a * 9.5 + 2.1) + 1.6 * sin(a * 17.0 + 4.0);
  float fan = strain * smoothstep(3.0, 26.0, r) * exp(-r / (34.0 + 0.62 * far)) * smoothstep(1.7, 0.7, abs(a));
  vec2 slope = side * dot(v, back) - back * dot(v, side);
  slope = slope / max(r, 1.0) * wave * fan * 0.15;
  // o pano no ar vira um pouco para os lados: um lado pega luz e o outro não
  slope += side * clamp(dot(v, side) / (12.0 + r * 0.5), -1.0, 1.0) * 0.30 * strain * t;
  float light = clamp(crease(slope), 0.58, 1.34);
  vec3 cloth = min(l.rgb / max(l.a, 0.02) * light, vec3(1.0));
  return c * (1.0 - m) + vec4(cloth, 1.0) * m;
}
`
