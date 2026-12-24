/**
 * Caio à mesa: uma imagem nítida que respira e balança de leve, com uma folha de quadros só para as mãos
 * digitando e as pálpebras fechando em três passos para piscar. Tudo composto na placa de vídeo.
 */
export const ART = { width: 2400, height: 1350, hair: 308, desk: 1066 }
// Recortes dentro da arte, em pixels: x, y, largura, altura.
const HANDS = [864, 864, 672, 378]
const EYES = [1032, 405, 336, 180]
const TILES = [4, 3]

/**
 * Ações que ele faz de tempos em tempos. Cada uma tem uma folha de quadros (só do que se mexe) e uma máscara
 * que diz onde ela vale; no resto continua a imagem nítida da mesa. `play` é a lista de [quadro, duração em ms].
 */
export interface Action { sheet: string; gate: string; box: number[]; cols: number; rows: number; play: [number, number][] }

const range = (from: number, to: number) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from + i * Math.sign(to - from || 1))
const beat = (frames: number[], ms: number) => frames.map((frame): [number, number] => [frame, ms])

export const PLAY = {
  wave: [...beat(range(0, 7), 62), ...beat([...range(8, 15), ...range(14, 8), ...range(9, 15), ...range(14, 8)], 58), ...beat(range(7, 0), 66)],
  mouse: [...beat(range(0, 5), 80), ...beat([...range(6, 15), ...range(6, 15)], 105), [5, 420] as [number, number], ...beat(range(5, 0), 80)],
  coffee: [...beat(range(0, 8), 78), [8, 160] as [number, number], ...beat(range(9, 18), 76), ...beat(range(19, 23), 110), [23, 900] as [number, number], ...beat(range(22, 19), 110), ...beat(range(18, 8), 76), [8, 140] as [number, number], ...beat(range(7, 0), 78)],
  think: [...beat(range(0, 9), 88), ...beat([...range(10, 17), ...range(16, 10), ...range(11, 17)], 150), ...beat(range(9, 0), 84)],
}

const VERTEX = 'attribute vec2 a; varying vec2 v; void main() { v = vec2(a.x * 0.5 + 0.5, 0.5 - a.y * 0.5); gl_Position = vec4(a, 0.0, 1.0); }'
const vec4 = (r: number[]) => `vec4(${r.map(n => n.toFixed(1)).join(', ')})`
const FRAGMENT = `
precision highp float;
varying vec2 v;
uniform sampler2D plate, hands, eyes, action, gate;
uniform vec4 box, cell;
uniform float acting;
uniform vec4 view;
uniform vec2 texel;
uniform float time, lid, key, fade;
const vec2 ART = vec2(${ART.width}.0, ${ART.height}.0);
const vec4 H = ${vec4(HANDS)};
const vec4 E = ${vec4(EYES)};

vec4 still(vec2 p) {
  vec2 h = (p - H.xy) / H.zw;
  if (h.x > 0.004 && h.y > 0.004 && h.x < 0.996 && h.y < 0.996) {
    vec2 tile = vec2(mod(key, ${TILES[0]}.0), floor(key / ${TILES[0]}.0));
    return texture2D(hands, (tile + h) / vec2(${TILES[0]}.0, ${TILES[1]}.0));
  }
  vec2 e = (p - E.xy) / E.zw;
  vec4 c = texture2D(plate, p / ART);
  if (lid > 0.5 && e.x > 0.0 && e.y > 0.0 && e.x < 1.0 && e.y < 1.0) {
    vec4 l = texture2D(eyes, vec2(e.x, (lid - 1.0 + e.y) / 3.0));
    c = c * (1.0 - l.a) + l;
  }
  return c;
}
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

  vec4 c = still(p);
  if (acting > 0.5) {
    vec2 b = (p - box.xy) / box.zw;
    if (b.x > 0.0 && b.y > 0.0 && b.x < 1.0 && b.y < 1.0) {
      vec2 at = (cell.xy + clamp(b, 0.003, 0.997)) * cell.zw;
      c = mix(c, texture2D(action, at), texture2D(gate, at).r);
    }
  }
  return c;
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

/** Pisca a cada 4,7 s, às vezes duas vezes: 0 aberto, 1 a meio caminho, 2 quase fechado, 3 fechado. */
const LIDS = [[0.03, 1], [0.06, 2], [0.13, 3], [0.17, 2], [0.215, 1]]
function lidAt(time: number) {
  const since = time % 4.7
  const again = time % 9.4 > 4.7 ? since - 0.33 : -1
  const at = again >= 0 ? again : since
  return LIDS.find(([end]) => at < end)?.[1] ?? 0
}

export async function createDesk(canvas: HTMLCanvasElement, sources: { plate: string; hands: string; eyes: string }, cancelled = () => false) {
  const [plate, hands, eyes] = await Promise.all([load(sources.plate), load(sources.hands), load(sources.eyes)])
  if (cancelled()) return null
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })

  if (!gl) {
    const ctx = canvas.getContext('2d')
    return {
      render(view: DeskView) {
        if (!ctx) return
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(plate, (-view.x / view.width) * canvas.width, (-view.y / view.height) * canvas.height, canvas.width / view.width, canvas.height / view.height)
      },
      // Sem placa de vídeo fica só a imagem parada.
      perform: (_action: Action, _start: Promise<unknown>) => new Promise<void>(() => {}),
    }
  }

  const uniforms: Record<string, WebGLUniformLocation | null> = {}
  const textures: WebGLTexture[] = []
  // Ação carregada na placa de vídeo (uma por vez, para não pesar no celular) e o quadro atual dela.
  let staged: { action: Action; sheet: HTMLImageElement; gate: HTMLImageElement } | null = null
  let frame = -1

  const upload = (unit: number, image: HTMLImageElement) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, textures[unit])
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  }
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
    for (const name of ['view', 'texel', 'time', 'lid', 'key', 'fade', 'box', 'cell', 'acting']) uniforms[name] = gl.getUniformLocation(program, name)
    ;['plate', 'hands', 'eyes', 'action', 'gate'].forEach((name, unit) => {
      textures[unit] = gl.createTexture()!
      gl.uniform1i(gl.getUniformLocation(program, name), unit)
    })
    ;[plate, hands, eyes].forEach((image, unit) => upload(unit, image))
    if (staged) { upload(3, staged.sheet); upload(4, staged.gate) }
  }
  setup()
  canvas.addEventListener('webglcontextlost', e => e.preventDefault())
  canvas.addEventListener('webglcontextrestored', setup)

  // Relógio da digitação: para no quadro 0 durante uma ação e recomeça de onde a ação devolve as mãos.
  let typedFrom = 0
  let key = 0
  let actingSince = -1
  let wanted: (() => void) | null = null
  let done: (() => void) | null = null

  return {
    render(view: DeskView, time: number, tall = false) {
      if (actingSince < 0) {
        key = keyAt(time - typedFrom)
        // A ação parte da mesma pose do quadro 0: espera a digitação passar por ele.
        if (wanted && staged && key === 0) { actingSince = time; wanted(); wanted = null }
      }
      if (actingSince >= 0 && staged) {
        let left = (time - actingSince) * 1000
        const step = staged.action.play.find(([, ms]) => (left -= ms) < 0)
        frame = step ? step[0] : -1
        key = 0
        if (!step) { actingSince = -1; typedFrom = time; done?.(); done = null }
      }
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform4f(uniforms.view, view.x, view.y, view.width, view.height)
      gl.uniform2f(uniforms.texel, view.width / canvas.width, view.height / canvas.height)
      gl.uniform1f(uniforms.time, time)
      gl.uniform1f(uniforms.key, key)
      gl.uniform1f(uniforms.fade, tall ? 1 : 0)
      gl.uniform1f(uniforms.acting, frame >= 0 ? 1 : 0)
      if (frame >= 0 && staged) {
        const { box, cols, rows } = staged.action
        gl.uniform4f(uniforms.box, box[0], box[1], box[2], box[3])
        gl.uniform4f(uniforms.cell, frame % cols, Math.floor(frame / cols), 1 / cols, 1 / rows)
      }
      gl.uniform1f(uniforms.lid, frame < 0 && time > 1 ? lidAt(time) : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    /** Carrega a ação, espera a hora de `start` e a executa na próxima passagem da digitação pela pose inicial. */
    async perform(action: Action, start: Promise<unknown>) {
      const [sheet, gate] = await Promise.all([load(action.sheet), load(action.gate)])
      await sheet.decode().catch(() => {})
      staged = { action, sheet, gate }
      upload(3, sheet)
      upload(4, gate)
      await start
      const finished = new Promise<void>(resolve => { done = resolve })
      await new Promise<void>(resolve => { wanted = resolve })
      await finished
    },
  }
}
