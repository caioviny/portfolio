/**
 * Cabelo em cachos de verdade: cada cacho à vista foi renderizado sozinho e tem o próprio recorte, a própria raiz e a
 * própria mola. O dedo empurra só os que estão embaixo dele; um toque passa e eles voltam, e segurar vai desarrumando
 * devagar, a partir dali. Parado, o desenho é o mesmo da imagem da capa. Quem compõe é lib/desk.ts.
 */
export interface Strands {
  /** Caixa na arte: x, y, largura, altura. */
  box: number[]
  /** Folha dos recortes: largura, altura, pontos por pixel da arte e canto do fundo, que é a cabeça sem esses cachos. */
  sheet: number[]
  /** Do fundo para a frente, 10 números por cacho, em décimos de pixel: raiz, meio, ponta, meia largura e canto na folha. */
  curls: number[]
}

const FIELDS = 11, NODES = 5
/** Grade que diz onde o cabelo saiu do lugar. */
export const GRID = [44, 34]
const REACH = 28 // raio da ponta do mouse, em pixels da arte
const WIDEST = 46 // raio máximo do dedo, para mexer só onde ele encosta
const KICK = 250 // força do peteleco, em pixels por segundo
const HOLD = 0.32 // segundos até o toque virar carinho que desarruma
const MOST = 27 // quanto a ponta pode ficar fora do lugar

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
/** Número fixo por cacho, para cada um ter o seu jeito. */
const seed = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }

export class Hair {
  readonly count: number
  readonly box: number[]
  /** Vértices prontos para desenhar: x, y (na caixa, de 0 a 1), u, v. */
  readonly mesh: Float32Array
  readonly order: Uint16Array
  readonly mask = new Uint8Array(GRID[0] * GRID[1] * 4)
  /** Há cacho fora do lugar para desenhar. */
  on = false
  private data: Strands
  private heat = new Float32Array(GRID[0] * GRID[1])
  /** Ponta e meio de cada cacho: deslocamento e velocidade. */
  private tip: Float32Array
  private mid: Float32Array
  /** Onde a ponta ficou depois de bagunçada. */
  private left: Float32Array
  private reach = REACH
  private hand: { x: number; y: number; dx: number; dy: number; since: number } | null = null
  private time = 0

  constructor(data: Strands) {
    this.data = data
    this.box = data.box
    const n = this.count = data.curls.length / FIELDS
    this.tip = new Float32Array(n * 4); this.mid = new Float32Array(n * 4); this.left = new Float32Array(n * 2)
    // o fundo entra primeiro, como um retângulo a mais no fim da lista de pontos
    const under = n * NODES * 2, [w, h, scale, u, v] = data.sheet
    this.mesh = new Float32Array((under + 4) * 4)
    ;[[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([x, y], k) => this.mesh.set([x, y, (u + x * data.box[2] * scale) / w, (v + y * data.box[3] * scale) / h], (under + k) * 4))
    this.order = new Uint16Array(6 + n * (NODES - 1) * 6)
    this.order.set([0, 1, 2, 2, 1, 3].map(k => under + k))
    for (let i = 0, o = 6; i < n; i++) for (let k = 0; k < NODES - 1; k++) {
      const a = (i * NODES + k) * 2
      for (const v of [a, a + 1, a + 2, a + 2, a + 1, a + 3]) this.order[o++] = v
    }
    this.lay()
  }

  /** Quanto ainda está bagunçado, de 0 a 1. */
  get mess() {
    let sum = 0
    for (let i = 0; i < this.count; i++) sum += Math.min(1, Math.hypot(this.left[i * 2], this.left[i * 2 + 1]) / 4)
    return sum / this.count
  }
  get messy() { return !this.hand && this.on && this.mess > 0.004 }
  get held() { return !!this.hand }

  grab(x: number, y: number, size = 0) {
    const reach = this.reach = clamp(size, REACH, WIDEST)
    this.hand = { x, y, dx: 0, dy: 0, since: 0 }
    this.on = true
    // o toque dá um peteleco: os cachos dali abrem e voltam balançando
    const { curls } = this.data, { tip } = this
    for (let i = 0; i < this.count; i++) {
      const o = i * FIELDS, ex = (curls[o + 2] + curls[o + 4]) / 20 - x, ey = (curls[o + 3] + curls[o + 5]) / 20 - y, d = Math.hypot(ex, ey)
      if (d > reach * 1.6) continue
      const push = KICK * Math.exp(-((d / reach) ** 2) * 1.5) * (0.7 + 0.6 * seed(i, 1)), away = d > 0.5 ? 1 / d : 0
      tip[i * 4 + 2] += ex * away * push; tip[i * 4 + 3] += (ey * away * 0.7 - 0.45) * push
    }
  }
  move(x: number, y: number) {
    const { hand } = this
    if (!hand) return
    hand.dx += x - hand.x; hand.dy += y - hand.y
    hand.x = x; hand.y = y
  }
  release() { this.hand = null }

  /** Pente: os cachos perto deste ponto voltam ao lugar; sem ponto, todos. */
  comb(dt: number, pace: number, x?: number, y?: number, reach = 70) {
    const { curls } = this.data, { left } = this
    for (let i = 0; i < this.count; i++) {
      let near = 1
      if (x !== undefined) { const o = i * FIELDS; near = Math.exp(-(((curls[o + 2] / 10 - x) ** 2 + (curls[o + 3] / 10 - y!) ** 2) / (reach * reach))) }
      const keep = Math.exp(-dt * pace * near)
      left[i * 2] *= keep; left[i * 2 + 1] *= keep
    }
  }

  update(dt: number) {
    if (!this.on) return false
    dt = Math.min(dt, 0.05)
    this.time += dt
    const { hand, tip, mid, left, count, time } = this, { curls } = this.data
    let most = 0
    if (hand) hand.since += dt
    const drag = hand ? Math.hypot(hand.dx, hand.dy) : 0
    // segurando, o carinho cresce devagar em volta do dedo
    const care = hand ? clamp((hand.since - HOLD) / 1.1, 0, 1) : 0, wide = this.reach + 20 * clamp((hand ? hand.since - HOLD : 0) / 2.6, 0, 1)
    const steps = Math.max(1, Math.round(dt * 120)), h = dt / steps
    for (let i = 0; i < count; i++) {
      const o = i * FIELDS, a = i * 4, b = i * 2
      let wishX = left[b], wishY = left[b + 1]
      if (hand) {
        // distância do dedo ao trecho do cacho que mais se mexe
        const cx = (curls[o + 2] + curls[o + 4]) / 20, cy = (curls[o + 3] + curls[o + 5]) / 20, ex = cx - hand.x, ey = cy - hand.y, d = Math.hypot(ex, ey)
        if (d < wide * 1.5) {
          const near = Math.exp(-((d / wide) ** 2) * 1.6), away = d > 0.5 ? 1 / d : 0, soft = 0.7 + 0.6 * seed(i, 1)
          const press = clamp(hand.since / 0.1, 0, 1) * near * soft
          // o dedo abre os cachos para os lados e levanta um pouco
          wishX += ex * away * 5 * press; wishY += (ey * away * 3.6 - 2) * press
          if (care) {
            // cada cacho sai para fora da cabeça, meio para um lado, no seu tempo, e fica onde parou
            const turn = Math.atan2(cy - (this.box[1] + 235), cx - (this.box[0] + 194)) + (seed(i, 2) * 2 - 1) * 1.5 + Math.sin(time * (0.5 + 0.5 * seed(i, 3)) + i) * 0.5
            const go = 27 * care * near * soft * dt
            left[b] += Math.cos(turn) * go; left[b + 1] += Math.sin(turn) * go
            const wig = 2.2 * care * near; wishX += Math.sin(time * 5.2 + i * 1.7) * wig; wishY += Math.cos(time * 4.3 + i * 2.3) * wig * 0.7
          }
          if (drag) { left[b] += hand.dx * 0.24 * near * soft; left[b + 1] += hand.dy * 0.2 * near * soft; tip[a + 2] += hand.dx * 7 * near; tip[a + 3] += hand.dy * 7 * near }
          const far = Math.hypot(left[b], left[b + 1]), cap = Math.min(MOST * soft, 8 + 0.7 * Math.hypot(curls[o + 4] - curls[o], curls[o + 5] - curls[o + 1]) / 10)
          if (far > cap) { left[b] *= cap / far; left[b + 1] *= cap / far }
        }
      }
      const moving = Math.abs(tip[a]) + Math.abs(tip[a + 1]) + Math.abs(tip[a + 2]) * 0.02 + Math.abs(tip[a + 3]) * 0.02 + Math.abs(wishX) + Math.abs(wishY)
      if (moving < 0.02) { tip[a] = tip[a + 1] = tip[a + 2] = tip[a + 3] = mid[a] = mid[a + 1] = mid[a + 2] = mid[a + 3] = 0; continue }
      const stiff = 230 * (0.75 + 0.5 * seed(i, 4)), damp = 9
      for (let s = 0; s < steps; s++) {
        for (let k = 0; k < 2; k++) {
          const wish = k ? wishY : wishX
          tip[a + 2 + k] += ((wish - tip[a + k]) * stiff - tip[a + 2 + k] * damp) * h
          tip[a + k] += tip[a + 2 + k] * h
          // o meio puxa a ponta: ela chega um pouco depois
          mid[a + 2 + k] += ((wish * 0.42 - mid[a + k]) * stiff * 1.9 - mid[a + 2 + k] * damp * 1.3) * h
          mid[a + k] += mid[a + 2 + k] * h
        }
      }
      most = Math.max(most, moving)
    }
    if (hand) hand.dx = hand.dy = 0
    this.lay()
    if (!hand && most < 0.05 && this.stain(dt) < 0.01) { this.on = false; this.left.fill(0) } else if (hand || most >= 0.05) this.stain(dt)
    return true
  }

  /** Onde o cabelo saiu do lugar: ali o desenho troca a imagem parada pelos cachos soltos, com passagem suave. */
  private stain(dt: number) {
    const { heat, mask, tip, count } = this, { curls, box } = this.data, [cols, rows] = GRID, sx = cols / box[2], sy = rows / box[3]
    for (let k = 0; k < heat.length; k++) heat[k] = Math.max(0, heat[k] - dt * 3.5)
    for (let i = 0; i < count; i++) {
      const a = i * 4, go = clamp((Math.abs(tip[a]) + Math.abs(tip[a + 1]) + (Math.abs(tip[a + 2]) + Math.abs(tip[a + 3])) * 0.03 - 0.1) / 0.9, 0, 1)
      if (go < 0.01) continue
      const o = i * FIELDS, w = curls[o + 6] / 10 + 7
      const xs = [curls[o], curls[o + 2], curls[o + 4], curls[o + 4] + tip[a] * 10], ys = [curls[o + 1], curls[o + 3], curls[o + 5], curls[o + 5] + tip[a + 1] * 10]
      const x0 = Math.max(1, Math.floor((Math.min(...xs) / 10 - w - box[0]) * sx)), x1 = Math.min(cols - 2, Math.ceil((Math.max(...xs) / 10 + w - box[0]) * sx) - 1)
      const y0 = Math.max(1, Math.floor((Math.min(...ys) / 10 - w - box[1]) * sy)), y1 = Math.min(rows - 2, Math.ceil((Math.max(...ys) / 10 + w - box[1]) * sy) - 1)
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (heat[y * cols + x] < go) heat[y * cols + x] = Math.min(go, heat[y * cols + x] + dt * 14)
    }
    let most = 0
    for (let k = 0; k < heat.length; k++) { mask[k * 4] = heat[k] * 255; most = Math.max(most, heat[k]) }
    return most
  }

  /** Dobra a fita de cada cacho: raiz presa, meio e ponta onde a mola deixou. */
  private lay() {
    const { mesh, tip, mid, count } = this, { curls, box, sheet } = this.data
    for (let i = 0, v = 0; i < count; i++) {
      const o = i * FIELDS, a = i * 4
      const x0 = curls[o] / 10, y0 = curls[o + 1] / 10, x1 = curls[o + 2] / 10, y1 = curls[o + 3] / 10, x2 = curls[o + 4] / 10, y2 = curls[o + 5] / 10, w = curls[o + 6] / 10
      const long = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1), spare = Math.min(1.5, w / Math.max(2, long))
      for (let k = 0; k < NODES; k++) {
        const t = -spare + (1 + 2 * spare) * (k / (NODES - 1)), s = clamp(t, 0, 1), over = t - s
        // eixo do cacho: passa pela raiz, pelo meio e pela ponta
        const l0 = (1 - s) * (1 - 2 * s), l1 = 4 * s * (1 - s), l2 = s * (2 * s - 1)
        let tx = (4 * s - 3) * x0 + (4 - 8 * s) * x1 + (4 * s - 1) * x2, ty = (4 * s - 3) * y0 + (4 - 8 * s) * y1 + (4 * s - 1) * y2
        const size = Math.hypot(tx, ty)
        if (size < 0.5) { tx = 0; ty = 1 } else { tx /= size; ty /= size }
        const px = l0 * x0 + l1 * x1 + l2 * x2 + tx * over * Math.max(2, long), py = l0 * y0 + l1 * y1 + l2 * y2 + ty * over * Math.max(2, long)
        const g = clamp(0.1 + 0.9 * s, 0, 1), dx = l1 * mid[a] + g * g * tip[a] * (1 - l1 * 0.4), dy = l1 * mid[a + 1] * 0.6 + g * g * tip[a + 1] * (1 - l1 * 0.4)
        for (let side = -1; side <= 1; side += 2) {
          const x = px - ty * w * side, y = py + tx * w * side
          mesh[v++] = (x + dx - box[0]) / box[2]; mesh[v++] = (y + dy - box[1]) / box[3]
          mesh[v++] = (curls[o + 9] + (x - curls[o + 7] / 10) * sheet[2]) / sheet[0]; mesh[v++] = (curls[o + 10] + (y - curls[o + 8] / 10) * sheet[2]) / sheet[1]
        }
      }
    }
  }
}

const VERTEX = 'attribute vec2 at; attribute vec2 from; varying vec2 v; void main() { v = from; gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }'
const FRAGMENT = 'precision mediump float; varying vec2 v; uniform sampler2D sheet; void main() { gl_FragColor = texture2D(sheet, v); }'

/** Desenha os cachos, do fundo para a frente, em uma textura do tamanho da caixa deles. */
export class HairPass {
  private gl: WebGLRenderingContext
  private program: WebGLProgram
  private vertices: WebGLBuffer | null
  private indices: WebGLBuffer | null
  private target: WebGLFramebuffer | null
  private size: number[]

  /** `into`: textura que recebe o desenho; as duas já criadas, cada uma na sua unidade. */
  constructor(gl: WebGLRenderingContext, hair: Hair, into: { unit: number; texture: WebGLTexture }, scale: number) {
    this.gl = gl
    this.size = [Math.round(hair.box[2] * scale), Math.round(hair.box[3] * scale)]
    const program = this.program = gl.createProgram()!
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.bindAttribLocation(program, 0, 'at')
    gl.bindAttribLocation(program, 1, 'from')
    gl.linkProgram(program)
    this.vertices = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices)
    gl.bufferData(gl.ARRAY_BUFFER, hair.mesh.byteLength, gl.DYNAMIC_DRAW)
    this.indices = gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, hair.order, gl.STATIC_DRAW)
    gl.activeTexture(gl.TEXTURE0 + into.unit)
    gl.bindTexture(gl.TEXTURE_2D, into.texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.size[0], this.size[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    this.target = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, into.texture, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  /** `back`: devolve à placa o programa e os vértices do desenho principal. */
  draw(hair: Hair, sheetUnit: number, back: () => void) {
    const { gl } = this
    gl.useProgram(this.program)
    gl.uniform1i(gl.getUniformLocation(this.program, 'sheet'), sheetUnit)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target)
    gl.viewport(0, 0, this.size[0], this.size[1])
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, hair.mesh)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0)
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8)
    gl.drawElements(gl.TRIANGLES, hair.order.length, gl.UNSIGNED_SHORT, 0)
    gl.disableVertexAttribArray(1)
    gl.disable(gl.BLEND)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    back()
  }
}
