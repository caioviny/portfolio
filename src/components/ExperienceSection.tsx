import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { milestones } from '../data/experiences'
import { Ground, type Rgb } from '../lib/ground'
import { Path } from '../lib/path'
import { Alive } from '../lib/alive'
import { quiet } from '../lib/gpu'
import { Sheets, type Sheet } from '../lib/sheets'
import { documentTop, glide } from '../lib/leap'
import { LEG, RAMP, STRIDE, Walker } from '../lib/walk'
import { gestureAt, idleAt, idleScript, scrollFrom, TOUCH_SIDE, TOUCH_UP, type Gesture } from '../lib/idle'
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
const walk = (src: string): Sheet => ({ src, width: 576, height: 900 })
/** Quadros parados têm resolução maior; as folhas trazem só do quadril para cima, a partir de (x, topo da fase). */
const PLATE_W = 900, PLATE_H = 964
const LIVE_W = 680
const LIVE_LEFT = { live: 145, coffee: 145, gesture: 40 }
const LIVE_TOP = [180, 0, 0, 0]
const LIVE_H = [511, 614, 614, 614]
const half = (src: string | undefined, i: number): Sheet | undefined => (src ? { src, width: LIVE_W, height: LIVE_H[i] } : undefined)
const RUN = [run0, run1, run2, run3].map(walk)
const MOVE = [move0, move1, move2, move3].map(walk)
const STILL = [still0, still1, still2, still3].map((src): Sheet => ({ src, width: 0, height: 0 }))
const SCENERY = [scenery0, scenery1, scenery2]
/** Parado: respira, pisca e dá tchau; o adulto também toma café. O menino não toma. */
const LIVE = [live0, live1, live2, live3].map(half)
const extra = import.meta.glob<string>('../assets/corrida/{gestos,volta}-*.webp', { eager: true, query: '?url', import: 'default' })
const GESTURE = milestones.map((_, i) => half(extra[`../assets/corrida/gestos-${i}.webp`], i))
/** Saída e parada andando de volta, para a esquerda. */
const BACK = milestones.map((_, i) => walk(extra[`../assets/corrida/volta-${i}.webp`]))
const COFFEE = [undefined, coffee1, coffee2, coffee3].map(half)
/** Onde a mão encosta na legenda, em metros a partir de quem anda: ao lado (computador) e no alto (celular). */
const HAND_SIDE = [[-0.66, 1.17], [-0.8, 1.39], [-0.84, 1.47], [-0.86, 1.5]]
const HAND_UP = [[-0.21, 1.325], [-0.22, 1.67], [-0.23, 1.75], [-0.24, 1.785]]
/** Cabeça parada de cada fase: x e altura do centro, e raio do cabelo, em metros. */
const CROWN = [[0.05, 1.34, 0.085], [0.06, 1.7, 0.1], [0.06, 1.7, 0.1], [0.06, 1.7, 0.1]]
/** Centro do corpo dentro do quadro. */
const BODY = 0.53
const openProject = (id: string) => window.dispatchEvent(new CustomEvent('abrir-projeto', { detail: id }))
const RUN_FRAMES = 28
/** Folha de transição: 10 quadros de saída e 10 de parada (o 11º é a pose parada). */
const START_FRAMES = 10, STOP_FRAMES = 11
/** As folhas do passo trazem só esta faixa da largura do quadro. */
const SLICE = { from: 0.1786, size: 0.6857 }
/** Altura do adulto e linha do chão dentro de cada quadro, em fração da altura do quadro. */
const PERSON = 0.885
const GROUND = 0.968
const HEIGHT = 1.78
/** Tempo em que a roda do mouse leva a página de uma fase à outra. */
const STAGE_MS = 1200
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

export default function ExperienceSection() {
  const trackRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const runnerRef = useRef<HTMLDivElement>(null)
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

  /** Leva até uma fase; `step` anda uma para a frente ou para trás. A rolagem só escolhe a fase: o passo é dele. */
  const guide = useRef<{ go(stage: number): void; step(way: 1 | -1): void }>({ go() {}, step() {} })

  useEffect(() => {
    const track = trackRef.current!, stage = stageRef.current!, runner = runnerRef.current!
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
    const alive = new Alive(runner)
    let gone = false, awake = false
    /** Folhas e desenho desta seção só começam a carregar depois da capa, ou na hora se a pessoa já desceu. */
    const wake = () => { if (!awake && !gone) { awake = true; alive.warm(); near.observe(track) } }
    /** Tamanho da tela dele, em pontos. */
    let W = 0, H = 0
    /** Rascunhos do quadro atual, no tamanho original: a pose parada e o passo. */
    const draft = (width: number, height: number) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!
      let held = ''
      return (key: string, paint: (ctx: CanvasRenderingContext2D) => void) => () => {
        if (held !== key) { held = key; ctx.clearRect(0, 0, width, height); paint(ctx) }
        return canvas
      }
    }
    const plate = draft(PLATE_W, PLATE_H), pace = draft(576, 900)
    const sheets = new Sheets()
    const walker = new Walker()
    const coarse = window.matchMedia('(pointer: coarse)').matches
    let kept = -1, waiting = 0
    let restStage = -1, restStart = 0, restShown: number | null = null
    let script = idleScript(false, true)
    let acting: { gesture: Gesture; start: number; done?: () => void } | null = null
    let aliveSince = 0, pulled = false, handFor = 0
    let frame = 0, last = 0, visible = false
    let facing = 1, shown = 0
    // rolagem: `fresh` pede para já aparecer na fase certa; `base` é a fase em que o gesto atual começou
    let fresh = true, entering = true, touching = false, base = 0, lastY = -1, lastRaw = 0, scrolled = 0
    let stacked = false
    let w = 0, h = 0, unit = 1, segment = 1, footY = 0, floorTop = 0, floorScale = 1, runnerX = 0, dpr = 1

    /** O que é preciso para andar da fase `i` à vizinha `k`, em ordem de uso. */
    const steps = (i: number, k: number) => {
      const edge = k > i ? MOVE : BACK
      return k < 0 || k > LAST ? [] : [STILL[i], edge[i], RUN[i], RUN[k], edge[k], STILL[k]]
    }
    /** Deixa prontas as folhas em volta de uma fase: os passos para a frente, a vida parada e os passos para trás. */
    const arrange = (i: number) => {
      if (kept === i) return
      kept = i
      if (i < 0 || reduceMotion) { sheets.keep(STILL); return }
      sheets.keep([
        // o que ele acabou de usar para chegar aqui continua à mão, para voltar sem esperar
        STILL[i], ...(coarse || !i ? [] : [RUN[i], RUN[i - 1], MOVE[i], MOVE[i - 1]]),
        MOVE[i], ...steps(i, i + 1), LIVE[i], BACK[i], ...steps(i, i - 1),
        i === LAST || !coarse ? GESTURE[i] : undefined, COFFEE[i], ...STILL,
      ])
    }
    const ready = (from: number, to: number) => {
      // espera as folhas do caminho; se demorar demais, vai com o que tiver
      waiting ||= last
      // para trás serve também o passo de ida, espelhado: melhor sair logo do que esperar a folha certa
      const legs = [RUN[from], RUN[to], STILL[to]], edges = [MOVE[from], MOVE[to]]
      if (reduceMotion || sheets.has(steps(from, to)) || sheets.has([...legs, ...edges]) || last - waiting > 1200) { waiting = 0; return true }
      arrange(from)
      return false
    }

    const place = (stage: number) => {
      window.scrollTo({ top: track.offsetTop + ((track.offsetHeight - h) / LAST) * stage, behavior: 'instant' })
      lastY = window.scrollY
      lastRaw = stage
    }
    /** A tela está presa enquanto ele anda: a rolagem pode ir direto para a fase, sem mexer em nada à vista. */
    const go = (stage: number) => { walker.goal = clamp(stage, 0, LAST); entering = false; place(walker.goal) }
    guide.current = { go, step: way => go(walker.goal + way) }

    const canScroll = () => !reduceMotion && restStage === LAST && !acting && !!sheets.get(GESTURE[LAST])
    let leavingPage = false
    // Celular: uma passada de dedo é um pedido de "próxima fase", curta ou longa. Nas pontas a página rola normalmente.
    let swipe: { x: number; y: number; done: boolean; held: boolean } | null = null
    const pinned = () => { const raw = rawAt(window.scrollY); return raw > -0.01 && raw < LAST + 0.01 }
    const rawAt = (y: number) => ((y - track.offsetTop) / (track.offsetHeight - h)) * LAST
    const down = (e: TouchEvent) => {
      touching = true
      base = walker.goal
      const inside = e.touches.length === 1 && pinned() && stage.contains(e.target as Node)
      swipe = inside || leavingPage ? { x: e.touches[0].clientX, y: e.touches[0].clientY, done: false, held: false } : null
    }
    const drift = (e: TouchEvent) => {
      if (!swipe || e.touches.length !== 1) return
      const dx = swipe.x - e.touches[0].clientX, dy = swipe.y - e.touches[0].clientY
      if (!swipe.held) {
        const way = Math.sign(dy)
        if (!way || Math.abs(dx) > Math.abs(dy)) return
        const onward = way > 0 && walker.goal === LAST && canScroll()
        if (!leavingPage && !onward && (walker.goal + way < 0 || walker.goal + way > LAST) || !e.cancelable) { swipe = null; return }
        swipe.held = true
      }
      if (e.cancelable) e.preventDefault()
      if (swipe.done || leavingPage || Math.abs(dy) < 18) return
      swipe.done = true
      if (dy < 0 || walker.goal < LAST) { go(walker.goal + Math.sign(dy)); return }
      // última fase: ele faz o gesto de rolar e a página segue para a próxima seção
      const wait = pull()
      if (!wait) return
      leavingPage = true
      setTimeout(() => glide(documentTop(track) + track.offsetHeight, 900).then(() => { leavingPage = false }), wait)
    }
    const up = () => { touching = false; swipe = null; scrolled = performance.now() }
    if (coarse) {
      window.addEventListener('touchstart', down, { passive: true })
      window.addEventListener('touchmove', drift, { passive: false })
      window.addEventListener('touchend', up, { passive: true })
      window.addEventListener('touchcancel', up, { passive: true })
    }

    /** Lê a rolagem que não passou por um gesto (roda do mouse, teclado, embalo do dedo) e escolhe a fase. */
    const follow = (now: number) => {
      const y = window.scrollY, raw = rawAt(y), before = lastRaw
      if (y !== lastY) scrolled = now
      lastY = y
      lastRaw = raw
      const near = Math.round(clamp(raw, 0, LAST))
      if (fresh || Math.abs(raw - before) > 1.4 || 'leap' in document.documentElement.dataset) { fresh = false; entering = true; base = near; walker.place(near); return }
      if (raw < -0.002 || raw > LAST + 0.002) {
        // fora da parte presa: quem voltar por aqui o encontra na ponta certa
        const end = raw < 0 ? 0 : LAST
        if (coarse && !entering && !touching && end !== base && walker.goal !== base) { place(end + (end ? -0.1 : 0.1)); return }
        entering = true
        base = walker.goal = end
        // já saiu de vista: chega logo, para não ser encontrado no meio do caminho
        if (y < track.offsetTop - h * 0.4 || y > track.offsetTop + track.offsetHeight - h * 0.6) walker.place(end)
        return
      }
      const quiet = !touching && now - scrolled > (coarse ? 140 : 700)
      if (quiet) {
        entering = false
        base = walker.goal
        if (Math.abs(raw - walker.goal) > 0.002) place(walker.goal)
        return
      }
      if (raw === before) return
      if (coarse) {
        // chegando com embalo, ele espera na ponta; depois, cada gesto vale uma fase
        const way = Math.sign(raw - base)
        if (!entering && Math.abs(raw - base) > 0.06) walker.goal = clamp(base + way, 0, LAST)
        if (!touching && Math.abs(raw - walker.goal) > 0.3) place(walker.goal + (walker.goal === LAST ? -0.1 : walker.goal === 0 ? 0.1 : 0))
      } else if (raw > before && raw > walker.goal + 0.02) walker.goal = Math.min(LAST, Math.ceil(raw - 0.02))
      else if (raw < before && raw < walker.goal - 0.02) walker.goal = Math.max(0, Math.floor(raw + 0.02))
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
      dpr = window.devicePixelRatio || 1
      const box = { h: frameH, w: (frameH * 840) / 900 }
      // cada ponto do desenho cai exatamente em um ponto da tela: nada é reamostrado pelo navegador
      W = 2 * Math.round(Math.min(1200, box.w * dpr) / 2)
      H = Math.round((W * 900) / 840)
      const density = W < 1200 ? dpr : W / box.w
      runner.style.width = `${W / density}px`
      runner.style.height = `${H / density}px`
      runner.style.left = `${Math.round(runnerX * dpr - (W / density) * dpr / 2) / dpr}px`
      runner.style.top = `${Math.round((footY + unit * 0.13) * dpr - (H / density) * dpr) / dpr}px`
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
      const dw = W * scale, dh = H * scale
      const slot = i % 2 // na virada de idade há duas fases na tela ao mesmo tempo
      const dx = (W - dw) / 2, dy = H * GROUND * (1 - scale)
      // o passo de volta é o mesmo, espelhado em torno do corpo
      const cell = (sheet: Sheet, n: number, mirror = facing < 0) => {
        const draw = sheets.get(sheet)
        if (!draw) return false
        const wide = SLICE.size * dw, from = dx + SLICE.from * dw, key = `${sheet.src}#${n}`
        alive.draw({
          slot, key, mirror, make: pace(key, ctx => draw(ctx, n, 0, 0, sheet.width, sheet.height)),
          place: { x: mirror ? 2 * (dx + BODY * dw) - from - wide : from, y: dy, w: wide, h: dh },
        })
        return true
      }
      if (!reduceMotion) {
        if (u > 0 && u < RAMP) {
          const n = Math.round(Math.sqrt(u / RAMP) * (START_FRAMES + 1)) - 1
          if (n >= 0 && n < START_FRAMES && facing < 0 && cell(BACK[i], n, false)) return
          if (n >= 0 && n < START_FRAMES && cell(MOVE[i], n)) return
          if (n >= START_FRAMES && cell(RUN[i], 0)) return
        } else if (u >= RAMP && u < LEG - RAMP) {
          const cycle = ((u - RAMP) / STRIDE) % 1
          if (cell(RUN[i], Math.floor(cycle * RUN_FRAMES) % RUN_FRAMES)) return
        } else if (u >= LEG - RAMP && u < LEG) {
          const n = Math.round((1 - Math.sqrt((LEG - u) / RAMP)) * STOP_FRAMES) - 1
          if (n < 0 && cell(RUN[i], 0)) return
          if (n >= 0 && n < STOP_FRAMES - 1 && facing < 0 && cell(BACK[i], START_FRAMES + n, false)) return
          if (n >= 0 && n < STOP_FRAMES - 1 && cell(MOVE[i], START_FRAMES + n)) return
        }
      }
      const pose = sheets.get(STILL[i])
      if (!pose) return
      const seconds = (last - restStart) / 1000
      const moment = reduceMotion || restStage !== i ? null
        : acting ? gestureAt(acting.gesture, (last - acting.start) / 1000) : idleAt(script, seconds)
      const sheet = moment && { still: undefined, live: sheets.get(LIVE[i]), coffee: sheets.get(COFFEE[i]), gesture: sheets.get(GESTURE[i]) }[moment.sheet]
      const key = `${i}:${sheet ? moment!.sheet + moment!.frame : 'still'}`
      const make = plate(key, ctx => {
        if (!moment || !sheet) { pose(ctx, 0, 0, 0, PLATE_W, PLATE_H); return }
        // pernas da pose parada; do quadril para cima, o quadro da folha (as últimas linhas dele esmaecem)
        const cut = LIVE_TOP[i] + LIVE_H[i] - 15
        ctx.save()
        ctx.beginPath()
        ctx.rect(0, cut, PLATE_W, PLATE_H - cut)
        ctx.clip()
        pose(ctx, 0, 0, 0, PLATE_W, PLATE_H)
        ctx.restore()
        sheet(ctx, moment.frame, LIVE_LEFT[moment.sheet as 'live'], LIVE_TOP[i], LIVE_W, LIVE_H[i])
      })
      alive.draw({
        slot, key, make, place: { x: dx, y: dy, w: dw, h: dh },
        life: moment ? {
          ground: GROUND, metres: HEIGHT / PERSON, tall: TALL[i] / GROWTH[i], crown: CROWN[i],
          time: Math.max(0, (last - aliveSince) / 1000), amount: smooth(0, 1.4, (last - aliveSince) / 1000),
        } : undefined,
      })
    }

    /** Arrasta a tela para a próxima seção; devolve em quantos ms o dedo começa a subir (0 se agora não dá). */
    const pull = () => {
      pulled = true
      if (!canScroll()) return 0
      acting = { gesture: scrollFrom(idleAt(script, (last - restStart) / 1000)), start: performance.now() }
      return acting.gesture.contact * 1000
    }
    const leaving = (e: Event) => { const { detail } = e as CustomEvent; detail.wait = pull(); detail.travel = 950 }
    track.addEventListener('saindo', leaving)

    touch.current = done => {
      const gesture = stacked ? TOUCH_UP : TOUCH_SIDE
      if (reduceMotion || restStage < 0 || !sheets.get((stacked ? LIVE : GESTURE)[restStage])) { done(); return }
      if (acting) return // um toque de cada vez
      acting = { gesture, start: performance.now(), done }
    }

    const render = (now: number) => {
      if (!worldRef.current) return
      const dt = clamp((now - last) / 1000, 0.001, 0.05)
      last = now
      // o Safari às vezes monta a página fora da tela com densidade 1: mede de novo quando o valor certo aparece
      if (dpr !== (window.devicePixelRatio || 1)) measure()
      const jumped = fresh || 'leap' in document.documentElement.dataset
      follow(now)
      const from = walker.position
      if (reduceMotion) walker.place(walker.goal)
      else walker.advance(dt, ready)
      const { position } = walker, before = jumped ? position : from
      // no meio do caminho já vai buscando as folhas da próxima fase
      if (walker.walking && Math.round(position) !== kept && !Number.isInteger(position)) arrange(Math.round(position))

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
      const stop = walker.walking ? -1 : position
      if (stop !== restStage) {
        restStage = stop
        restStart = aliveSince = now
        if (acting?.done) acting.done()
        acting = null
        if (stop < 0) setOpen(false)
        else {
          script = idleScript(!!COFFEE[stop], true)
          arrange(stop)
        }
      }
      // gesto em andamento: avisa quando a mão encosta e, no fim, volta ao descanso
      if (acting) {
        const t = (now - acting.start) / 1000
        if (t >= acting.gesture.contact && acting.done) { acting.done(); acting.done = undefined }
        if (t >= acting.gesture.length) { acting = null; restStart = now - script.calm * 1000 }
      }
      // saindo para a próxima seção (dedo, teclado): ele arrasta a tela junto
      const past = window.scrollY - (track.offsetTop + track.offsetHeight - h)
      if (past > 6 && !pulled) pull()
      else if (past <= 0 && !acting) pulled = false

      const show = stop >= 0 && now - restStart > 220 ? stop : null
      if (show !== restShown) { restShown = show; setResting(show) }

      // personagem: antes e depois da virada, com um corte limpo no anel
      const u = facing > 0 ? inside : LEG - inside
      const growing = clamp((inside - LEG * 0.36) / (LEG * 0.28))
      const size = TALL[i] + (TALL[i + 1] - TALL[i]) * smooth(0, 1, growing)
      alive.begin(W, H)
      const paint = (k: number) => drawPerson(k, u, GROWTH[k] * (size / TALL[k]))
      if (growing <= 0 || reduceMotion) paint(reduceMotion ? Math.round(position) : i)
      else if (growing >= 1) paint(i + 1)
      else {
        // anel de luz que sobe pelo corpo na virada de idade: embaixo dele já é a próxima fase
        const foot = H * GROUND, head = foot - ((size + 0.12) / HEIGHT) * PERSON * H
        const y = foot + (head - foot) * growing
        const force = Math.min(1, growing * 8, (1 - growing) * 8)
        alive.ring(y, false, ink, force)
        alive.clip(0, y); paint(i)
        alive.clip(y, H); paint(i + 1)
        alive.clip()
        alive.ring(y, true, ink, force)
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
    // longe daqui, só as poses paradas ficam na memória
    const near = new IntersectionObserver(([e]) => arrange(e.isIntersecting ? walker.goal : -1), { rootMargin: '150% 0px' })
    quiet().then(wake)
    const seen = new IntersectionObserver(([e]) => {
      const was = visible
      visible = e.isIntersecting
      if (visible) wake()
      if (visible && !was) { fresh = true; last = performance.now(); frame = requestAnimationFrame(render) }
    }, { rootMargin: '-2px 0px' })
    seen.observe(track)
    return () => { gone = true; stage.removeEventListener('pointermove', hover); stage.removeEventListener('pointerleave', unhover); track.removeEventListener('saindo', leaving); window.removeEventListener('touchstart', down); window.removeEventListener('touchmove', drift); window.removeEventListener('touchend', up); window.removeEventListener('touchcancel', up); sheets.dispose(); cancelAnimationFrame(frame); visible = false; alive.dispose(); resize.disconnect(); near.disconnect(); seen.disconnect() }
  }, [reduceMotion])

  /* Arrastar o cenário para o lado também faz andar uma fase. */
  const drag = useRef<{ x: number; id: number } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a') || e.button !== 0) return
    drag.current = { x: e.clientX, id: e.pointerId }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (drag.current?.id !== e.pointerId) return
    const dx = drag.current.x - e.clientX
    if (Math.abs(dx) < 36) return
    drag.current = null
    guide.current.step(dx > 0 ? 1 : -1)
  }
  const endDrag = () => { drag.current = null }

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

        <div ref={runnerRef} className="xp-runner" role="img" aria-label="Caio caminhando e crescendo, de adolescente a adulto, conforme a página rola" />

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

        <button className="xp-more" data-on={resting !== null || undefined} data-open={open || undefined} tabIndex={resting === null ? -1 : 0} onClick={toggle} aria-expanded={open} aria-controls="historia">
          <span key={tapped} className="xp-tap" aria-hidden="true" />
          <i data-open={open || undefined} aria-hidden="true" />
          <b>{open ? 'Fechar' : 'Ler mais'}</b>
        </button>

        <nav className="xp-line" aria-label="Etapas da carreira">
          <span className="xp-line-track" aria-hidden="true"><span ref={fillRef} /></span>
          {milestones.map((m, i) => (
            <button key={m.id} onClick={() => guide.current.go(i)} aria-current={i === active ? 'step' : undefined} aria-label={`${m.year}: ${m.role}, ${m.company}`}>
              <i aria-hidden="true" />{m.year}
            </button>
          ))}
        </nav>

        <p className="xp-hint" data-hidden={moved || undefined}>Role ou arraste para caminhar</p>
      </div>
    </section>
  )
}
