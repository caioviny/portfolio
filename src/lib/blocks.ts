/** Campo de blocos 3D que ondula como um relevo vivo. WebGL puro: um lote só de geometria, tudo se move no shader. */
import { build, built } from './gpu'

const VERTEX = `
attribute vec3 corner;  // canto do bloco: x e z de -0.5 a 0.5, y 0 (pé) ou 1 (topo)
attribute vec3 normal;
attribute vec2 cell;
uniform mat4 view;
uniform float time, drift;
varying float lift, up, fog;
varying vec3 face;
float relief(vec2 p) {
  p.y += drift;
  float a = sin(p.x * 0.42 + time * 0.55) * cos(p.y * 0.36 - time * 0.4);
  float b = sin(p.x * 0.21 - p.y * 0.27 + time * 0.3);
  float c = sin(p.x * 0.9 + p.y * 0.75 + time * 0.8) * 0.22;
  return clamp((a + b + c) * 0.27 + 0.48, 0.0, 1.0);
}
void main() {
  lift = relief(cell);
  up = corner.y;
  face = normal;
  vec4 at = view * vec4(cell.x + corner.x * 0.965, mix(-3.0, lift * 3.4, corner.y), cell.y + corner.z * 0.965, 1.0);
  fog = smoothstep(16.0, 36.0, at.w);
  gl_Position = at;
}`
const FRAGMENT = `
precision mediump float;
varying float lift, up, fog;
varying vec3 face;
uniform vec3 low, high, sky;
void main() {
  vec3 color = mix(low, high, lift);
  float light = face.y > 0.5 ? 1.0 : (face.z > 0.5 ? 0.74 : 0.58);
  if (face.y < 0.5) light *= 0.66 + 0.34 * up;
  gl_FragColor = vec4(mix(color * light, sky, fog), 1.0);
}`
const COLS = 67, ROWS = 46
type Color = [number, number, number]

/** Lado do bloco: quatro cantos e a direção para onde olha. Só o que a câmera enxerga: topo, frente e os lados. */
const FACES: [number[][], number[]][] = [
  [[[-0.5, 1, 0.5], [0.5, 1, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5]], [0, 1, 0]],
  [[[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0.5], [-0.5, 1, 0.5]], [0, 0, 1]],
  [[[0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, -0.5], [0.5, 1, 0.5]], [1, 0, 0]],
  [[[-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0.5], [-0.5, 1, -0.5]], [-1, 0, 0]],
]

function geometry() {
  const out: number[] = []
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const x = c - (COLS - 1) / 2, z = 9 - r
    for (const [corners, normal] of FACES) {
      if ((normal[0] > 0 && x > 0) || (normal[0] < 0 && x < 0)) continue // lado que fica de costas para a câmera
      for (const k of [0, 1, 2, 0, 2, 3]) out.push(...corners[k], ...normal, x, z)
    }
  }
  return new Float32Array(out)
}

/** Câmera no alto olhando para baixo e para a frente; `sway` balança de leve para os lados. */
function camera(aspect: number, sway: number) {
  const f = 1 / Math.tan((aspect < 0.8 ? 58 : 44) * Math.PI / 360), near = 1, far = 80
  const eye = [sway * 2.2, 14, 13], look = [0, 0, -4]
  const n = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]); return v.map(q => q / l) }
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const z = n([eye[0] - look[0], eye[1] - look[1], eye[2] - look[2]]), x = n(cross([0, 1, 0], z)), y = cross(z, x)
  const A = (far + near) / (near - far), B = (2 * far * near) / (near - far), t = [-dot(x, eye), -dot(y, eye), -dot(z, eye)], p = f / aspect
  return new Float32Array([
    x[0] * p, y[0] * f, z[0] * A, -z[0], x[1] * p, y[1] * f, z[1] * A, -z[1], x[2] * p, y[2] * f, z[2] * A, -z[2],
    t[0] * p, t[1] * f, t[2] * A + B, -t[2],
  ])
}

export interface Blocks { /** Falso enquanto a placa ainda está montando o desenho. */ draw(time: number, drift: number, sway: number): boolean; dispose(): void }

export function createBlocks(canvas: HTMLCanvasElement, colors: { low: Color; high: Color; sky: Color }): Blocks | null {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'low-power' })
  if (!gl) return null
  const program = build(gl, VERTEX, FRAGMENT)
  let length = 0, buffer: WebGLBuffer | null = null, view: WebGLUniformLocation | null = null, clock: WebGLUniformLocation | null = null, slide: WebGLUniformLocation | null = null
  /** Segunda parte, quando a placa já montou o desenho. */
  const finish = () => {
    gl.useProgram(program)
    const data = geometry()
    length = data.length / 8
    buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    ;([['corner', 3, 0], ['normal', 3, 12], ['cell', 2, 24]] as const).forEach(([name, size, offset]) => {
      const at = gl.getAttribLocation(program, name)
      gl.enableVertexAttribArray(at)
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, 32, offset)
    })
    const at = (name: string) => gl.getUniformLocation(program, name)
    view = at('view'); clock = at('time'); slide = at('drift')
    gl.uniform3fv(at('low'), colors.low); gl.uniform3fv(at('high'), colors.high); gl.uniform3fv(at('sky'), colors.sky)
    gl.enable(gl.DEPTH_TEST)
    gl.clearColor(...colors.sky, 1)
  }
  return {
    draw(time, drift, sway) {
      if (!length) {
        if (!built(gl, program)) return false
        finish()
      }
      const ratio = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio)
      if (!w || !h) return true
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
      gl.viewport(0, 0, w, h)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniformMatrix4fv(view, false, camera(w / h, sway))
      gl.uniform1f(clock, time)
      gl.uniform1f(slide, drift)
      gl.drawArrays(gl.TRIANGLES, 0, length)
      return true
    },
    dispose() { gl.deleteBuffer(buffer); gl.deleteProgram(program) },
  }
}
