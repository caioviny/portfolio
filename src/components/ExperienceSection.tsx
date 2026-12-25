import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { milestones } from '../data/experiences'
import { Ground, type Rgb } from '../lib/ground'
import { Path } from '../lib/path'
import { Alive } from '../lib/alive'
import { gestureAt, idleAt, idleScript, PULL, TOUCH_SIDE, TOUCH_UP, type Gesture } from '../lib/idle'
import { setTone } from '../lib/tone'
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
import live0 from '../assets/corrida/vida-0.webp'
import live1 from '../assets/corrida/vida-1.webp'
import live2 from '../assets/corrida/vida-2.webp'
import live3 from '../assets/corrida/vida-3.webp'
import coffee1 from '../assets/corrida/cafe-1.webp'
import coffee2 from '../assets/corrida/cafe-2.webp'
import coffee3 from '../assets/corrida/cafe-3.webp'

/**
 * Quadros renderizados em Blender. A caminhada é toda guiada pela distância percorrida:
 * parado → saída → ciclos do passo → parada → parado. Nada é misturado por transparência.
 */
const RUN = [run0, run1, run2, run3]
const MOVE = [move0, move1, move2, move3]
const STILL = [still0, still1, still2, still3]
const SCENERY = [scenery0, scenery1, scenery2]
/** Parado: respira, pisca e dá tchau; o adulto também toma café. O menino não toma. */
const LIVE = [live0, live1, live2, live3]
const extra = import.meta.glob<string>('../assets/corrida/{gestos,volta}-*.webp', { eager: true, query: '?url', import: 'default' })
const GESTURE = milestones.map((_, i) => extra[`../assets/corrida/gestos-${i}.webp`])
/** Saída e parada andando de volta, para a esquerda. */
const BACK = milestones.map((_, i) => extra[`../assets/corrida/volta-${i}.webp`])
const COFFEE = [undefined, coffee1, coffee2, coffee3]
/** Quadros parados têm resolução maior; as folhas trazem só do quadril para cima, a partir de (x, topo da fase). */
const PLATE_W = 900, PLATE_H = 964
const LIVE_COLS = 6
const LIVE_LEFT = { live: 145, coffee: 145, gesture: 40 }
const LIVE_TOP = [180, 0, 0, 0]
const LIVE_H = [511, 614, 614, 614]
/** Onde a mão encosta na legenda, em metros a partir de quem anda: ao lado (computador) e no alto (celular). */
const HAND_SIDE = [[-0.66, 1.17], [-0.8, 1.39], [-0.84, 1.47], [-0.86, 1.5]]
const HAND_UP = [[-0.21, 1.325], [-0.22, 1.67], [-0.23, 1.75], [-0.24, 1.785]]
/** Cabeça parada de cada fase: x e altura do centro, e raio do cabelo, em metros. */
const CROWN = [[0.05, 1.34, 0.085], [0.06, 1.7, 0.1], [0.06, 1.7, 0.1], [0.06, 1.7, 0.1]]
/** Centro do corpo dentro do quadro. */
const BODY = 0.53
const openProject = (id: string) => window.dispatchEvent(new CustomEvent('abrir-projeto', { detail: id }))
const RUN_COLS = 7, RUN_ROWS = 4, RUN_FRAMES = 28
/** Folha de transição: 10 quadros de saída e 10 de parada (o 11º é a pose parada). */
const MOVE_COLS = 7, MOVE_ROWS = 3, START_FRAMES = 10, STOP_FRAMES = 11
/** As folhas do passo trazem só esta faixa da largura do quadro. */
const SLICE = { from: 0.1786, size: 0.6857 }
/** Altura do adulto e linha do chão dentro de cada quadro, em fração da altura do quadro. */
const PERSON = 0.885
const GROUND = 0.968
const HEIGHT = 1.78
/** Metros de um ciclo (dois passos); entre duas fases cabem exatamente dois ciclos, a saída e a parada. */
const STRIDE = 1.327
const RAMP = 0.72
const LEG = 2 * RAMP + 2 * STRIDE
/** Tempo de uma fase à outra, e o passo mais apressado que ele dá, em metros por segundo. */
const STAGE_MS = 3600
const HURRY = 2.3
/** Quanto se rola de uma fase à outra, em % da altura da janela. */
const STEP_VH = 150
/** Momento do ciclo em que cada pé toca o chão, e quanto ele cai à frente do corpo. */
const LANDINGS = [{ at: 0.135, z: -0.06 }, { at: 0.635, z: 0.06 }]
const REACH = 0.33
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
/** Acelera, anda em ritmo constante e para. */
const pace = (t: number, ramp = 0.23) => {
  const v = 1 / (1 - ramp)
  if (t < ramp) return (v * t * t) / (2 * ramp)
  if (t > 1 - ramp) return 1 - (v * (1 - t) ** 2) / (2 * ramp)
  return v * (t - ramp / 2)
}

const load = (src: string | undefined) => new Promise<HTMLImageElement>((ok, fail) => {
  if (!src) { fail(); return }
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
  const pathRef = useRef<HTMLCanvasElement>(null)
  const fillRef = useRef<HTMLSpanElement>(null)
  const [active, setActive] = useState(0)
  const [moved, setMoved] = useState(false)
  /** Fase em que ele está parado; andando, fica nulo. */
  const [resting, setResting] = useState<number | null>(null)
  const reduceMotion = useReducedMotion()
  /** Legenda completa aberta; fecha sozinha quando ele volta a andar. */
  const [open, setOpen] = useState(false)
  const [tapped, setTapped] = useState(0)
  const touch = useRef<(done: () => void) => void>(done => done())
  const milestone = milestones[active]
  useEffect(() => setTone('experiencia', INK[active]), [active])
  const toggle = () => touch.current(() => { setOpen(v => !v); setTapped(n => n + 1) })

  const travel = useRef(0)
  const scrollToStage = useCallback((i: number) => {
    const track = trackRef.current
    if (!track) return
    cancelAnimationFrame(travel.current)
    travel.current = 0
    const from = window.scrollY
    const step = (track.offsetHeight - window.innerHeight) / LAST
    const distance = track.offsetTop + step * i - from
    const stages = Math.abs(distance) / step
    if (reduceMotion || stages < 0.004) { window.scrollTo({ top: from + distance, behavior: 'instant' }); return }
    const duration = Math.min(2.2 * STAGE_MS, Math.max(600, stages * STAGE_MS))
    const begin = performance.now()
    const tick = (now: number) => {
      const t = clamp((now - begin) / duration)
      window.scrollTo({ top: from + distance * pace(t), behavior: 'instant' })
      travel.current = t < 1 ? requestAnimationFrame(tick) : 0
    }
    travel.current = requestAnimationFrame(tick)
  }, [reduceMotion])

  // Qualquer gesto da pessoa assume o controle na hora.
  useEffect(() => {
    const stop = () => { cancelAnimationFrame(travel.current); travel.current = 0 }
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
    const trail = pathRef.current!
    const trailCtx = trail.getContext('2d')!
    const path = new Path()
    let pathShown = false
    let pointer: { x: number; y: number } | null = null
    const hover = (e: PointerEvent) => {
      const box = stage.getBoundingClientRect()
      pointer = e.pointerType === 'mouse' || e.buttons ? { x: e.clientX - box.left, y: e.clientY - box.top } : null
    }
    const unhover = () => { pointer = null }
    stage.addEventListener('pointermove', hover)
    stage.addEventListener('pointerleave', unhover)
    const alive = reduceMotion ? null : Alive.create()
    const plate = document.createElement('canvas')
    plate.width = PLATE_W
    plate.height = PLATE_H
    const plateCtx = plate.getContext('2d')!
    let plateKey = ''
    const runs: (HTMLImageElement | undefined)[] = []
    const moves: (HTMLImageElement | undefined)[] = []
    const stills: (HTMLImageElement | undefined)[] = []
    const lives: (HTMLImageElement | undefined)[] = []
    const coffees: (HTMLImageElement | undefined)[] = []
    const asked: boolean[] = []
    let restStage = -1, restStart = 0, restShown: number | null = null
    let script = idleScript(false, true)
    const gestures: (HTMLImageElement | undefined)[] = []
    const backs: (HTMLImageElement | undefined)[] = []
    let acting: { gesture: Gesture; start: number; done?: () => void } | null = null
    let aliveSince = 0, pulled = false, handFor = 0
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
      // a vida parada vem depois: andar primeiro
      for (let i = 0; i <= LAST; i++) {
        await Promise.all([
          load(LIVE[i]).then(img => { lives[i] = img }, () => {}),
          load(GESTURE[i]).then(img => { gestures[i] = img }, () => {}),
        ])
      }
      for (let i = 0; i <= LAST; i++) await load(BACK[i]).then(img => { backs[i] = img }, () => {})
    }

    const measure = () => {
      w = stage.clientWidth
      h = stage.clientHeight
      stacked = w < 900 && h > w
      // pixels por metro: o adulto ocupa parte fixa da altura da tela
      unit = (h * (stacked ? 0.372 : 0.65)) / HEIGHT
      segment = unit * LEG
      footY = h * (stacked ? 0.84 : 0.8)
      runnerX = w * (stacked ? 0.3 : 0.56)
      stage.style.setProperty('--unit', `${unit}px`)
      stage.style.setProperty('--segment', `${segment}px`)
      stage.style.setProperty('--floor', `${h - footY}px`)
      stage.style.setProperty('--runner', `${runnerX}px`)
      const frameH = (unit * HEIGHT) / PERSON
      const dpr = window.devicePixelRatio || 1
      const box = { h: frameH, w: (frameH * 840) / 900 }
      // cada ponto do desenho cai exatamente em um ponto da tela: nada é reamostrado pelo navegador
      canvas.width = 2 * Math.round(Math.min(1200, box.w * dpr) / 2)
      canvas.height = Math.round((canvas.width * 900) / 840)
      const density = canvas.width < 1200 ? dpr : canvas.width / box.w
      canvas.style.width = `${canvas.width / density}px`
      canvas.style.height = `${canvas.height / density}px`
      canvas.style.left = `${Math.round(runnerX * dpr - (canvas.width / density) * dpr / 2) / dpr}px`
      canvas.style.top = `${Math.round((footY + unit * 0.13) * dpr - (canvas.height / density) * dpr) / dpr}px`
      floorTop = Math.floor(footY - unit * 0.62)
      floorScale = Math.min(1.5, dpr)
      floor.style.top = `${floorTop}px`
      floor.style.height = `${h - floorTop}px`
      floor.width = Math.round(w * floorScale)
      floor.height = Math.round((h - floorTop) * floorScale)
      trail.width = Math.round(w * floorScale)
      trail.height = Math.round(h * floorScale)
    }

    /** Quadro exato para `u` metros percorridos dentro do trecho, no sentido em que se anda. */
    const drawPerson = (i: number, u: number, scale: number) => {
      const W = canvas.width, H = canvas.height
      const dw = W * scale, dh = H * scale
      const dx = (W - dw) / 2, dy = H * GROUND * (1 - scale)
      // o passo de volta é o mesmo, espelhado em torno do corpo
      const cell = (img: HTMLImageElement | undefined, n: number, cols: number, rows: number, mirror = facing < 0) => {
        if (!img) return false
        ctx.save()
        if (mirror) { ctx.translate(2 * (dx + BODY * dw), 0); ctx.scale(-1, 1) }
        const cw = img.naturalWidth / cols, ch = img.naturalHeight / rows
        ctx.drawImage(img, (n % cols) * cw, Math.floor(n / cols) * ch, cw, ch, dx + SLICE.from * dw, dy, SLICE.size * dw, dh)
        ctx.restore()
        return true
      }
      if (!reduceMotion) {
        if (u > 0 && u < RAMP) {
          const n = Math.round(Math.sqrt(u / RAMP) * (START_FRAMES + 1)) - 1
          if (n >= 0 && n < START_FRAMES && facing < 0 && cell(backs[i], n, MOVE_COLS, MOVE_ROWS, false)) return
          if (n >= 0 && n < START_FRAMES && cell(moves[i], n, MOVE_COLS, MOVE_ROWS)) return
          if (n >= START_FRAMES && cell(runs[i], 0, RUN_COLS, RUN_ROWS)) return
        } else if (u >= RAMP && u < LEG - RAMP) {
          const cycle = ((u - RAMP) / STRIDE) % 1
          if (cell(runs[i], Math.floor(cycle * RUN_FRAMES) % RUN_FRAMES, RUN_COLS, RUN_ROWS)) return
        } else if (u >= LEG - RAMP && u < LEG) {
          const n = Math.round((1 - Math.sqrt((LEG - u) / RAMP)) * STOP_FRAMES) - 1
          if (n < 0 && cell(runs[i], 0, RUN_COLS, RUN_ROWS)) return
          if (n >= 0 && n < STOP_FRAMES - 1 && facing < 0 && cell(backs[i], START_FRAMES + n, MOVE_COLS, MOVE_ROWS, false)) return
          if (n >= 0 && n < STOP_FRAMES - 1 && cell(moves[i], START_FRAMES + n, MOVE_COLS, MOVE_ROWS)) return
        }
      }
      const pose = stills[i]
      if (!pose) return
      const seconds = (last - restStart) / 1000
      const moment = reduceMotion || restStage !== i ? null
        : acting ? gestureAt(acting.gesture, (last - acting.start) / 1000) : idleAt(script, seconds)
      const sheet = moment && { still: undefined, live: lives[i], coffee: coffees[i], gesture: gestures[i] }[moment.sheet]
      const key = `${i}:${sheet ? moment!.sheet + moment!.frame : 'still'}`
      if (key !== plateKey) {
        plateKey = key
        plateCtx.clearRect(0, 0, PLATE_W, PLATE_H)
        if (moment && sheet) {
          // pernas da pose parada; do quadril para cima, o quadro da folha (as últimas linhas dele esmaecem)
          const cw = sheet.naturalWidth / LIVE_COLS, ch = LIVE_H[i]
          const cut = LIVE_TOP[i] + ch - 15
          plateCtx.drawImage(pose, 0, cut, PLATE_W, PLATE_H - cut, 0, cut, PLATE_W, PLATE_H - cut)
          plateCtx.drawImage(sheet, (moment.frame % LIVE_COLS) * cw, Math.floor(moment.frame / LIVE_COLS) * ch, cw, ch, LIVE_LEFT[moment.sheet as 'live'], LIVE_TOP[i], cw, ch)
        } else plateCtx.drawImage(pose, 0, 0, PLATE_W, PLATE_H)
      }
      const bent = alive?.draw(plate, key, W, H, {
        ground: GROUND, metres: HEIGHT / PERSON, scale, tall: TALL[i] / GROWTH[i],
        time: Math.max(0, (last - aliveSince) / 1000), amount: moment ? smooth(0, 1.4, (last - aliveSince) / 1000) : 0, crown: CROWN[i],
      })
      if (bent) ctx.drawImage(bent, 0, 0)
      else ctx.drawImage(plate, dx, dy, dw, dh)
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

    /** `from` pula o começo do gesto quando a página já está subindo. */
    const pull = (from: number) => {
      pulled = true
      if (reduceMotion || restStage !== LAST || !gestures[LAST]) return 0
      acting?.done?.()
      acting = { gesture: PULL, start: performance.now() - from * 1000 }
      return PULL.contact * 1000
    }
    const leaving = (e: Event) => { const { detail } = e as CustomEvent; detail.wait = pull(0); detail.travel = 1150 }
    track.addEventListener('saindo', leaving)

    touch.current = done => {
      const gesture = stacked ? TOUCH_UP : TOUCH_SIDE
      if (reduceMotion || restStage < 0 || !(stacked ? lives : gestures)[restStage]) { done(); return }
      if (acting) return // um toque de cada vez
      acting = { gesture, start: performance.now(), done }
    }

    const render = (now: number) => {
      if (!worldRef.current) return
      const dt = clamp((now - last) / 1000, 0.001, 0.05)
      last = now
      const target = clamp((window.scrollY - track.offsetTop) / (track.offsetHeight - h)) * LAST
      // salto pelo menu ou pela barra de rolagem: ele já aparece na fase certa, sem andar até lá
      const jumped = position < 0 || Math.abs(target - position) > 1.6
      const before = jumped ? target : position
      // segue a rolagem com calma: por mais rápido que se role, ele continua andando, nunca corre
      const most = (HURRY * dt) / LEG
      position = jumped || reduceMotion ? target : before + clamp((target - before) * (1 - Math.exp(-dt * 7)), -most, most)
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
            const slow = Math.min(0.75, 0.4 + Math.abs(metres) / dt / 8)
            ground.step(position * LEG + facing * REACH, foot.z, now / 1000, slow, facing)
          }
        }
      }

      // parado em uma fase: começa a vida própria
      const stop = position === target && Math.abs(position - Math.round(position)) < 0.0005 ? Math.round(position) : -1
      if (stop !== restStage) {
        restStage = stop
        restStart = aliveSince = now
        if (acting?.done) acting.done()
        acting = null
        if (stop < 0) setOpen(false)
        else {
          script = idleScript(!!COFFEE[stop], true)
          const cup = COFFEE[stop]
          if (cup && !asked[stop]) { asked[stop] = true; load(cup).then(img => { coffees[stop] = img }, () => {}) }
        }
      }
      // gesto em andamento: avisa quando a mão encosta e, no fim, volta ao descanso
      if (acting) {
        const t = (now - acting.start) / 1000
        if (t >= acting.gesture.contact && acting.done) { acting.done(); acting.done = undefined }
        if (t >= acting.gesture.length) { acting = null; restStart = now - script.calm * 1000 }
      }
      // saindo para a próxima seção (dedo, teclado): ele puxa a tela junto
      const past = window.scrollY - (track.offsetTop + track.offsetHeight - h)
      if (past > 6 && !pulled) pull(PULL.contact)
      else if (past <= 0 && !acting) pulled = false

      const show = stop >= 0 && now - restStart > 220 ? stop : null
      if (show !== restShown) { restShown = show; setResting(show) }

      // personagem: antes e depois da virada, com um corte limpo no anel
      const u = facing > 0 ? inside : LEG - inside
      const growing = clamp((inside - LEG * 0.36) / (LEG * 0.28))
      const size = TALL[i] + (TALL[i + 1] - TALL[i]) * smooth(0, 1, growing)
      const W = canvas.width, H = canvas.height
      ctx.clearRect(0, 0, W, H)
      ctx.imageSmoothingQuality = 'high'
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
      

      const x = position * segment
      worldRef.current.style.transform = `translate3d(${-x}px,0,0)`
      // no computador o texto fica à esquerda: o cenário some antes de passar por trás dele
      Array.from(worldRef.current.children).forEach((el, k) => {
        const img = el as HTMLElement
        img.style.opacity = stacked ? '1' : String(smooth(-w * 0.27, -w * 0.08, k * segment - x + img.offsetWidth * 0.46))
      })
      yearsRef.current!.style.transform = `translate3d(${-x * 0.9}px,0,0)`
      track.style.backgroundColor = `rgb(${sky.join(' ')})`
      stage.style.setProperty('--sky', `rgb(${sky.join(' ')})`)
      stage.style.setProperty('--earth', `rgb(${earth.join(' ')})`)
      stage.style.setProperty('--ink', `rgb(${ink.join(' ')})`)
      fillRef.current!.style.transform = `scaleX(${position / LAST})`

      floorCtx.setTransform(floorScale, 0, 0, floorScale, 0, 0)
      ground.draw(floorCtx, {
        width: w, height: h - floorTop, runnerX, footY: footY - floorTop, unit,
        x: position * LEG, now: now / 1000, dt, sky, earth, ink, still: !!reduceMotion,
      })

      // o caminho em construção começa a se montar quando ele se aproxima da última fase
      const built = clamp((position - (LAST - 0.5)) / 0.46)
      if (built > 0) {
        trailCtx.setTransform(floorScale, 0, 0, floorScale, 0, 0)
        path.draw(trailCtx, {
          width: w, height: h, originX: runnerX + (LAST - position) * segment, footY, unit, size: stacked ? 0.7 : 1,
          built, now: now / 1000, dt, sky, pointer, still: !!reduceMotion,
        })
      } else if (pathShown) trailCtx.clearRect(0, 0, w, h)
      pathShown = built > 0

      const next = Math.round(position)
      if (next !== shown || handFor !== w + h) {
        const hand = (stacked ? HAND_UP : HAND_SIDE)[next]
        handFor = w + h
        stage.style.setProperty('--hand-x', `${runnerX + hand[0] * unit}px`)
        stage.style.setProperty('--hand-y', `${footY - hand[1] * unit}px`)
      }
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
      if (visible && !was) { position = -1; last = performance.now(); frame = requestAnimationFrame(render) }
    })
    seen.observe(track)
    return () => { stage.removeEventListener('pointermove', hover); stage.removeEventListener('pointerleave', unhover); track.removeEventListener('saindo', leaving); cancelAnimationFrame(frame); visible = false; alive?.dispose(); resize.disconnect(); near.disconnect(); seen.disconnect() }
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
      if (travel.current) return // já está indo para uma fase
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

  /* Arrastar o cenário também faz andar. */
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
    <section id="experiencia" ref={trackRef} className="xp-track" data-snap-steps={milestones.length} data-snap-duration={STAGE_MS} style={{ height: `${LAST * STEP_VH + 100}vh` }} aria-label="Experiência profissional">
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
            </div>
          ))}
        </div>

        <canvas ref={pathRef} className="xp-path" aria-hidden="true" />

        <canvas ref={canvasRef} className="xp-runner" role="img" aria-label="Caio caminhando e crescendo, de adolescente a adulto, conforme a página rola" />

        <div className="xp-text" data-open={open || undefined}>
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
                <div className="xp-fold" data-shown={!open || undefined}>
                  <div>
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
                  </div>
                </div>
                <div id="historia" className="xp-fold" data-shown={open || undefined} aria-hidden={!open}>
                  <div><p className="xp-story">{milestone.story}</p></div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <button className="xp-more" data-on={resting !== null || undefined} tabIndex={resting === null ? -1 : 0} onClick={toggle} aria-expanded={open} aria-controls="historia">
          <span key={tapped} className="xp-tap" aria-hidden="true" />
          <i data-open={open || undefined} aria-hidden="true" />
          <b>{open ? 'Fechar' : 'Ler mais'}</b>
        </button>

        <nav className="xp-line" aria-label="Etapas da carreira">
          <span className="xp-line-track" aria-hidden="true"><span ref={fillRef} /></span>
          {milestones.map((m, i) => (
            <button key={m.id} onClick={() => scrollToStage(i)} aria-current={i === active ? 'step' : undefined} aria-label={`${m.year}: ${m.role}, ${m.company}`}>
              <i aria-hidden="true" />{m.year}
            </button>
          ))}
        </nav>

        <p className="xp-hint" data-hidden={moved || undefined}>Role ou arraste para caminhar</p>
      </div>
    </section>
  )
}
