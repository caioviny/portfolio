import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { milestones } from '../data/experiences'
import './experience.css'

import run0 from '../assets/corrida/fase-0.webp'
import run1 from '../assets/corrida/fase-1.webp'
import run2 from '../assets/corrida/fase-2.webp'
import run3 from '../assets/corrida/fase-3.webp'
import still0 from '../assets/corrida/parado-0.webp'
import still1 from '../assets/corrida/parado-1.webp'
import still2 from '../assets/corrida/parado-2.webp'
import still3 from '../assets/corrida/parado-3.webp'
import scenery0 from '../assets/corrida/cenario-senai.webp'
import scenery1 from '../assets/corrida/cenario-mj.webp'
import scenery2 from '../assets/corrida/cenario-tubomills.webp'
import scenery3 from '../assets/corrida/cenario-metro.webp'

/** Folhas com os quadros da corrida (render em Blender) e a pose parada de cada fase. */
const RUN = [run0, run1, run2, run3]
const STILL = [still0, still1, still2, still3]
const SCENERY = [scenery0, scenery1, scenery2, scenery3]
const COLS = 6
const FRAMES = 18
/** Altura do adulto e linha do chão dentro de cada quadro, em fração da altura do quadro. */
const PERSON = 0.885
const GROUND = 0.968
/** Metros percorridos em um ciclo da corrida, para o pé não escorregar no chão. */
const STRIDE = 2.36
const HEIGHT = 1.78
/** O modelo do jovem é um adulto; aqui ele aparece um pouco menor. */
const GROWTH = [1, 0.93, 0.98, 1]
const LAST = milestones.length - 1
const SKY = ['#F9DCC2', '#FBE8C3', '#DCE4FB', '#E0F0EC']
const EARTH = ['#EBB48A', '#EBC67F', '#AEBDF0', '#9FCFC3']
const INK = ['#8E3B1C', '#7C5208', '#3B36A8', '#0B5F57']

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const mix = (list: string[], p: number) => {
  const i = Math.min(list.length - 2, Math.floor(p))
  const a = rgb(list[i]), b = rgb(list[i + 1]), t = smooth(0.25, 0.75, p - i)
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * t)).join(' ')})`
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
  const groundRef = useRef<HTMLDivElement>(null)
  const fillRef = useRef<HTMLSpanElement>(null)
  const [active, setActive] = useState(0)
  const [moved, setMoved] = useState(false)
  const reduceMotion = useReducedMotion()
  const milestone = milestones[active]

  const scrollToStage = useCallback((i: number) => {
    const track = trackRef.current
    if (!track) return
    window.scrollTo({ top: track.offsetTop + ((track.offsetHeight - window.innerHeight) * i) / LAST, behavior: 'smooth' })
  }, [])

  useEffect(() => {
    const track = trackRef.current!, stage = stageRef.current!, canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const runs: (HTMLImageElement | undefined)[] = []
    const stills: (HTMLImageElement | undefined)[] = []
    let requested = false
    let frame = 0, last = 0, visible = false
    let position = -1, phase = 0, running = 0, facing = 1, still = 0
    let stacked = false
    let w = 0, h = 0, unit = 1, segment = 1, shown = 0

    const request = async () => {
      if (requested) return
      requested = true
      for (let i = 0; i <= LAST; i++) {
        load(STILL[i]).then(img => { stills[i] = img }, () => {})
        await load(RUN[i]).then(img => { runs[i] = img }, () => {})
      }
    }

    const measure = () => {
      w = stage.clientWidth
      h = stage.clientHeight
      const narrow = w < 900 && h > w
      stacked = narrow
      // pixels por metro: o adulto ocupa parte fixa da altura da tela
      unit = (h * (narrow ? 0.40 : 0.66)) / HEIGHT
      segment = Math.max(w * 1.25, unit * 7.5)
      stage.style.setProperty('--unit', `${unit}px`)
      stage.style.setProperty('--segment', `${segment}px`)
      const frameH = (unit * HEIGHT) / PERSON
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const box = { h: frameH, w: (frameH * 840) / 900 }
      canvas.style.width = `${box.w}px`
      canvas.style.height = `${box.h}px`
      canvas.width = Math.round(Math.min(840, box.w * dpr))
      canvas.height = Math.round((canvas.width * 900) / 840)
    }

    const drawPerson = (i: number, alpha: number, scale: number) => {
      const W = canvas.width, H = canvas.height
      const dw = W * scale, dh = H * scale
      const dx = (W - dw) / 2, dy = H * GROUND * (1 - scale)
      const sheet = runs[i], pose = stills[i]
      if (sheet && still < 1) {
        const n = Math.floor((((phase % 1) + 1) % 1) * FRAMES) % FRAMES
        const cw = sheet.naturalWidth / COLS, ch = sheet.naturalHeight / (FRAMES / COLS)
        ctx.globalAlpha = alpha * (pose ? 1 - Math.max(0, still - 0.35) / 0.65 : 1)
        ctx.drawImage(sheet, (n % COLS) * cw, Math.floor(n / COLS) * ch, cw, ch, dx, dy, dw, dh)
      }
      if (pose && (still > 0 || !sheet)) {
        // respiração quase imperceptível
        const breathe = reduceMotion ? 0 : Math.sin(last / 620) * 0.0022 * dh
        ctx.globalAlpha = alpha * (sheet ? Math.min(1, still / 0.65) : 1)
        ctx.drawImage(pose, dx, dy - breathe, dw, dh + breathe * 0.97)
      }
    }

    const render = (now: number) => {
      if (!worldRef.current) return
      const dt = clamp((now - last) / 1000, 0.001, 0.05)
      last = now
      const room = track.offsetHeight - h
      const target = clamp((window.scrollY - track.offsetTop) / room) * LAST
      const before = position < 0 ? target : position
      position = position < 0 || reduceMotion ? target : before + (target - before) * (1 - Math.exp(-dt * 7))
      if (Math.abs(target - position) < 0.0004) position = target
      position = clamp(position, 0, LAST)

      const metres = ((position - before) * segment) / unit
      const speed = Math.abs(metres) / dt
      // rolagem muito rápida não vira borrão: a passada tem um ritmo máximo
      phase += Math.min(Math.abs(metres) / STRIDE, dt * 2.3)
      running += ((speed > 0.12 ? 1 : 0) - running) * (1 - Math.exp(-dt * (speed > 0.12 ? 22 : 7)))
      still = reduceMotion ? 1 : clamp((0.55 - running) / 0.55)
      if (speed > 0.3) facing = metres < 0 ? -1 : 1
      else if (still === 1) facing = 1

      const i = Math.min(LAST - 1, Math.floor(position))
      const t = smooth(0.42, 0.58, position - i)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      // durante a virada o menino estica até a altura do próximo
      const tall = [1.36, 1.66, 1.74, 1.78]
      const size = tall[i] + (tall[i + 1] - tall[i]) * t
      if (t < 1) drawPerson(i, t < 0.5 ? 1 : 1 - (t - 0.5) * 2, GROWTH[i] * (size / tall[i]))
      if (t > 0) drawPerson(i + 1, t > 0.5 ? 1 : t * 2, GROWTH[i + 1] * (size / tall[i + 1]))
      ctx.globalAlpha = 1
      canvas.style.transform = `translateX(-50%) scaleX(${facing})`

      const x = position * segment
      worldRef.current!.style.transform = `translate3d(${-x}px,0,0)`
      // no computador o texto fica à esquerda: o cenário some antes de passar por trás dele
      if (!stacked) {
        Array.from(worldRef.current!.children).forEach((el, k) => {
          const img = el as HTMLImageElement
          const middle = k * segment - x + img.offsetWidth * 0.46
          img.style.opacity = String(smooth(-w * 0.27, -w * 0.08, middle))
        })
      }
      yearsRef.current!.style.transform = `translate3d(${-x * 0.62}px,0,0)`
      groundRef.current!.style.setProperty('--shift', `${-x}px`)
      stage.style.setProperty('--sky', mix(SKY, Math.min(position, LAST - 0.0001)))
      stage.style.setProperty('--earth', mix(EARTH, Math.min(position, LAST - 0.0001)))
      stage.style.setProperty('--ink', mix(INK, Math.min(position, LAST - 0.0001)))
      fillRef.current!.style.transform = `scaleX(${position / LAST})`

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
    <section id="experiencia" ref={trackRef} className="xp-track" data-snap-steps={milestones.length} data-snap-duration={1500} style={{ height: `${LAST * 100 + 100}vh` }} aria-label="Experiência profissional">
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

        <div ref={groundRef} className="xp-ground" aria-hidden="true"><div /></div>

        <div ref={worldRef} className="xp-world" aria-hidden="true">
          {SCENERY.map((src, i) => (
            <img key={src} src={src} alt="" loading="lazy" draggable={false} data-id={milestones[i].id} style={{ '--i': i } as React.CSSProperties} />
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
                        <button onClick={() => window.dispatchEvent(new CustomEvent('abrir-projeto', { detail: tag.project }))} aria-label={`Ver o projeto ${tag.label}`}>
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
