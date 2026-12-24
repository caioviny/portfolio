/**
 * Caio à mesa: uma imagem nítida que respira e balança de leve, com uma folha de quadros só para as mãos
 * digitando e um recorte de olhos fechados para piscar. Tudo composto na placa de vídeo.
 */
export const ART = { width: 2400, height: 1350, hair: 308, desk: 1066 }
// Recortes dentro da arte, em pixels: x, y, largura, altura.
const HANDS = [864, 864, 672, 378]
const EYES = [1032, 405, 336, 270]
const TILES = [4, 3]

const VERTEX = 'attribute vec2 a; varying vec2 v; void main() { v = vec2(a.x * 0.5 + 0.5, 0.5 - a.y * 0.5); gl_Position = vec4(a, 0.0, 1.0); }'
const vec4 = (r: number[]) => `vec4(${r.map(n => n.toFixed(1)).join(', ')})`
const FRAGMENT = `
precision highp float;
varying vec2 v;
uniform sampler2D plate, hands, eyes;
uniform vec4 view;
uniform vec2 texel;
uniform float time, blink, key, fade;
const vec2 ART = vec2(${ART.width}.0, ${ART.height}.0);
const vec4 H = ${vec4(HANDS)};
const vec4 E = ${vec4(EYES)};

vec4 art(vec2 u) {
  if (u.y < 0.0 || u.y > 1.0 || ((u.x < 0.0 || u.x > 1.0) && u.y < 0.8)) return vec4(0.0);
  u.x = clamp(u.x, 0.001, 0.999);
  vec2 p = u * ART;
  float X = (p.x - 1200.0) / 1057.0, Z = 0.752 + (1066.0 - p.y) / 1057.0;
  float body = (1.0 - smoothstep(0.36, 0.46, abs(X))) * smoothstep(0.86, 1.0, Z);
  float breath = sin(time * 1.7);
  vec2 d = vec2(0.0055 * sin(time * 0.9) * smoothstep(0.9, 1.2, Z), 0.0034 * breath * smoothstep(0.88, 1.15, Z)) * body;
  d.x += X * 0.010 * breath * exp(-pow((Z - 1.05) / 0.10, 2.0)) * body;
  float head = smoothstep(1.135, 1.20, Z) * (1.0 - smoothstep(0.14, 0.2, abs(X)));
  float turn = 0.028 * sin(time * 0.6) + 0.010 * sin(time * 1.31);
  d += head * turn * vec2(Z - 1.15, -X);
  u -= vec2(d.x * 1057.0, -d.y * 1057.0) / ART;
  p = u * ART;

  vec2 h = (p - H.xy) / H.zw;
  if (h.x > 0.004 && h.y > 0.004 && h.x < 0.996 && h.y < 0.996) {
    vec2 tile = vec2(mod(key, ${TILES[0]}.0), floor(key / ${TILES[0]}.0));
    return texture2D(hands, (tile + h) / vec2(${TILES[0]}.0, ${TILES[1]}.0));
  }
  vec2 e = (p - E.xy) / E.zw;
  if (blink > 0.5 && e.x > 0.0 && e.y > 0.0 && e.x < 1.0 && e.y < 1.0) return texture2D(eyes, e);
  return texture2D(plate, u);
}
// No celular a mesa segue até o fim da tela: a borda de baixo da imagem se dissolve na cor da mesa.
vec4 take(vec2 u) { return art(u) * (1.0 - fade * smoothstep(0.90, 0.995, u.y)); }

void main() {
  vec2 u = view.xy + v * view.zw, o = texel * 0.25;
  gl_FragColor = 0.25 * (take(u - o) + take(u + o) + take(u + vec2(o.x, -o.y)) + take(u + vec2(-o.x, o.y)));
}`

const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image()
  image.onload = () => resolve(image)
  image.onerror = reject
  image.src = src
})

export interface DeskView { x: number; y: number; width: number; height: number }

/** Digita em rajadas: alguns segundos de teclas, uma pausa curta, e continua. */
function keyAt(time: number) {
  const cycle = time % 5.6
  const typing = Math.min(cycle, 4.5)
  return (Math.floor(typing * 10) + Math.floor(time / 5.6) * 5) % 12
}

export async function createDesk(canvas: HTMLCanvasElement, sources: { plate: string; hands: string; eyes: string }) {
  const [plate, hands, eyes] = await Promise.all([load(sources.plate), load(sources.hands), load(sources.eyes)])
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })

  if (!gl) {
    const ctx = canvas.getContext('2d')
    return (view: DeskView) => {
      if (!ctx) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(plate, (-view.x / view.width) * canvas.width, (-view.y / view.height) * canvas.height, canvas.width / view.width, canvas.height / view.height)
    }
  }

  const uniforms: Record<string, WebGLUniformLocation | null> = {}
  const setup = () => {
    const program = gl.createProgram()!
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.bindAttribLocation(program, 0, 'a')
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    for (const name of ['view', 'texel', 'time', 'blink', 'key', 'fade']) uniforms[name] = gl.getUniformLocation(program, name)
    ;([['plate', plate], ['hands', hands], ['eyes', eyes]] as const).forEach(([name, image], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.uniform1i(gl.getUniformLocation(program, name), unit)
    })
  }
  setup()
  canvas.addEventListener('webglcontextlost', e => e.preventDefault())
  canvas.addEventListener('webglcontextrestored', setup)

  return (view: DeskView, time: number, tall = false) => {
    const wink = time % 4.7
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform4f(uniforms.view, view.x, view.y, view.width, view.height)
    gl.uniform2f(uniforms.texel, view.width / canvas.width, view.height / canvas.height)
    gl.uniform1f(uniforms.time, time)
    gl.uniform1f(uniforms.key, keyAt(time))
    gl.uniform1f(uniforms.fade, tall ? 1 : 0)
    gl.uniform1f(uniforms.blink, time > 1 && (wink < 0.12 || (wink > 0.3 && wink < 0.4 && time % 9.4 > 4.7)) ? 1 : 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}
