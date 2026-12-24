/**
 * Fim da Experiência: um caminho que segue até o horizonte e ainda está sendo montado.
 * Perto de quem corre as peças já estão firmes; lá na frente elas chegam pelo ar e se encaixam, sem nunca terminar.
 * Usa a mesma câmera do piso (lib/ground.ts).
 */
import type { Rgb } from './ground'

const EYE = 1.12
const DIST = 7.09
const ROWS = 27
const LANES = [-1, 0, 1]
const FLOOR_END = 2 // depois disso não há piso para receber sombra

type V3 = [number, number, number]
interface Tile {
  row: number; lane: number; x: number; z: number; angle: number; length: number; far: number
  /** sorteios fixos da peça */
  seed: number; spin: V3; rise: number; wide: number; tall: number; tone: Rgb; push: number
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = (t: number) => { const c = clamp(t); return c * c * (3 - 2 * c) }
/** Pousa passando um pouco do ponto, como peça que encaixa. */
const land = (t: number) => { const c = clamp(t) - 1; return 1 + 2.3 * c * c * c + 1.3 * c * c }

/** Posição ao longo do caminho: a curva é pensada na tela e convertida para o chão. */
const along = (t: number) => {
  const k = 0.985 * (1 - t) ** 1.25 + 0.105
  return { x: (1.03 + 0.457 * Math.sin(t * 4.4 + 0.1) * (1 - 0.25 * t) + 0.396 * t * t) / k, z: DIST / k - DIST }
}

const WHITE: Rgb = [255, 255, 255], MINT: Rgb = [222, 243, 236], GREEN: Rgb = [19, 128, 113]
const LIGHT: V3 = [0.33, 0.82, -0.47]

const random = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 } })()
const TILES: Tile[] = []
for (let row = ROWS - 1; row >= 0; row--) {
  const a = along(row / ROWS), b = along((row + 1) / ROWS)
  const angle = Math.atan2(b.z - a.z, b.x - a.x) - Math.PI / 2
  const far = clamp((row / ROWS - 0.46) / 0.54)
  for (const lane of LANES) {
    TILES.push({
      row, lane, angle, far,
      x: (a.x + b.x) / 2 + Math.cos(angle) * lane * 0.37, z: (a.z + b.z) / 2 + Math.sin(angle) * lane * 0.37,
      length: Math.hypot(b.x - a.x, b.z - a.z) * (0.93 - 0.2 * far),
      seed: random(), spin: [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1], rise: 0.5 + random() * 0.7,
      wide: 0.335, tall: lane ? 0.07 : 0.1,
      tone: lane === 0 && row % 2 === 0 ? GREEN : (row + lane) % 2 ? WHITE : MINT, push: 0,
    })
  }
}

// cantos da peça e faces (com a normal), no espaço dela
const CORNERS: V3[] = [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]
const FACES: [number[], V3][] = [
  [[0, 3, 2, 1], [0, -1, 0]], [[3, 7, 6, 2], [0, 0, 1]], [[0, 4, 7, 3], [-1, 0, 0]], [[1, 2, 6, 5], [1, 0, 0]], [[0, 1, 5, 4], [0, 0, -1]], [[4, 5, 6, 7], [0, 1, 0]],
]

export class Path {
  draw(ctx: CanvasRenderingContext2D, o: {
    width: number; height: number
    /** onde o caminho começa, em pixels, e a linha do chão */
    originX: number; footY: number; unit: number
    /** tamanho relativo (menor no celular) */ size: number
    /** 0 a 1: quanto já se montou, conforme a chegada */ built: number
    now: number; dt: number; sky: Rgb; pointer: { x: number; y: number } | null; still: boolean
  }) {
    const { originX, footY, unit, size, now } = o
    ctx.clearRect(0, 0, o.width, o.height)
    ctx.lineJoin = 'round'
    const front = o.built * (ROWS + 7)

    for (const tile of TILES) {
      const arrived = (front - tile.row) / 7
      if (arrived <= 0) continue
      // as peças do fim repetem a chegada para sempre, cada uma no seu tempo
      let settle = land(arrived), alpha = ease(arrived * 2.2)
      if (tile.far > 0 && !o.still) {
        const span = 9 + tile.seed * 7
        const t = ((now + tile.seed * 97) % span) / span
        const loose = tile.far * (0.45 + 0.55 * Math.abs(tile.spin[0]))
        const cycle = t < 0.3 ? land(t / 0.3) : 1
        settle = Math.min(settle, 1 - loose * (1 - cycle * (1 - tile.far * 0.42)))
        alpha *= Math.min(ease(t / 0.1), 1 - ease((t - 0.92) / 0.08) * clamp(tile.far * 3))
      } else if (tile.far > 0) settle = Math.min(settle, 1 - tile.far * 0.6 * tile.seed)
      if (alpha < 0.02) continue

      const depth = DIST / (DIST + tile.z)
      const air = 1 - settle
      const drift = o.still ? 0 : Math.sin(now * 0.9 + tile.seed * 20) * 0.02 * tile.far / depth
      const sx = originX + tile.x * size * depth * unit
      const ground = footY - (EYE - EYE * depth) * unit
      // a peça sob o ponteiro cede; as vizinhas sobem um pouco
      let target = 0
      if (o.pointer) {
        const reach = 95 * Math.max(0.35, depth) * size
        const d = Math.hypot(sx - o.pointer.x, (ground - o.pointer.y) * 1.7) / reach
        target = d < 2.6 ? 0.17 * Math.exp(-((d - 0.95) ** 2) / 0.22) - 0.045 * Math.exp(-(d * d) / 0.16) : 0
      }
      tile.push += (target - tile.push) * (1 - Math.exp(-o.dt * 11))
      const y0 = (air * tile.rise * (0.42 / Math.max(0.16, depth)) + tile.push / Math.max(0.45, depth) + drift) * size + 0.012

      const tilt = air * 1.25 * (1 - 0.72 * tile.far) // as de longe são compridas: giram menos
      const [ax, ay, az] = [tile.spin[0] * tilt + tile.push * 0.7 * tile.lane, tile.spin[1] * tilt - tile.angle, tile.spin[2] * tilt]
      const [cx, sxn, cy, syn, cz, szn] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)]
      const turn = ([x, y, z]: V3): V3 => {
        const y1 = y * cx - z * sxn, z1 = y * sxn + z * cx
        const x2 = x * cz - y1 * szn, y2 = x * szn + y1 * cz
        return [x2 * cy + z1 * syn, y2, -x2 * syn + z1 * cy]
      }
      const half: V3 = [tile.wide / 2, tile.tall, tile.length / 2]
      const points = CORNERS.map(c => {
        const [x, y, z] = turn([c[0] * half[0], c[1] * half[1], c[2] * half[2]])
        const s = DIST / (DIST + tile.z + z)
        return { x: originX + (tile.x + x) * size * s * unit, y: footY - (EYE - (EYE - y0 - y * size) * s) * unit, wx: tile.x + x, wy: y0 + y * size, wz: tile.z + z }
      })

      if (tile.z < FLOOR_END) {
        // sombra no piso, para o lado oposto ao sol
        ctx.fillStyle = `rgb(6 48 43 / ${(0.2 * alpha) / (1 + y0 * 5)})`
        ctx.beginPath()
        for (const i of [0, 1, 2, 3]) {
          const p = points[i], s = DIST / (DIST + p.wz + 0.02)
          const x = originX + (p.wx * size - 0.05 - p.wy * 0.42) * s * unit, y = footY - (EYE - EYE * s) * unit
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y)
        }
        ctx.fill()
      }

      ctx.globalAlpha = alpha
      const haze = clamp(tile.z / 60) * 0.55
      for (const [corners, normal] of FACES) {
        const [a, b, c] = corners.map(i => points[i])
        if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) >= 0) continue // de costas para a câmera
        const n = turn(normal)
        const light = 0.62 + 0.4 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2])
        const colour = `rgb(${tile.tone.map((v, k) => Math.round((Math.min(255, v * light + (1 - light) * 10 * k)) * (1 - haze) + o.sky[k] * haze)).join(' ')})`
        ctx.fillStyle = ctx.strokeStyle = colour
        ctx.lineWidth = Math.max(0.6, 0.012 * unit * depth)
        ctx.beginPath()
        corners.forEach((i, k) => { if (k) ctx.lineTo(points[i].x, points[i].y); else ctx.moveTo(points[i].x, points[i].y) })
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    }
  }
}
