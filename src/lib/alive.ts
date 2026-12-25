/**
 * Movimento contínuo de quem está parado: respira, balança de leve, mexe a cabeça e o cabelo.
 * Em vez de trocar de quadro, entorta uma única imagem nítida na placa de vídeo, em frações de pixel.
 */
const VERTEX = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }'
const FRAGMENT = `
precision highp float;
uniform sampler2D plate;
uniform vec2 size, grain; // grain: tamanho da placa, em pontos
uniform float ground, metres, scale, tall, time, amount;
uniform vec3 crown; // centro da cabeça e raio do cabelo, em metros

vec2 bend(vec2 p) {
  float aspect = size.x / size.y;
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
  vec2 p = vec2(px.x, size.y - px.y) / size;
  p = (p - vec2(0.5, ground)) / scale + vec2(0.5, ground);
  p = bend(p);
  if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) return vec4(0.0);
  return crisp(p);
}
void main() {
  vec2 f = gl_FragCoord.xy;
  // só junta 4 amostras quando a imagem está sendo reduzida
  if (size.x * scale > grain.x * 0.8) gl_FragColor = take(f);
  else gl_FragColor = 0.25 * (take(f + vec2(-0.25, -0.25)) + take(f + vec2(0.25, -0.25)) + take(f + vec2(-0.25, 0.25)) + take(f + vec2(0.25, 0.25)));
}`

export interface Bend { ground: number; metres: number; scale: number; tall: number; time: number; amount: number; crown: number[] }

export class Alive {
  private canvas: HTMLCanvasElement
  private gl: WebGLRenderingContext
  private at: Record<string, WebGLUniformLocation | null> = {}
  private plate: unknown = null

  private constructor(canvas: HTMLCanvasElement, gl: WebGLRenderingContext) {
    this.canvas = canvas
    this.gl = gl
  }

  /** Devolve nulo quando o aparelho não tem WebGL; aí ele fica só com a imagem parada. */
  static create(): Alive | null {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
    if (!gl) return null
    const program = gl.createProgram()!
    for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, code)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const a = gl.getAttribLocation(program, 'a')
    gl.enableVertexAttribArray(a)
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE)
    for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR)
    const alive = new Alive(canvas, gl)
    for (const name of ['size', 'grain', 'ground', 'metres', 'scale', 'tall', 'time', 'amount', 'crown']) alive.at[name] = gl.getUniformLocation(program, name)
    return alive
  }

  /** `key` identifica o quadro: a imagem só vai de novo para a placa quando ele muda. */
  draw(plate: HTMLCanvasElement, key: unknown, width: number, height: number, bend: Bend): HTMLCanvasElement | null {
    const { gl, canvas } = this
    if (gl.isContextLost()) return null
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height }
    gl.viewport(0, 0, width, height)
    if (key !== this.plate) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plate)
      this.plate = key
    }
    gl.uniform2f(this.at.size, width, height)
    gl.uniform2f(this.at.grain, plate.width, plate.height)
    for (const name of ['ground', 'metres', 'scale', 'tall', 'time', 'amount'] as const) gl.uniform1f(this.at[name], bend[name])
    gl.uniform3f(this.at.crown, bend.crown[0], bend.crown[1], bend.crown[2])
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    return canvas
  }

  dispose() { this.gl.getExtension('WEBGL_lose_context')?.loseContext() }
}
