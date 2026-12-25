/**
 * Piso 3D da caminhada: blocos de relevo (como as células de um mapa de elevação) em perspectiva.
 * Cada pisada afunda os blocos sob o pé e solta uma onda que corre pelo chão.
 * A câmera é a mesma do render do personagem, para os dois dividirem o mesmo espaço.
 */
const EYE = 1.12 // altura da câmera, em metros
const DIST = 7.09 // distância da câmera até quem anda
const CELL = 0.34
const FAR = 2.0
const NEAR = -2.9
const WAVE_SPEED = 2.7

export type Rgb = [number, number, number]
interface Step { x: number; z: number; at: number; force: number }
interface Dust { x: number; y: number; z: number; vx: number; vy: number; r: number; life: number }

const css = (c: Rgb, k = 1, w = 0) =>
  `rgb(${c.map(v => Math.max(0, Math.min(255, Math.round(v * k + 255 * w)))).join(' ')})`
const blend = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

export class Ground {
  private steps: Step[] = []
  private dust: Dust[] = []

  /** Registra uma pisada na posição `x` (metros, no mundo). */
  step(x: number, z: number, now: number, force = 1, direction = 1) {
    this.steps.push({ x, z, at: now, force })
    if (this.steps.length > 7) this.steps.shift()
    for (let i = 0; i < 3; i++) {
      this.dust.push({
        x: x - direction * 0.04 + (Math.random() - 0.5) * 0.16, y: 0.02, z: z - 0.06 - Math.random() * 0.12,
        vx: -direction * (0.12 + Math.random() * 0.4), vy: 0.22 + Math.random() * 0.45,
        r: 0.008 + Math.random() * 0.02, life: 1,
      })
    }
  }

  private lift(x: number, z: number, now: number, still: boolean) {
    // longe da trilha o terreno sobe em degraus; na trilha é plano
    const n = Math.sin(x * 1.9 + z * 2.6) + Math.sin(x * 0.83 - z * 1.7 + 2) + Math.sin(x * 3.1 + z * 0.6 + 5) * 0.5
    const back = Math.max(0, Math.min(1, (z - 0.95) / 0.7))
    const front = Math.max(0, Math.min(1, (-0.75 - z) / 0.8))
    let y = Math.round((n * 0.5 + 0.75) * 3) * 0.045 * back + (Math.round(n * 1.4) * 0.022 - 0.03) * front
    if (still) return { y, glow: 0 }
    y += Math.sin(x * 1.4 + z * 1.8 + now * 1.5) * 0.013 * Math.max(back, front)
    let glow = 0
    for (const s of this.steps) {
      const age = now - s.at
      if (age > 1.8) continue
      const r = Math.hypot(x - s.x, z - s.z)
      const ring = Math.exp(-(((r - WAVE_SPEED * age) / 0.3) ** 2)) * Math.exp(-age * 1.7) * Math.min(1, Math.max(0, (r - 0.12) / 0.4)) * s.force
      y += ring * 0.13 - Math.exp(-((r / 0.27) ** 2)) * Math.exp(-age * 5.5) * 0.06 * s.force
      glow += ring
    }
    return { y, glow }
  }

  draw(ctx: CanvasRenderingContext2D, o: {
    width: number; height: number; runnerX: number; footY: number; unit: number
    x: number; now: number; dt: number; sky: Rgb; earth: Rgb; ink: Rgb; still: boolean
  }) {
    const { width, height, runnerX, footY, unit, now } = o
    ctx.clearRect(0, 0, width, height)
    const px = (x: number, s: number) => runnerX + (x - o.x) * s * unit
    const py = (y: number, s: number) => footY - (EYE - (EYE - y) * s) * unit
    const bright = blend(o.earth, [255, 255, 255], 0.75)
    const deep = blend(o.earth, o.ink, 0.42)

    // fundo das frestas entre os blocos
    const seam = py(-0.04, DIST / (DIST + 0.9))
    ctx.fillStyle = css(blend(deep, bright, 0.3), 0.86)
    ctx.fillRect(0, seam, width, height - seam)

    for (let row = Math.floor(FAR / CELL); row * CELL > NEAR; row--) {
      const zFar = row * CELL + CELL * 0.48, zNear = row * CELL - CELL * 0.48, z = row * CELL
      const sf = DIST / (DIST + zFar), sn = DIST / (DIST + zNear)
      if (py(0.2, sn) > height) break
      const first = Math.floor((o.x - (runnerX + 40) / (sf * unit)) / CELL)
      const last = Math.ceil((o.x + (width - runnerX + 40) / (sf * unit)) / CELL)
      const haze = Math.max(0, (z - 0.6) / 2.6)
      for (let col = first; col <= last; col++) {
        const cx = col * CELL
        const { y, glow } = this.lift(cx, z, now, o.still)
        const l = cx - CELL * 0.48, r = cx + CELL * 0.48
        const grain = (((col * 73856093) ^ (row * 19349663)) & 15) / 15 - 0.5
        const lane = Math.abs(z) < 0.5 ? 0.16 : 0
        let top = blend(o.earth, bright, Math.min(1, Math.max(0, 0.22 + lane + grain * 0.13 + glow * 0.75 + y * 0.7)))
        top = blend(top, o.sky, haze * 0.6)
        const face = blend(blend(deep, top, 0.35), o.sky, haze * 0.45)
        const yn = py(y, sn), yf = py(y, sf), base = Math.min(height + 2, py(y - 0.34, sn))
        const xln = px(l, sn), xrn = px(r, sn), xlf = px(l, sf), xrf = px(r, sf)
        // lateral visível, conforme o lado da tela
        const side = cx > o.x
        const sx0 = side ? xln : xrn, sx1 = side ? xlf : xrf
        ctx.fillStyle = css(face, 0.86)
        ctx.beginPath()
        ctx.moveTo(sx0, yn); ctx.lineTo(sx1, yf); ctx.lineTo(sx1, base); ctx.lineTo(sx0, base)
        ctx.fill()
        ctx.fillStyle = css(face)
        ctx.fillRect(xln, yn, xrn - xln, base - yn)
        ctx.fillStyle = css(top)
        ctx.beginPath()
        ctx.moveTo(xln, yn); ctx.lineTo(xrn, yn); ctx.lineTo(xrf, yf); ctx.lineTo(xlf, yf)
        ctx.fill()
      }
    }

    ctx.fillStyle = css(bright)
    this.dust = this.dust.filter(d => d.life > 0)
    for (const d of this.dust) {
      d.life -= o.dt * 1.9; d.vy -= o.dt * 2.6; d.vx *= 1 - o.dt * 2.2
      d.x += d.vx * o.dt; d.y = Math.max(0.005, d.y + d.vy * o.dt)
      const s = DIST / (DIST + d.z)
      ctx.globalAlpha = Math.max(0, d.life) * 0.85
      ctx.beginPath()
      ctx.arc(px(d.x, s), py(d.y, s), d.r * s * unit, 0, 7)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
}
