/**
 * Caio à mesa: uma imagem nítida que respira e balança de leve, com as mãos em camadas próprias, que andam pelo
 * teclado, e as pálpebras fechando em três passos para piscar. Tudo composto na placa de vídeo.
 */
import { Typist, type Pose } from './typing'
import { MouseHand } from './mouse'

export const ART = { width: 2400, height: 1350, hair: 308, desk: 1066 }
// Recortes dentro da arte, em pixels: x, y, largura, altura.
const BOARD = [940, 1060, 480, 216] // teclado e mãos em descanso, com 2,5 vezes mais pontos que o resto da arte
const LEFT = [1224, 1062, 184, 162] // mão esquerda dele (à direita de quem vê)
const RIGHT = [988, 1062, 184, 162]
const FRONT = [872, 872, 680, 404] // onde os antebraços se mexem: o fundo sem eles e o recorte das mangas
/** Cotovelo e punho de cada braço: do cotovelo, parado, ao punho, que acompanha a mão. */
const LEFT_ARM = [1479.2, 1034.3, 1344.4, 1133]
const RIGHT_ARM = [923.8, 1038.2, 1056.2, 1136.6]
const EYES = [1032, 405, 336, 180]
const MOUTH = [1032, 445, 336, 200]
/** Olhar: 7 direções na horizontal (graus) por 4 na vertical, já renderizadas; entre uma e outra, mistura as vizinhas. */
const LOOK = [1092, 446, 220, 68]
const YAW = 15, UP = 6, DOWN = 14
const TILES = [8, 6]

/**
 * Ações que ele faz de tempos em tempos. Cada uma tem uma folha de quadros (só do que se mexe) e uma máscara
 * que diz onde ela vale; no resto continua a imagem nítida da mesa. `play` é a lista de [quadro, duração em ms].
 */
export interface Action { sheet: string; gate: string; box: number[]; cols: number; rows: number; play: [number, number][]; head?: HeadPath }

const range = (from: number, to: number) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from + i * Math.sign(to - from || 1))
const beat = (frames: number[], ms: number) => frames.map((frame): [number, number] => [frame, ms])

export const PLAY = {
  wave: [...beat(range(0, 7), 62), ...beat([...range(8, 15), ...range(14, 8), ...range(9, 15), ...range(14, 8)], 58), ...beat(range(7, 0), 66)],
  /** No mouse quem escolhe os quadros é lib/mouse.ts. */
  mouse: [] as [number, number][],
  coffee: [...beat(range(0, 8), 78), [8, 160] as [number, number], ...beat(range(9, 18), 76), ...beat(range(19, 23), 110), [23, 900] as [number, number], ...beat(range(22, 19), 110), ...beat(range(18, 8), 76), [8, 140] as [number, number], ...beat(range(7, 0), 78)],
  tap: [...beat(range(0, 6), 46), [7, 150] as [number, number], ...beat(range(6, 0), 58)],
  think: [...beat(range(0, 9), 88), ...beat([...range(10, 17), ...range(16, 10), ...range(11, 17)], 150), ...beat(range(9, 0), 84)],
}

const VERTEX = 'attribute vec2 a; varying vec2 v; void main() { v = vec2(a.x * 0.5 + 0.5, 0.5 - a.y * 0.5); gl_Position = vec4(a, 0.0, 1.0); }'
const vec4 = (r: number[]) => `vec4(${r.map(n => n.toFixed(1)).join(', ')})`
const FRAGMENT = `
precision highp float;
varying vec2 v;
uniform sampler2D plate, board, eyes, action, gate, mouth, look, left, right, bare, sleeves;
uniform vec2 gaze, sway;
uniform vec3 crown;
uniform vec2 mood;
uniform vec4 box, cell;
uniform float acting;
uniform vec4 view;
uniform vec2 texel;
uniform vec2 grain;
uniform vec3 leftHand, rightHand; // quadro da folha e deslocamento
uniform float time, lid, fade, fine, layers;
const vec2 ART = vec2(${ART.width}.0, ${ART.height}.0);
const vec4 B = ${vec4(BOARD)};
const vec4 HL = ${vec4(LEFT)};
const vec4 HR = ${vec4(RIGHT)};
const vec4 FR = ${vec4(FRONT)};
const vec4 AL = ${vec4(LEFT_ARM)};
const vec4 AR = ${vec4(RIGHT_ARM)};
const vec2 T = vec2(${TILES[0]}.0, ${TILES[1]}.0);
const vec4 E = ${vec4(EYES)};
const vec4 M = ${vec4(MOUTH)};
const vec4 L = ${vec4(LOOK)};

vec4 glance(vec2 cell, vec2 m) {
  cell = clamp(cell, vec2(0.0), vec2(6.0, 3.0));
  return texture2D(look, (cell + clamp(m, 0.012, 0.988)) / vec2(7.0, 4.0));
}
/** Cabelo solto: só a parte de fora da cabeça ondula, e a raiz fica presa. O centro acompanha a cabeça em cada quadro. */
vec2 hair(vec2 p) {
  float c = cos(crown.z), s = sin(crown.z);
  vec2 q = p - crown.xy;
  q = vec2(c * q.x + s * q.y, c * q.y - s * q.x);
  float r = length((q - vec2(0.0, -44.0)) / vec2(106.0, 124.0));
  float w = smoothstep(0.66, 1.06, r) * (1.0 - smoothstep(1.3, 1.65, r)) * (1.0 - smoothstep(-34.0, 6.0, q.y));
  float lock = exp(-pow((q.x + 41.0) / 13.0, 2.0)) * smoothstep(-92.0, -52.0, q.y) * (1.0 - smoothstep(-46.0, -36.0, q.y));
  if (w + lock < 0.004) return vec2(0.0);
  float gust = 0.62 + 0.38 * sin(time * 0.47) * sin(time * 0.81 + 1.3);
  vec2 d = vec2(
    0.62 * sin(time * 1.55 + q.y * 0.036 + q.x * 0.014) + 0.38 * sin(time * 2.7 + q.x * 0.075 - q.y * 0.055),
    0.55 * sin(time * 1.9 + q.x * 0.052 + 0.8)) * 2.6 * gust * w;
  d += sway * w;
  d.x += lock * (1.9 * gust * sin(time * 1.25 + 0.6) + sway.x * 0.6);
  return vec2(c * d.x - s * d.y, s * d.x + c * d.y);
}

// Catmull-Rom em 9 leituras: quando a tela tem mais pontos que a arte, o detalhe amplia sem borrar.
vec4 crisp(sampler2D from, vec2 p, vec2 size) {
  if (fine < 0.5) return texture2D(from, p);
  vec2 q = p * size, c = floor(q - 0.5) + 0.5, f = q - c;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w = w1 + w2;
  vec2 a = (c - 1.0) / size, m = (c + w2 / w) / size, z = (c + 2.0) / size;
  vec4 o = texture2D(from, m) * w.x * w.y
    + texture2D(from, vec2(a.x, m.y)) * w0.x * w.y + texture2D(from, vec2(z.x, m.y)) * w3.x * w.y
    + texture2D(from, vec2(m.x, a.y)) * w.x * w0.y + texture2D(from, vec2(m.x, z.y)) * w.x * w3.y
    + texture2D(from, a) * w0.x * w0.y + texture2D(from, vec2(z.x, a.y)) * w3.x * w0.y
    + texture2D(from, vec2(a.x, z.y)) * w0.x * w3.y + texture2D(from, z) * w3.x * w3.y;
  o = clamp(o, 0.0, 1.0);
  return vec4(min(o.rgb, o.a), o.a);
}
bool inside(vec2 k) { return k.x > 0.0 && k.y > 0.0 && k.x < 1.0 && k.y < 1.0; }
/** A imagem parada, com o teclado e as mãos em descanso mais nítidos. */
vec4 still0(vec2 p) {
  vec4 c = crisp(plate, p / ART, ART);
  vec2 k = (p - B.xy) / B.zw;
  if (inside(k)) { vec4 l = texture2D(board, k); c = c * (1.0 - l.a) + l; }
  return c;
}
/** Braço em camadas: a manga estica do cotovelo ao punho, e a mão (com a sombra dela) entra por cima. */
vec4 arm(vec4 c, vec2 p, vec4 bones, vec3 hand, vec4 box, sampler2D sheet) {
  vec2 axis = bones.zw - bones.xy;
  vec2 q = p - hand.yz * smoothstep(0.0, 1.0, dot(p - bones.xy, axis) / dot(axis, axis));
  float m = texture2D(sleeves, (q - FR.xy) / FR.zw).r;
  if (m > 0.004 && (q.x > 1200.0) == (bones.x > 1200.0)) c = c * (1.0 - m) + still0(q) * m;
  vec2 k = (p - hand.yz - box.xy) / box.zw;
  if (inside(k)) {
    vec4 l = texture2D(sheet, (vec2(mod(hand.x, T.x), floor(hand.x / T.x)) + clamp(k, 0.003, 0.997)) / T);
    c = c * (1.0 - l.a) + l;
  }
  return c;
}

vec4 still(vec2 p) {
  vec2 k = (p - FR.xy) / FR.zw;
  if (layers > 0.5 && inside(k)) {
    vec4 l = texture2D(bare, k);
    return arm(arm(l, p, AR, rightHand, HR, right), p, AL, leftHand, HL, left);
  }
  vec4 c = still0(p);
  if (p.y > B.y) return c;
  vec2 m = (p - M.xy) / M.zw;
  if (mood.y > 0.004 && m.x > 0.0 && m.y > 0.0 && m.x < 1.0 && m.y < 1.0) {
    vec4 l = texture2D(mouth, vec2(m.x, (mood.x + m.y) / 4.0)) * mood.y;
    c = c * (1.0 - l.a) + l;
  }
  vec2 g = (p - L.xy) / L.zw;
  if (g.x > 0.0 && g.y > 0.0 && g.x < 1.0 && g.y < 1.0) {
    vec2 at = floor(gaze), f = gaze - at;
    vec4 l = mix(mix(glance(at, g), glance(at + vec2(1.0, 0.0), g), f.x), mix(glance(at + vec2(0.0, 1.0), g), glance(at + 1.0, g), f.x), f.y);
    c = c * (1.0 - l.a) + l;
  }
  vec2 e = (p - E.xy) / E.zw;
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
  p -= hair(p);

  vec4 c = still(p);
  if (acting > 0.5) {
    vec2 b = (p - box.xy) / box.zw;
    if (b.x > 0.0 && b.y > 0.0 && b.x < 1.0 && b.y < 1.0) {
      vec2 at = (cell.xy + clamp(b, 0.003, 0.997)) * cell.zw;
      c = mix(c, crisp(action, at, grain), texture2D(gate, at).r);
    }
  }
  return c;
}
// No celular a mesa segue até o fim da tela: a borda de baixo da imagem se dissolve na cor da mesa.
vec4 take(vec2 u) { return art(u) * (1.0 - fade * smoothstep(0.940, 0.997, u.y)); }

void main() {
  vec2 u = view.xy + v * view.zw, o = texel * 0.25;
  if (fine > 0.5) gl_FragColor = take(u);
  else gl_FragColor = 0.25 * (take(u - o) + take(u + o) + take(u + vec2(o.x, -o.y)) + take(u + vec2(-o.x, o.y)));
}`

const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image()
  image.onload = () => resolve(image)
  image.onerror = reject
  image.src = src
})

export interface DeskView { x: number; y: number; width: number; height: number }

/** Pisca a cada 4,7 s, às vezes duas vezes: 0 aberto, 1 a meio caminho, 2 quase fechado, 3 fechado. */
const LIDS = [[0.03, 1], [0.06, 2], [0.13, 3], [0.17, 2], [0.215, 1]]
function lidAt(time: number) {
  const since = time % 4.7
  const again = time % 9.4 > 4.7 ? since - 0.33 : -1
  const at = again >= 0 ? again : since
  return LIDS.find(([end]) => at < end)?.[1] ?? 0
}

/** Micro expressões: meio sorriso, sorriso de canto, lábios apertados e boca entreaberta. Entram e saem devagar. */
const MOODS = [0, 3, 1, 2, 0, 1, 3, 2]
const ease = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
function moodAt(time: number) {
  const at = time % 5.3
  return { row: MOODS[Math.floor(time / 5.3) % MOODS.length], amount: ease(0.7, 1.15, at) * (1 - ease(3, 3.7, at)) }
}

/** Para onde ele olha enquanto trabalha: [horizontal, vertical, segundos]. Quase sempre para quem está na página. */
const GLANCES: [number, number, number][] = [
  [0, 0, 2.6], [1, -13, 1], [0, 0, 1.9], [13, -8, 1.2], [0, 0, 2.3], [-4, -12, 0.8], [-13, -8, 1], [0, 0, 2.8], [5, 4, 0.7], [0, 0, 1.5], [2, -13, 1.1],
]
/** Usando o mouse, os olhos ficam na tela ao lado e voltam de vez em quando. */
const SCREEN: typeof GLANCES = [[14, -7, 2.2], [11, -10, 0.9], [15, -5, 1.6], [0, 0, 1.2], [14, -9, 1.9], [4, -13, 0.7]]
function glanceAt(time: number, list = GLANCES) {
  let at = time % list.reduce((sum, [, , s]) => sum + s, 0)
  const [yaw, pitch] = list.find(([, , s]) => (at -= s) < 0) ?? list[0]
  // o olho nunca fica totalmente parado: pequenos ajustes a cada meio segundo, mais ou menos
  const step = Math.floor(time * 1.7)
  return [yaw + 1.1 * Math.sin(step * 12.9), pitch + 0.7 * Math.sin(step * 7.3)]
}

/** Posição da cabeça (x, y, inclinação) na capa parada e em cada quadro das ações. */
export type HeadPath = number[][]

interface Media { action: Action; sheet: HTMLImageElement; gate: HTMLImageElement }
interface Run { play: Action['play']; since: number; speed: number; cue: number; onCue?: () => void; done: () => void }

export async function createDesk(
  canvas: HTMLCanvasElement,
  sources: { plate: string; board: string; left: string; right: string; bare: string; sleeves: string; eyes: string; mouth: string; look: string; head: number[] },
  cancelled = () => false,
) {
  const [plate, board, eyes, mouth, look] = await Promise.all([sources.plate, sources.board, sources.eyes, sources.mouth, sources.look].map(load))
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
      browse: (_action: Action, _start: Promise<unknown>) => new Promise<void>(() => {}),
      prepare: (_action: Action) => {},
      tap: (_action: Action, onTouch: () => void) => onTouch(),
    }
  }

  const uniforms: Record<string, WebGLUniformLocation | null> = {}
  const textures: WebGLTexture[] = []
  // Ação carregada na placa de vídeo (uma por vez, para não pesar no celular) e o quadro atual dela.
  let staged: Media | null = null
  let frame = -1
  // As camadas das mãos (duas folhas, fundo e mangas) chegam depois da primeira imagem; até lá elas descansam no teclado.
  let hands: HTMLImageElement[] = []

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
    for (const name of ['view', 'texel', 'time', 'lid', 'leftHand', 'rightHand', 'layers', 'grain', 'fine', 'fade', 'box', 'cell', 'acting', 'mood', 'gaze', 'sway', 'crown']) uniforms[name] = gl.getUniformLocation(program, name)
    ;['plate', 'board', 'eyes', 'action', 'gate', 'mouth', 'look', 'left', 'right', 'bare', 'sleeves'].forEach((name, unit) => {
      textures[unit] = gl.createTexture()!
      gl.uniform1i(gl.getUniformLocation(program, name), unit)
    })
    ;[plate, board, eyes].forEach((image, unit) => upload(unit, image))
    upload(5, mouth)
    upload(6, look)
    hands.forEach((image, i) => upload(7 + i, image))
    if (staged) { upload(3, staged.sheet); upload(4, staged.gate) }
  }
  setup()
  Promise.all([sources.left, sources.right, sources.bare, sources.sleeves].map(load)).then(images => {
    if (cancelled()) return
    hands = images
    hands.forEach((image, i) => upload(7 + i, image))
  }, () => {})
  canvas.addEventListener('webglcontextlost', e => e.preventDefault())
  canvas.addEventListener('webglcontextrestored', setup)

  const media = new Map<Action, Promise<Media>>()
  const fetchMedia = async (action: Action): Promise<Media> => {
    const [sheet, gate] = await Promise.all([load(action.sheet), load(action.gate)])
    await sheet.decode().catch(() => {})
    return { action, sheet, gate }
  }
  const stage = (next: Media) => {
    if (staged === next) return
    staged = next
    upload(3, next.sheet)
    upload(4, next.gate)
  }

  // Quem sorteia as teclas: descansa antes e durante uma ação e recomeça quando ela devolve as mãos.
  const typist = new Typist()
  const mouse = new MouseHand()
  let poses: Pose[] = []
  let clock = 0
  let run: Run | null = null
  /** Usando o mouse: até `solo` a outra mão digita; depois descansa, e em `end` ele volta ao teclado. */
  let errand: { solo: number; end: number; done: () => void } | null = null
  /** Próxima ação da rotina, já na placa, esperando as mãos voltarem ao descanso (para o mouse, só a esquerda). */
  let next: { media: Media; mouse: boolean; begin: () => void } | null = null
  let tapping = false
  /** Avisa o clique de que os dedos já soltaram as teclas. */
  let settled: (() => void) | undefined
  const mood = { row: 0, amount: 0 }
  const gaze = { yaw: 0, pitch: 0 }
  // O cabelo chega um pouco depois da cabeça e volta como uma mola.
  const lag = { x: sources.head[0], y: sources.head[1], vx: 0, vy: 0 }

  const start = (action: Action, cue = -1, onCue?: () => void) => new Promise<void>(done => {
    run = { play: action.play, since: clock, speed: 1, cue, onCue, done }
  })
  /** Encurta a ação em curso: vai para o trecho de volta que passa pelo quadro atual, mais rápido. */
  const hurry = () => {
    if (!run) return
    let back = run.play.length - 1
    while (back > 0 && run.play[back][0] !== frame) back--
    run.speed = 3.2
    run.since = clock - run.play.slice(0, back).reduce((sum, [, ms]) => sum + ms, 0) / 1000 / run.speed
  }

  return {
    /** `watch`: ponto da arte que ele acompanha com os olhos (o cursor), quando houver. */
    render(view: DeskView, time: number, tall = false, watch: { x: number; y: number } | null = null) {
      const dt = Math.min(0.1, Math.max(0, time - clock))
      clock = time
      if (!run) {
        frame = -1
        if (errand) {
          if (time < errand.solo && !tapping) typist.solo()
          else typist.rest(tapping)
          if (time >= errand.end) mouse.leave(time)
          frame = mouse.at(time)
          if (frame < 0) { const { done } = errand; errand = null; done() }
        } else if (next && !tapping) {
          if (next.mouse) typist.solo()
          else typist.rest()
        } else if (!tapping) typist.resume(time)
        if (hands.length) poses = typist.at(time)
        // A ação parte das mãos em descanso: espera o último toque terminar.
        if (typist.idle && settled) { settled(); settled = undefined }
        if (next && !tapping && !errand && (next.mouse ? typist.leftFree : typist.idle)) { const { begin } = next; next = null; begin() }
      }
      if (run) {
        let left = (time - run.since) * 1000 * run.speed
        const at = run.play.findIndex(([, ms]) => (left -= ms) < 0)
        frame = at < 0 ? -1 : run.play[at][0]
        if (run.onCue && (at < 0 || at >= run.cue)) { run.onCue(); run.onCue = undefined }
        if (at < 0) { const { done } = run; run = null; done() }
      }
      const wish = moodAt(time)
      if (mood.amount < 0.02) mood.row = wish.row
      const target = run || tapping || mood.row !== wish.row ? 0 : wish.amount
      mood.amount += (target - mood.amount) * Math.min(1, dt * 11)

      const still = sources.head
      const pose = frame >= 0 ? staged?.action.head?.[frame] ?? still : still
      const angle = (px: number, reach: number) => Math.atan2(px / 1057, reach) * 57.3
      const [yaw, pitch] = run || tapping ? [0, 0] : watch ? [angle(watch.x - still[0], 0.75), -angle(watch.y - still[1], 0.75)] : glanceAt(time, errand ? SCREEN : undefined)
      const jump = 1 - Math.exp(-dt * (watch ? 16 : 42)) // olhada rápida, como a de verdade
      gaze.yaw += (Math.max(-YAW, Math.min(YAW, yaw)) - gaze.yaw) * jump
      gaze.pitch += (Math.max(-DOWN, Math.min(UP, pitch)) - gaze.pitch) * jump
      for (let left = dt; left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        lag.vx += ((pose[0] - lag.x) * 210 - lag.vx * 13) * h
        lag.vy += ((pose[1] - lag.y) * 210 - lag.vy * 13) * h
        lag.x += lag.vx * h
        lag.y += lag.vy * h
      }
      const swing = (v: number) => 6 * Math.tanh(v / 12)

      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform4f(uniforms.view, view.x, view.y, view.width, view.height)
      gl.uniform2f(uniforms.texel, view.width / canvas.width, view.height / canvas.height)
      gl.uniform1f(uniforms.time, time)
      gl.uniform1f(uniforms.layers, poses.length ? 1 : 0)
      if (poses.length) {
        const [l, r] = poses
        gl.uniform3f(uniforms.leftHand, l.frame, l.x, l.y)
        gl.uniform3f(uniforms.rightHand, r.frame, r.x, r.y)
      }
      gl.uniform1f(uniforms.fine, (view.width / canvas.width) * ART.width < 0.85 ? 1 : 0)
      gl.uniform1f(uniforms.fade, tall ? 1 : 0)
      gl.uniform2f(uniforms.mood, mood.row, mood.amount)
      gl.uniform2f(uniforms.gaze, (gaze.yaw + YAW) / 5, gaze.pitch >= 0 ? 1 - gaze.pitch / UP : 1 - gaze.pitch / 7)
      gl.uniform2f(uniforms.sway, swing(lag.x - pose[0]), swing(lag.y - pose[1]))
      gl.uniform3f(uniforms.crown, pose[0], pose[1], pose[2])
      gl.uniform1f(uniforms.acting, frame >= 0 ? 1 : 0)
      if (frame >= 0 && staged) {
        const { box, cols, rows } = staged.action
        gl.uniform4f(uniforms.box, box[0], box[1], box[2], box[3])
        gl.uniform4f(uniforms.cell, frame % cols, Math.floor(frame / cols), 1 / cols, 1 / rows)
        gl.uniform2f(uniforms.grain, staged.sheet.naturalWidth, staged.sheet.naturalHeight)
      }
      gl.uniform1f(uniforms.lid, !run && time > 1 ? lidAt(time) : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    /** Carrega a ação, espera a hora de `ready` e a executa na próxima passagem da digitação pela pose inicial. */
    async perform(action: Action, ready: Promise<unknown>) {
      const loaded = await fetchMedia(action)
      if (!run && !tapping) stage(loaded)
      await ready
      await new Promise<void>(begin => { next = { media: loaded, mouse: false, begin } })
      stage(loaded)
      await start(action)
    },
    /** Vai ao mouse: `mix` segundos com a outra mão digitando, depois `alone` segundos só no mouse. */
    async browse(action: Action, ready: Promise<unknown>, mix = 5.5, alone = 6) {
      const loaded = await fetchMedia(action)
      if (!run && !tapping) stage(loaded)
      await ready
      await new Promise<void>(begin => { next = { media: loaded, mouse: true, begin } })
      stage(loaded)
      await new Promise<void>(done => {
        errand = { solo: clock + mix, end: clock + mix + alone, done }
        mouse.start(clock)
      })
    },
    /** Deixa a ação carregada para responder na hora. */
    prepare(action: Action) {
      if (!media.has(action)) media.set(action, fetchMedia(action))
    },
    /** Responde a um clique: larga o que estiver fazendo, estica o braço e chama `onTouch` quando o dedo encosta. */
    async tap(action: Action, onTouch: () => void) {
      this.prepare(action)
      const loaded = await Promise.race([media.get(action)!.catch(() => null), new Promise<null>(late => setTimeout(late, 250, null))])
      if (!loaded || tapping) return onTouch()
      tapping = true
      if (run) {
        const { done } = run
        const free = new Promise<void>(resolve => { run!.done = () => { done(); resolve() } })
        hurry()
        await free
      }
      typist.rest(true)
      if (errand) {
        const { done } = errand
        const free = new Promise<void>(resolve => { errand!.done = () => { done(); resolve() } })
        mouse.leave(clock, 2.6)
        await free
      }
      if (!typist.idle) await new Promise<void>(free => { settled = free })
      stage(loaded)
      await start(action, action.play.findIndex(([n]) => n === 7), onTouch)
      if (next) stage(next.media)
      tapping = false
    },
  }
}
