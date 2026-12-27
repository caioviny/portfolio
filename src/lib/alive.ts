/**
 * A tela onde ele aparece. Tudo vai direto pela placa de vídeo, como na capa: o Safari do iPhone às vezes mostra uma tela
 * 2D sobreposta em densidade 1, e ele saía borrado. Sem placa de vídeo, `Paper` desenha o mesmo em 2D.
 *
 * Parado, ele respira, balança de leve, mexe a cabeça e o cabelo: em vez de trocar de quadro, entorta uma única imagem
 * nítida, em frações de pixel.
 */
import { build, built } from './gpu'

type Rgb = readonly number[]
/** Onde o quadro cai na tela, em pontos. */
export interface Place { x: number; y: number; w: number; h: number }
export interface Life { ground: number; metres: number; tall: number; time: number; amount: number; crown: number[] }
/** `key` identifica o quadro de cada vaga: `make` só é chamado, e a imagem só vai para a placa, quando ele muda. */
export interface Cell { slot: number; key: string; make: () => HTMLCanvasElement; place: Place; mirror?: boolean; life?: Life }
interface Surface {
  begin(width: number, height: number): void
  /** Daqui em diante só desenha entre estas duas alturas; sem elas, na tela toda. */
  clip(from?: number, to?: number): void
  draw(cell: Cell): void
  ring(y: number, front: boolean, ink: Rgb, force: number): void
  dispose(): void
}

const VERTEX = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }'
const FRAGMENT = `
precision highp float;
uniform sampler2D plate;
uniform vec2 size, grain; // tamanho da tela e do quadro, em pontos
uniform vec4 at; // onde o quadro cai na tela
uniform float ground, metres, tall, time, amount, mirror;
uniform vec3 crown; // centro da cabeça e raio do cabelo, em metros

vec2 bend(vec2 p) {
  float aspect = at.z / at.w;
  float X = (p.x - 0.53) * metres * aspect, Y = (ground - p.y) * metres;
  float k = tall / 1.78, y = Y / tall;
  float breath = sin(time * 1.75);
  float side = abs(X) / k;
  vec2 d = vec2(smoothstep(0.5, 0.85, y) * 0.0085 * sin(time * 0.95), 0.0);
  d.y += 0.004 * breath * smoothstep(0.58, 0.82, y);
  d.x += X * 0.014 * breath * exp(-pow((y - 0.72) / 0.09, 2.0)) * (1.0 - smoothstep(0.2, 0.3, side));
  float head = smoothstep(0.84, 0.895, y) * (1.0 - smoothstep(0.14, 0.2, side));
  float turn = 0.026 * sin(time * 0.62) + 0.009 * sin(time * 1.37);
  d += head * turn * vec2(Y - 0.85 * tall, -X);
  // cabelo: a raiz fica presa e as pontas ondulam, cada cacho no seu tempo
  vec2 q = (vec2(X, Y) - crown.xy) / crown.z;
  float r = length(q);
  float w = smoothstep(0.62, 1.02, r) * (1.0 - smoothstep(1.3, 1.6, r)) * smoothstep(-0.30, 0.10, q.y);
  float gust = 0.62 + 0.38 * sin(time * 0.47) * sin(time * 0.81 + 1.3);
  d += w * gust * 0.0042 * vec2(
    0.62 * sin(time * 1.6 + q.y * 3.6 + q.x * 1.4) + 0.38 * sin(time * 2.8 + q.x * 7.0 - q.y * 5.0),
    0.5 * sin(time * 1.95 + q.x * 5.0 + 0.8));
  d *= amount;
  return p - vec2(d.x / (metres * aspect), -d.y / metres);
}
// Catmull-Rom em 9 leituras: ao mover a imagem por fração de ponto, o detalhe continua nítido
vec4 crisp(vec2 p) {
  vec2 q = p * grain, c = floor(q - 0.5) + 0.5, f = q - c;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w = w1 + w2;
  vec2 a = (c - 1.0) / grain, m = (c + w2 / w) / grain, z = (c + 2.0) / grain;
  vec4 o = texture2D(plate, m) * w.x * w.y
    + texture2D(plate, vec2(a.x, m.y)) * w0.x * w.y + texture2D(plate, vec2(z.x, m.y)) * w3.x * w.y
    + texture2D(plate, vec2(m.x, a.y)) * w.x * w0.y + texture2D(plate, vec2(m.x, z.y)) * w.x * w3.y
    + texture2D(plate, a) * w0.x * w0.y + texture2D(plate, vec2(z.x, a.y)) * w3.x * w0.y
    + texture2D(plate, vec2(a.x, z.y)) * w0.x * w3.y + texture2D(plate, z) * w3.x * w3.y;
  o = clamp(o, 0.0, 1.0);
  return vec4(min(o.rgb, o.a), o.a);
}
vec4 take(vec2 px) {
  vec2 p = (vec2(px.x, size.y - px.y) - at.xy) / at.zw;
  if (mirror > 0.5) p.x = 1.0 - p.x;
  if (amount > 0.0) p = bend(p);
  if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) return vec4(0.0);
  return crisp(p);
}
void main() {
  vec2 f = gl_FragCoord.xy;
  // só junta 4 amostras quando a imagem está sendo reduzida
  if (at.z > grain.x * 0.8) gl_FragColor = take(f);
  else gl_FragColor = 0.25 * (take(f + vec2(-0.25, -0.25)) + take(f + vec2(0.25, -0.25)) + take(f + vec2(-0.25, 0.25)) + take(f + vec2(0.25, 0.25)));
}`
/** Anel de luz da virada de idade: a metade de trás passa atrás dele, e a da frente, por cima. */
const RING = `
precision highp float;
uniform vec2 size, middle, radius;
uniform float side, force;
uniform vec3 ink;
void main() {
  vec2 q = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) - middle;
  float n = max(length(q / radius), 0.001);
  float d = abs(n - 1.0) * n / max(length(q / (radius * radius)), 1e-6);
  float half_ = clamp(q.y * side + 0.5, 0.0, 1.0) * force;
  float a = half_ * (1.0 - smoothstep(-0.7, 0.7, d - size.x * 0.008)), b = half_ * (1.0 - smoothstep(-0.7, 0.7, d - size.x * 0.0035));
  gl_FragColor = vec4(ink * a * (1.0 - b) + b, a * (1.0 - b) + b);
}`
const RING_AT = 0.52, RING_WIDE = 0.27, RING_FLAT = 0.13

const sheet = (host: HTMLElement) => {
  const canvas = document.createElement('canvas')
  host.replaceChildren(canvas)
  return canvas
}
const fit = (canvas: HTMLCanvasElement, width: number, height: number) => {
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height }
}

class Glass implements Surface {
  private canvas: HTMLCanvasElement
  private gl: WebGLRenderingContext
  private body!: WebGLProgram
  private halo!: WebGLProgram
  private names: [WebGLProgram, string[]][] = []
  private at = new Map<WebGLProgram, Record<string, WebGLUniformLocation | null>>()
  private slots: { texture: WebGLTexture | null; key: string; width: number; height: number }[] = []
  private lostAt = 0

  private constructor(canvas: HTMLCanvasElement, gl: WebGLRenderingContext) {
    this.canvas = canvas
    this.gl = gl
    canvas.addEventListener('webglcontextlost', this.lost)
    canvas.addEventListener('webglcontextrestored', this.back)
  }

  /** Devolve nulo quando o aparelho não tem WebGL. */
  static on(host: HTMLElement): Glass | null {
    const canvas = sheet(host)
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
    if (!gl) return null
    const glass = new Glass(canvas, gl)
    glass.setup()
    return glass
  }

  private lost = (e: Event) => { e.preventDefault(); this.lostAt = performance.now() }
  private back = () => { this.setup(); this.lostAt = 0 }
  /** A placa de vídeo sumiu e não voltou. */
  get gone() { return this.lostAt > 0 && performance.now() - this.lostAt > 1500 }

  private program(code: string, names: string[]) {
    const { gl } = this
    const program = build(gl, VERTEX, code, ['a'])
    this.names.push([program, names])
    return program
  }

  private setup() {
    this.at.clear()
    this.names = []
    this.state = 'montando'
    this.body = this.program(FRAGMENT, ['size', 'grain', 'at', 'ground', 'metres', 'tall', 'time', 'amount', 'mirror', 'crown'])
    this.halo = this.program(RING, ['size', 'middle', 'radius', 'side', 'force', 'ink'])
  }

  private state: 'montando' | 'pronto' | 'falhou' = 'montando'
  /** Segunda parte, quando a placa já montou os desenhos; só depois ele pode aparecer. */
  check() {
    if (this.state !== 'montando' || !built(this.gl, this.body) || !built(this.gl, this.halo)) return this.state
    const { gl } = this
    if (gl.isContextLost()) return this.state
    if (!gl.getProgramParameter(this.body, gl.LINK_STATUS) || !gl.getProgramParameter(this.halo, gl.LINK_STATUS)) return this.state = 'falhou'
    for (const [program, names] of this.names) this.at.set(program, Object.fromEntries(names.map(name => [name, gl.getUniformLocation(program, name)])))
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    this.slots = [0, 1].map(() => {
      const texture = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, texture)
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE)
      for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR)
      return { texture, key: '', width: 0, height: 0 }
    })
    return this.state = 'pronto'
  }

  begin(width: number, height: number) {
    const { gl, canvas } = this
    fit(canvas, width, height)
    gl.viewport(0, 0, width, height)
    this.clip()
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  clip(from?: number, to?: number) {
    const { gl, canvas } = this
    if (from === undefined || to === undefined) { gl.disable(gl.SCISSOR_TEST); return }
    const top = Math.round(from), bottom = Math.round(to)
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(0, canvas.height - bottom, canvas.width, Math.max(0, bottom - top))
  }

  draw({ slot, key, make, place, mirror, life }: Cell) {
    const { gl, canvas } = this
    if (gl.isContextLost()) return
    const kept = this.slots[slot], at = this.at.get(this.body)!
    gl.bindTexture(gl.TEXTURE_2D, kept.texture)
    if (kept.key !== key) {
      const image = make()
      if (kept.width === image.width && kept.height === image.height) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, image)
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
      Object.assign(kept, { key, width: image.width, height: image.height })
    }
    gl.useProgram(this.body)
    gl.uniform2f(at.size, canvas.width, canvas.height)
    gl.uniform2f(at.grain, kept.width, kept.height)
    gl.uniform4f(at.at, place.x, place.y, place.w, place.h)
    gl.uniform1f(at.mirror, mirror ? 1 : 0)
    gl.uniform1f(at.amount, life ? life.amount : 0)
    if (life) {
      for (const name of ['ground', 'metres', 'tall', 'time'] as const) gl.uniform1f(at[name], life[name])
      gl.uniform3f(at.crown, life.crown[0], life.crown[1], life.crown[2])
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  ring(y: number, front: boolean, ink: Rgb, force: number) {
    const { gl, canvas } = this, at = this.at.get(this.halo)!, r = canvas.width * RING_WIDE
    gl.useProgram(this.halo)
    gl.uniform2f(at.size, canvas.width, canvas.height)
    gl.uniform2f(at.middle, canvas.width * RING_AT, y)
    gl.uniform2f(at.radius, r, r * RING_FLAT)
    gl.uniform1f(at.side, front ? 1 : -1)
    gl.uniform1f(at.force, force)
    gl.uniform3f(at.ink, ink[0] / 255, ink[1] / 255, ink[2] / 255)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.lost)
    this.canvas.removeEventListener('webglcontextrestored', this.back)
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

/** O mesmo desenho sem placa de vídeo: ele anda e troca de quadro, só não balança. */
class Paper implements Surface {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D

  constructor(host: HTMLElement) {
    this.canvas = sheet(host)
    this.ctx = this.canvas.getContext('2d')!
    this.ctx.save()
  }

  begin(width: number, height: number) {
    fit(this.canvas, width, height)
    this.clip()
    this.ctx.clearRect(0, 0, width, height)
  }

  clip(from?: number, to?: number) {
    const { ctx, canvas } = this
    ctx.restore()
    ctx.save()
    ctx.imageSmoothingQuality = 'high'
    if (from === undefined || to === undefined) return
    ctx.beginPath()
    ctx.rect(0, from, canvas.width, to - from)
    ctx.clip()
  }

  draw({ make, place: { x, y, w, h }, mirror }: Cell) {
    const { ctx } = this
    ctx.save()
    if (mirror) { ctx.translate(2 * x + w, 0); ctx.scale(-1, 1) }
    ctx.drawImage(make(), x, y, w, h)
    ctx.restore()
  }

  ring(y: number, front: boolean, ink: Rgb, force: number) {
    const { ctx, canvas } = this, W = canvas.width, r = W * RING_WIDE
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(W * RING_AT, y, r, r * RING_FLAT, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2)
    ctx.globalAlpha = force
    ctx.strokeStyle = `rgb(${ink.join(' ')})`
    ctx.lineWidth = W * 0.016
    ctx.stroke()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = W * 0.007
    ctx.stroke()
    ctx.restore()
  }

  dispose() {}
}

export class Alive implements Surface {
  private host: HTMLElement
  private on: Glass | Paper | null = null
  private resting = true

  constructor(host: HTMLElement) { this.host = host }
  /** Começa a se preparar antes de aparecer. */
  warm() { this.on ??= Glass.on(this.host) ?? new Paper(this.host) }
  begin(width: number, height: number) {
    this.warm()
    if (this.on instanceof Glass) {
      const state = this.on.check()
      if (this.on.gone || state === 'falhou') { this.on.dispose(); this.on = new Paper(this.host) }
      else if (state === 'montando') { this.resting = true; return }
    }
    this.resting = false
    this.on!.begin(width, height)
  }
  clip(from?: number, to?: number) { if (!this.resting) this.on!.clip(from, to) }
  draw(cell: Cell) { if (!this.resting) this.on!.draw(cell) }
  ring(y: number, front: boolean, ink: Rgb, force: number) { if (!this.resting) this.on!.ring(y, front, ink, force) }
  dispose() { this.on?.dispose() }
}
