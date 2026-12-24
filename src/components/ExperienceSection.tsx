import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { milestones } from '../data/experiences'
import { Ground, type Rgb } from '../lib/ground'
import { idleAt, idleScript } from '../lib/idle'
import './experience.css'

import run0 from '../assets/corrida/fase-0.webp'
import run1 from '../assets/corrida/fase-1.webp'
import run2 from '../assets/corrida/fase-2.webp'
import run3 from '../assets/corrida/fase-3.webp'
import move0 from '../assets/corrida/passagem-0.webp'
import move1 from '../assets/corrida/passagem-1.webp'
import move2 from '../assets/corrida/passagem-2.webp'
import move3 from '../assets/corrida/passagem-3.webp'
import still0 from '../assets/corrida/parado-0.webp'
import still1 from '../assets/corrida/parado-1.webp'
import still2 from '../assets/corrida/parado-2.webp'
import still3 from '../assets/corrida/parado-3.webp'
import scenery0 from '../assets/corrida/cenario-senai.webp'
import scenery1 from '../assets/corrida/cenario-mj.webp'
import scenery2 from '../assets/corrida/cenario-tubomills.webp'
import scenery3 from '../assets/corrida/cenario-escada.webp'
import live0 from '../assets/corrida/vida-0.webp'
import live1 from '../assets/corrida/vida-1.webp'
import live2 from '../assets/corrida/vida-2.webp'
import live3 from '../assets/corrida/vida-3.webp'
import coffee1 from '../assets/corrida/cafe-1.webp'
import coffee2 from '../assets/corrida/cafe-2.webp'
import coffee3 from '../assets/corrida/cafe-3.webp'
import balloon0 from '../assets/corrida/balao-0.webp'
import speech0 from '../assets/corrida/fala-0.webp'
import balloon1 from '../assets/corrida/balao-1.webp'
import speech1 from '../assets/corrida/fala-1.webp'
import balloon2 from '../assets/corrida/balao-2.webp'
import speech2 from '../assets/corrida/fala-2.webp'
import balloon3 from '../assets/corrida/balao-3.webp'
import speech3 from '../assets/corrida/fala-3.webp'

/**
 * Quadros renderizados em Blender. A corrida é toda guiada pela distância percorrida:
 * parado → arrancada (1 m) → ciclos de corrida → freada (1 m) → parado. Nada é misturado por transparência.
 */
const RUN = [run0, run1, run2, run3]
const MOVE = [move0, move1, move2, move3]
const STILL = [still0, still1, still2, still3]
const SCENERY = [scenery0, scenery1, scenery2, scenery3]
/** Parado: respira, pisca e dá tchau; o adulto também toma café. O menino não toma. */
const LIVE = [live0, live1, live2, live3]
const COFFEE = [undefined, coffee1, coffee2, coffee3]
const BALLOON = [[balloon0, speech0], [balloon1, speech1], [balloon2, speech2], [balloon3, speech3]]
/** Onde o recorte das folhas de vida e café entra no quadro inteiro de 620 px. */
const LIVE_COLS = 7, LIVE_X = 100, FRAME_W = 620
const LIVE_ROWS = { live: 8, coffee: 4 }
/** Lugar de cada projeto na imagem da escada, em % (esquerda, topo, largura, altura). */
const STEPS: [string, string, number, number, number, number][] = [
  ['plugins-qgis', 'Plugins QGIS', 7.3, 76.7, 23, 17.7],
  ['jwear', 'JWEAR', 31.7, 77.2, 23.6, 17.9],
  ['neo-finance', 'Neo Finance', 56.7, 77.6, 24.3, 18.2],
  ['dstop', 'DSTOP', 7.3, 59.1, 23, 17.5],
  ['stoke', 'Stoke', 31.7, 59.4, 23.6, 17.7],
  ['dstopbi', 'DSTOP BI', 56.7, 59.6, 24.3, 18],
  ['tratagua', 'Tratágua', 31.6, 41.5, 23.7, 17.5],
  ['seeplace', 'SeePlace', 56.7, 41.5, 24.3, 17.8],
]
const openProject = (id: string) => window.dispatchEvent(new CustomEvent('abrir-projeto', { detail: id }))
const RUN_COLS = 6, RUN_ROWS = 3, RUN_FRAMES = 18
/** Folha de transição: 9 quadros de arrancada e 10 de freada (o último é a pose parada). */
const MOVE_COLS = 5, MOVE_ROWS = 4, START_FRAMES = 9, STOP_FRAMES = 10
/** Altura do adulto e linha do chão dentro de cada quadro, em fração da altura do quadro. */
const PERSON = 0.885
const GROUND = 0.968
const HEIGHT = 1.78
/** Metros de um ciclo da corrida; entre duas fases cabem exatamente dois ciclos, a arrancada e a freada. */
const STRIDE = 2.36
const RAMP = 1
const LEG = 2 * RAMP + 2 * STRIDE
/** Momento do ciclo em que cada pé toca o chão, e quanto ele cai à frente do corpo. */
const LANDINGS = [{ at: 0.42, z: -0.05 }, { at: 0.92, z: 0.05 }]
const REACH = 0.2
/** O modelo do jovem é um adulto; aqui ele aparece um pouco menor. */
const GROWTH = [1, 0.93, 0.98, 1]
const TALL = [1.36, 1.66, 1.74, 1.78]
const LAST = milestones.length - 1
const SKY = ['#F9DCC2', '#FBE8C3', '#DCE4FB', '#E0F0EC']
const EARTH = ['#EBB48A', '#EBC67F', '#AEBDF0', '#9FCFC3']
const INK = ['#8E3B1C', '#7C5208', '#3B36A8', '#0B5F57']

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as Rgb
const mix = (list: string[], p: number): Rgb => {
  const i = Math.min(list.length - 2, Math.floor(p))
  const a = rgb(list[i]), b = rgb(list[i + 1]), t = smooth(0.25, 0.75, p - i)
  return a.map((v, k) => Math.round(v + (b[k] - v) * t)) as Rgb
}
/** Acelera, corre em ritmo constante e freia. */
const pace = (t: number, ramp = 0.23) => {
  const v = 1 / (1 - ramp)
  if (t < ramp) return (v * t * t) / (2 * ramp)
  if (t > 1 - ramp) return 1 - (v * (1 - t) ** 2) / (2 * ramp)
  return v * (t - ramp / 2)
}

const load = (src: string) => new Promise<HTMLImageElement>((ok, fail) => {
  const img = new Image()
  img.onload = () => img.decode().then(() => ok(img), () => ok(img))
  img.onerror = fail
  img.src = src
})

export default function ExperienceSection() {
  const trackRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const yearsRef = useRef<HTMLDivElement>(null)
  const groundRef = useRef<HTMLCanvasElement>(null)
  const fillRef = useRef<HTMLSpanElement>(null)
  const [active, setActive] = useState(0)
  const [moved, setMoved] = useState(false)
  /** Fase em que ele está parado; correndo, fica nulo e os balões somem. */
  const [resting, setResting] = useState<number | null>(null)
  const reduceMotion = useReducedMotion()
  const milestone = milestones[active]

  const travel = useRef(0)
  const scrollToStage = useCallback((i: number) => {
    const track = trackRef.current
    if (!track) return
    cancelAnimationFrame(travel.current)
    const from = window.scrollY
    const step = (track.offsetHeight - window.innerHeight) / LAST
    const distance = track.offsetTop + step * i - from
    const stages = Math.abs(distance) / step
    if (reduceMotion || stages < 0.004) { window.scrollTo({ top: from + distance, behavior: 'instant' }); return }
    const duration = Math.min(3400, Math.max(450, stages * 1750))
    const begin = performance.now()
    const tick = (now: number) => {
      const t = clamp((now - begin) / duration)
      window.scrollTo({ top: from + distance * pace(t), behavior: 'instant' })
      if (t < 1) travel.current = requestAnimationFrame(tick)
    }
    travel.current = requestAnimationFrame(tick)
  }, [reduceMotion])

  // Qualquer gesto da pessoa assume o controle na hora.
  useEffect(() => {
    const stop = () => cancelAnimationFrame(travel.current)
    const events = ['wheel', 'touchstart', 'keydown'] as const
    events.forEach(e => window.addEventListener(e, stop, { passive: true }))
    return () => { stop(); events.forEach(e => window.removeEventListener(e, stop)) }
  }, [])

  useEffect(() => {
    const track = trackRef.current!, stage = stageRef.current!, canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const floor = groundRef.current!
    const floorCtx = floor.getContext('2d')!
    const ground = new Ground()
    const runs: (HTMLImageElement | undefined)[] = []
    const moves: (HTMLImageElement | undefined)[] = []
    const stills: (HTMLImageElement | undefined)[] = []
    const lives: (HTMLImageElement | undefined)[] = []
    const coffees: (HTMLImageElement | undefined)[] = []
    const asked: boolean[] = []
    let restStage = -1, restStart = 0, restShown: number | null = null
    let script = idleScript(false, true)
    let requested = false
    let frame = 0, last = 0, visible = false
    let position = -1, facing = 1, shown = 0
    let stacked = false
    let w = 0, h = 0, unit = 1, segment = 1, footY = 0, floorTop = 0, floorScale = 1, runnerX = 0

    const request = async () => {
      if (requested) return
      requested = true
      await Promise.all(STILL.map((src, i) => load(src).then(img => { stills[i] = img }, () => {})))
      for (let i = 0; i <= LAST; i++) {
        await Promise.all([
          load(MOVE[i]).then(img => { moves[i] = img }, () => {}),
          load(RUN[i]).then(img => { runs[i] = img }, () => {}),
        ])
      }
      // a vida parada vem depois: correr primeiro
      for (let i = 0; i <= LAST; i++) await load(LIVE[i]).then(img => { lives[i] = img }, () => {})
    }

    const measure = () => {
      w = stage.clientWidth
      h = stage.clientHeight
      stacked = w < 900 && h > w
      // pixels por metro: o adulto ocupa parte fixa da altura da tela
      unit = (h * (stacked ? 0.372 : 0.65)) / HEIGHT
      segment = unit * LEG
      footY = h * (stacked ? 0.84 : 0.8)
      runnerX = w * (stacked ? 0.3 : 0.53)
      stage.style.setProperty('--unit', `${unit}px`)
      stage.style.setProperty('--segment', `${segment}px`)
      stage.style.setProperty('--floor', `${h - footY}px`)
      stage.style.setProperty('--runner', `${runnerX}px`)
      const frameH = (unit * HEIGHT) / PERSON
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const box = { h: frameH, w: (frameH * 840) / 900 }
      canvas.style.width = `${box.w}px`
      canvas.style.height = `${box.h}px`
      canvas.width = Math.round(Math.min(840, box.w * dpr))
      canvas.height = Math.round((canvas.width * 900) / 840)
      floorTop = Math.floor(footY - unit * 0.62)
      floorScale = Math.min(1.5, dpr)
      floor.style.top = `${floorTop}px`
      floor.style.height = `${h - floorTop}px`
      floor.width = Math.round(w * floorScale)
      floor.height = Math.round((h - floorTop) * floorScale)
    }

    /** Quadro exato para `u` metros percorridos dentro do trecho, no sentido em que se corre. */
    const drawPerson = (i: number, u: number, scale: number) => {
      const W = canvas.width, H = canvas.height
      const dw = W * scale, dh = H * scale
      const dx = (W - dw) / 2, dy = H * GROUND * (1 - scale)
      const cell = (img: HTMLImageElement | undefined, n: number, cols: number, rows: number) => {
        if (!img) return false
        const cw = img.naturalWidth / cols, ch = img.naturalHeight / rows
        ctx.drawImage(img, (n % cols) * cw, Math.floor(n / cols) * ch, cw, ch, dx, dy, dw, dh)
        return true
      }
      if (!reduceMotion) {
        if (u > 0 && u < RAMP) {
          const n = Math.round(Math.sqrt(u / RAMP) * (START_FRAMES + 1)) - 1
          if (n >= 0 && n < START_FRAMES && cell(moves[i], n, MOVE_COLS, MOVE_ROWS)) return
          if (n >= START_FRAMES && cell(runs[i], 0, RUN_COLS, RUN_ROWS)) return
        } else if (u >= RAMP && u < LEG - RAMP) {
          const cycle = ((u - RAMP) / STRIDE) % 1
          if (cell(runs[i], Math.floor(cycle * RUN_FRAMES) % RUN_FRAMES, RUN_COLS, RUN_ROWS)) return
        } else if (u >= LEG - RAMP && u < LEG) {
          const n = Math.round((1 - Math.sqrt((LEG - u) / RAMP)) * STOP_FRAMES) - 1
          if (n < 0 && cell(runs[i], 0, RUN_COLS, RUN_ROWS)) return
          if (n >= 0 && n < STOP_FRAMES - 1 && cell(moves[i], START_FRAMES + n, MOVE_COLS, MOVE_ROWS)) return
        }
      }
      const pose = stills[i]
      if (!pose) return
      const moment = !reduceMotion && restStage === i ? idleAt(script, (last - restStart) / 1000) : null
      const sheet = moment && (moment.sheet === 'coffee' ? coffees[i] : lives[i])
      if (!moment || !sheet) { ctx.drawImage(pose, dx, dy, dw, dh); return }
      const k = dw / FRAME_W
      const cw = sheet.naturalWidth / LIVE_COLS, ch = sheet.naturalHeight / LIVE_ROWS[moment.sheet]
      // pernas da pose parada; do quadril para cima, o quadro vivo (as últimas 8 linhas dele esmaecem)
      const cut = ch - 11
      ctx.drawImage(pose, 0, cut, pose.naturalWidth, pose.naturalHeight - cut, dx, dy + cut * k, dw, dh - cut * k)
      const upper = (n: number) => ctx.drawImage(sheet, (n % LIVE_COLS) * cw, Math.floor(n / LIVE_COLS) * ch, cw, ch, dx + LIVE_X * k, dy, cw * k, ch * k)
      upper(moment.frame)
      if (moment.blend > 0.02) { ctx.globalAlpha = moment.blend; upper(moment.next); ctx.globalAlpha = 1 }
    }

    /** Anel de luz que sobe pelo corpo na virada de idade: embaixo dele já é a próxima fase. */
    const ring = (y: number, front: boolean, ink: Rgb, force: number) => {
      const W = canvas.width, r = W * 0.27
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(W * 0.52, y, r, r * 0.13, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2)
      ctx.lineCap = 'round'
      ctx.globalAlpha = force
      ctx.strokeStyle = `rgb(${ink.join(' ')})`
      ctx.lineWidth = W * 0.016
      ctx.stroke()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = W * 0.007
      ctx.stroke()
      ctx.restore()
    }

    const render = (now: number) => {
      if (!worldRef.current) return
      const dt = clamp((now - last) / 1000, 0.001, 0.05)
      last = now
      const target = clamp((window.scrollY - track.offsetTop) / (track.offsetHeight - h)) * LAST
      const before = position < 0 ? target : position
      position = position < 0 || reduceMotion ? target : before + (target - before) * (1 - Math.exp(-dt * 16))
      if (Math.abs(target - position) < 0.0012) position = target
      position = clamp(position, 0, LAST)

      const metres = (position - before) * LEG
      if (Math.abs(metres) > 0.0005) facing = metres < 0 ? -1 : 1
      const at = Math.min(position, LAST - 0.00001)
      const sky = mix(SKY, at), earth = mix(EARTH, at), ink = mix(INK, at)

      // pisadas: um toque no chão cada vez que a passada cruza o ponto de contato
      const i = Math.min(LAST - 1, Math.floor(position))
      const inside = (position - i) * LEG
      if (!reduceMotion && Math.abs(metres) > 0.0005 && Math.abs(metres) < 1.2) {
        const base = Math.min(LAST - 1, Math.floor(Math.min(before, position)))
        const along = (p: number) => { const m = (p - base) * LEG; return ((facing > 0 ? m : LEG - m) - RAMP) / STRIDE }
        const a = along(before), b = along(position)
        for (const foot of LANDINGS) {
          if (Math.floor(b - foot.at) > Math.floor(a - foot.at) && b > -0.3) {
            const slow = Math.min(1, 0.55 + Math.abs(metres) / dt / 8)
            ground.step(position * LEG + facing * REACH, foot.z, now / 1000, slow, facing)
          }
        }
      }

      // parado em uma fase: começa a vida própria e os balões aparecem
      const stop = position === target && Math.abs(position - Math.round(position)) < 0.0005 ? Math.round(position) : -1
      if (stop !== restStage) {
        restStage = stop
        restStart = now
        if (stop >= 0) {
          script = idleScript(!!COFFEE[stop], facing > 0)
          const cup = COFFEE[stop]
          if (cup && !asked[stop]) { asked[stop] = true; load(cup).then(img => { coffees[stop] = img }, () => {}) }
        }
      }
      const show = stop >= 0 && now - restStart > 220 ? stop : null
      if (show !== restShown) { restShown = show; setResting(show) }

      // personagem: antes e depois da virada, com um corte limpo no anel
      const u = facing > 0 ? inside : LEG - inside
      const growing = clamp((inside - LEG * 0.36) / (LEG * 0.28))
      const size = TALL[i] + (TALL[i + 1] - TALL[i]) * smooth(0, 1, growing)
      const W = canvas.width, H = canvas.height
      ctx.clearRect(0, 0, W, H)
      const paint = (k: number) => drawPerson(k, u, GROWTH[k] * (size / TALL[k]))
      if (growing <= 0 || reduceMotion) paint(reduceMotion ? Math.round(position) : i)
      else if (growing >= 1) paint(i + 1)
      else {
        const foot = H * GROUND, head = foot - ((size + 0.12) / HEIGHT) * PERSON * H
        const y = foot + (head - foot) * growing
        const force = Math.min(1, growing * 8, (1 - growing) * 8)
        ring(y, false, ink, force)
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, y); ctx.clip(); paint(i); ctx.restore()
        ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, H - y); ctx.clip(); paint(i + 1); ctx.restore()
        ring(y, true, ink, force)
      }
      canvas.style.transform = `translateX(-50%) scaleX(${facing})`

      const x = position * segment
      worldRef.current.style.transform = `translate3d(${-x}px,0,0)`
      // no computador o texto fica à esquerda: o cenário some antes de passar por trás dele
      Array.from(worldRef.current.children).forEach((el, k) => {
        const img = el as HTMLElement
        img.style.opacity = stacked ? '1' : String(smooth(-w * 0.27, -w * 0.08, k * segment - x + img.offsetWidth * 0.46))
      })
      yearsRef.current!.style.transform = `translate3d(${-x * 0.62}px,0,0)`
      stage.style.setProperty('--sky', `rgb(${sky.join(' ')})`)
      stage.style.setProperty('--earth', `rgb(${earth.join(' ')})`)
      stage.style.setProperty('--ink', `rgb(${ink.join(' ')})`)
      fillRef.current!.style.transform = `scaleX(${position / LAST})`

      floorCtx.setTransform(floorScale, 0, 0, floorScale, 0, 0)
      ground.draw(floorCtx, {
        width: w, height: h - floorTop, runnerX, footY: footY - floorTop, unit,
        x: position * LEG, now: now / 1000, dt, sky, earth, ink, still: !!reduceMotion,
      })

      const next = Math.round(position)
      if (next !== shown) { shown = next; setActive(next) }
      if (position > 0.03) setMoved(true)
      if (visible) frame = requestAnimationFrame(render)
    }

    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(stage)
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { request(); near.disconnect() } }, { rootMargin: '150% 0px' })
    near.observe(track)
    const seen = new IntersectionObserver(([e]) => {
      const was = visible
      visible = e.isIntersecting
      if (visible && !was) { last = performance.now(); frame = requestAnimationFrame(render) }
    })
    seen.observe(track)
    return () => { cancelAnimationFrame(frame); visible = false; resize.disconnect(); near.disconnect(); seen.disconnect() }
  }, [reduceMotion])

  // Ao soltar o dedo ou o mouse no meio do caminho, segue até a fase para onde estava indo.
  const settle = useRef<() => void>(() => {})
  useEffect(() => {
    let timer = 0, touching = false, from = 0
    const where = () => {
      const track = trackRef.current!
      return ((window.scrollY - track.offsetTop) / (track.offsetHeight - window.innerHeight)) * LAST
    }
    const go = () => {
      const p = where()
      if (touching || p <= 0 || p >= LAST || Math.abs(p - Math.round(p)) < 0.01) { from = Math.round(clamp(p, 0, LAST)); return }
      const next = p > from + 0.12 ? Math.ceil(p) : p < from - 0.12 ? Math.floor(p) : from
      scrollToStage(next)
    }
    const later = () => { clearTimeout(timer); timer = window.setTimeout(go, 130) }
    settle.current = later
    if (!window.matchMedia('(pointer: coarse)').matches) return () => clearTimeout(timer)
    const down = () => { touching = true; from = Math.round(clamp(where(), 0, LAST)) }
    const up = () => { touching = false; later() }
    window.addEventListener('scroll', later, { passive: true })
    window.addEventListener('touchstart', down, { passive: true })
    window.addEventListener('touchend', up, { passive: true })
    window.addEventListener('touchcancel', up, { passive: true })
    return () => {
      clearTimeout(timer)
      window.removeEventListener('scroll', later)
      window.removeEventListener('touchstart', down)
      window.removeEventListener('touchend', up)
      window.removeEventListener('touchcancel', up)
    }
  }, [scrollToStage])

  /* Arrastar o cenário também faz correr. */
  const drag = useRef<{ x: number; id: number } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a') || e.button !== 0) return
    drag.current = { x: e.clientX, id: e.pointerId }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || drag.current.id !== e.pointerId) return
    const dx = drag.current.x - e.clientX
    drag.current.x = e.clientX
    window.scrollBy({ top: dx * 1.6, behavior: 'instant' })
  }
  const endDrag = () => { if (drag.current) settle.current(); drag.current = null }

  return (
    <section id="experiencia" ref={trackRef} className="xp-track" data-snap-steps={milestones.length} data-snap-duration={1750} style={{ height: `${LAST * 100 + 100}vh` }} aria-label="Experiência profissional">
      <div
        ref={stageRef}
        className="xp-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div ref={yearsRef} className="xp-years" aria-hidden="true">
          {milestones.map((m, i) => <span key={m.id} style={{ '--i': i } as React.CSSProperties}>{m.year}</span>)}
        </div>

        <canvas ref={groundRef} className="xp-ground" aria-hidden="true" />

        <div ref={worldRef} className="xp-world">
          {SCENERY.map((src, i) => (
            <div key={src} className="xp-scenery" data-id={milestones[i].id} style={{ '--i': i } as React.CSSProperties}>
              <img src={src} alt="" loading="lazy" draggable={false} aria-hidden="true" />
              {i === LAST && STEPS.map(([id, name, x, y, sw, sh]) => (
                <button key={id} tabIndex={resting === LAST ? 0 : -1} aria-label={`Ver o projeto ${name}`} onClick={() => openProject(id)} style={{ left: `${x}%`, top: `${y}%`, width: `${sw}%`, height: `${sh}%` }} />
              ))}
            </div>
          ))}
        </div>

        <div className="xp-balloons" aria-hidden="true">
          {BALLOON.map(([picture, speech], i) => (
            <div key={i} className="xp-balloon" data-on={resting === i || undefined}>
              <img src={picture} alt="" loading="lazy" draggable={false} />
              <img src={speech} alt="" loading="lazy" draggable={false} />
            </div>
          ))}
        </div>

        <canvas ref={canvasRef} className="xp-runner" role="img" aria-label="Personagem que corre e cresce, de menino a adulto, conforme a página rola" />

        <div className="xp-text">
          <h2 className="xp-heading">Experiência Profissional</h2>
          <div className="xp-slot">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={milestone.id}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 70 }}
                animate={{ opacity: 1, x: 0, transition: { type: 'spring', stiffness: 170, damping: 24 } }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -90, transition: { duration: 0.2 } }}
              >
                <p className="xp-period">{milestone.period}</p>
                <h3 className="xp-role">{milestone.role}</h3>
                <p className="xp-company">{milestone.company}</p>
                <p className="xp-summary">{milestone.summary}</p>
                <ul className="xp-tags">
                  {milestone.tags.map(tag => (
                    <li key={tag.label}>
                      {tag.project ? (
                        <button onClick={() => openProject(tag.project!)} aria-label={`Ver o projeto ${tag.label}`}>
                          {tag.label}<ChevronRight size={15} aria-hidden="true" />
                        </button>
                      ) : <span>{tag.label}</span>}
                    </li>
                  ))}
                </ul>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <nav className="xp-line" aria-label="Etapas da carreira">
          <span className="xp-line-track" aria-hidden="true"><span ref={fillRef} /></span>
          {milestones.map((m, i) => (
            <button key={m.id} onClick={() => scrollToStage(i)} aria-current={i === active ? 'step' : undefined} aria-label={`${m.year}: ${m.role}, ${m.company}`}>
              <i aria-hidden="true" />{m.year}
            </button>
          ))}
        </nav>

        <p className="xp-hint" data-hidden={moved || undefined}>Role ou arraste para correr</p>
      </div>
    </section>
  )
}
