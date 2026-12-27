/**
 * Relevo topográfico vivo: um terreno 3D com curvas de nível que anda devagar para a frente
 * enquanto os morros sobem e descem. WebGL puro, um lote só de geometria; o traço das curvas é feito por pixel.
 */
import { build, built } from './gpu'

type Rgb = [number, number, number]

/** Altura do terreno (−1 a 1, mais ou menos): senos encadeados, que dão morros arredondados e nunca se repetem na tela. */
const HEIGHT = `
uniform float time;
float relief(vec2 p) {
  float t = time;
  float a = sin(p.x * 0.72 + 0.21 * t + 1.35 * sin(p.y * 0.52 - 0.15 * t));
  float b = sin(p.y * 0.86 - 0.17 * t + 1.2 * sin(p.x * 0.58 + 0.13 * t + 1.7));
  float c = sin((p.x + p.y) * 1.32 + 0.34 * t + 0.9 * sin(p.x * 0.9 - 0.2 * t));
  float d = sin(p.x * 2.5 - p.y * 1.9 - 0.42 * t);
  return 0.46 * a + 0.40 * b + 0.17 * c + 0.05 * d;
}`
const VERTEX = `
attribute vec2 grid; // x de -1 a 1; y de 0 (perto) a 1 (longe)
uniform vec4 lens;   // foco, largura/altura, altura da câmera, inclinação
uniform vec3 travel; // avanço no terreno, desvio lateral, altura dos morros
varying vec2 land;
varying float away;
${HEIGHT}
void main() {
  float far = 0.9 + 15.0 * grid.y * grid.y + 2.4 * grid.y;
  float side = grid.x * (1.6 + far * 1.12) * max(1.0, lens.y) / lens.x * 1.05;
  land = vec2(side + travel.y, far + travel.x);
  float up = relief(land) * travel.z - lens.z;
  float c = cos(lens.w), s = sin(lens.w);
  float depth = far * c - up * s;
  away = grid.y;
  gl_Position = vec4(side * lens.x / lens.y, (up * c + far * s) * lens.x, depth * 0.94 - 0.4, depth);
}`
const FRAGMENT = `
#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec2 land;
varying float away;
uniform vec3 accent;
uniform vec3 travel;
uniform float strength, thick; // força do desenho e pontos da tela por pixel
${HEIGHT}
void main() {
  float h = relief(land), e = 0.03;
  vec2 slope = vec2(relief(land + vec2(e, 0.0)) - h, relief(land + vec2(0.0, e)) - h) / e * travel.z;
  vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
  float light = dot(n, normalize(vec3(-0.55, 0.72, 0.42)));
  float v = h * 7.5, w = max(fwidth(v), 1e-4);
  float near = abs(fract(v - 0.5) - 0.5) / w;
  float index = 1.0 - step(0.5, abs(mod(floor(v + 0.5), 5.0)));
  float half_ = (0.42 + 0.42 * index) * thick;
  float line = (1.0 - smoothstep(half_ - 0.1, half_ + 0.8, near)) * (1.0 - smoothstep(0.16, 0.42, w)) * (0.72 + 0.28 * index);
  vec3 paper = mix(vec3(1.0), accent, 0.11);
  float shade = 0.72 - light;
  vec3 color = mix(paper, accent, clamp(0.05 * h + 0.24 * shade, 0.0, 0.3) * strength);
  color = mix(color, vec3(1.0), clamp(-shade * 1.5, 0.0, 0.6) * strength);
  color = mix(color, accent, line * 0.42 * strength);
  float alpha = 1.0 - smoothstep(0.5, 0.93, away);
  gl_FragColor = vec4(color * alpha, alpha);
}`
const COLS = 120, ROWS = 90

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb

export class Relief {
  private color: Rgb | null = null
  private count = 0
  private at: Record<string, WebGLUniformLocation | null> = {}

  private canvas: HTMLCanvasElement
  private gl: WebGLRenderingContext
  private program!: WebGLProgram
  private done = false
  private lost = (e: Event) => e.preventDefault()
  private back = () => this.setup()

  private constructor(canvas: HTMLCanvasElement, gl: WebGLRenderingContext) {
    this.canvas = canvas
    this.gl = gl
    this.setup()
    canvas.addEventListener('webglcontextlost', this.lost)
    canvas.addEventListener('webglcontextrestored', this.back)
  }

  static create(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true })
    return gl && gl.getExtension('OES_standard_derivatives') ? new Relief(canvas, gl) : null
  }

  private setup() {
    const { gl } = this
    gl.getExtension('OES_standard_derivatives')
    this.program = build(gl, VERTEX, FRAGMENT)
    this.done = false
  }

  /** Segunda parte, quando a placa já montou o desenho. */
  private finish() {
    const { gl, program } = this
    this.done = true
    gl.useProgram(program)
    // de longe para perto: o morro da frente cobre o de trás
    const points: number[] = [], faces: number[] = []
    for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) points.push((c / COLS) * 2 - 1, 1 - r / ROWS)
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const a = r * (COLS + 1) + c, b = a + COLS + 1
      faces.push(a, a + 1, b, b, a + 1, b + 1)
    }
    this.count = faces.length
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW)
    const grid = gl.getAttribLocation(program, 'grid')
    gl.enableVertexAttribArray(grid)
    gl.vertexAttribPointer(grid, 2, gl.FLOAT, false, 0, 0)
    for (const name of ['time', 'lens', 'travel', 'accent', 'strength', 'thick']) this.at[name] = gl.getUniformLocation(program, name)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
  }

  /** `shift`: posição no carrossel, que também empurra o terreno; `open`: 0 a 1, projeto maximizado. */
  draw(o: { time: number; dt: number; accent: string; shift: number; sway: number; open: number; dpr: number }) {
    const { gl, canvas, at } = this
    if (!this.done) {
      if (!built(gl, this.program)) return
      this.finish()
    }
    const goal = rgb(o.accent)
    // a cor acompanha a troca de projeto no mesmo ritmo do fundo da página
    const k = this.color ? 1 - Math.exp(-o.dt * 5) : 1
    this.color = goal.map((v, i) => (this.color?.[i] ?? v) + (v - (this.color?.[i] ?? v)) * k) as Rgb
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform1f(at.time, o.time)
    gl.uniform4f(at.lens, 1.55, canvas.width / canvas.height, 2.35 + o.open * 0.5, 0.46)
    gl.uniform3f(at.travel, o.time * 0.2 + o.shift * 1.5, o.sway * 0.8 + Math.sin(o.time * 0.11) * 0.7, 0.62)
    gl.uniform3f(at.accent, ...this.color)
    gl.uniform1f(at.strength, 1 - o.open * 0.68)
    gl.uniform1f(at.thick, o.dpr)
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0)
  }

  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.lost)
    this.canvas.removeEventListener('webglcontextrestored', this.back)
  }
}
