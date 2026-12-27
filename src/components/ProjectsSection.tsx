import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  AnimatePresence, motion, useInView, useMotionValueEvent, useReducedMotion,
  useMotionValue, useScroll, useSpring, useTransform, type Variants,
} from 'framer-motion'
import { ArrowDown, ChevronLeft, ChevronRight, Maximize2, Minimize2, Play } from 'lucide-react'
import { projects } from '../data/projects'
import ProjectScreen from './ProjectScreen'
import Lightbox from './Lightbox'
import Features from './Features'
import { documentTop, followPage, leap } from '../lib/leap'
import { setTone } from '../lib/tone'
import { Relief } from '../lib/relief'
import { quiet } from '../lib/gpu'
import './projects.css'

const LAST = projects.length - 1
/** Quanto se rola para ir de um projeto ao próximo, em % da altura da janela. */
const STEP_VH = 70
const SLIDE_MS = 3200
const NAV_SPACE = 80
/** Proporção das telas (16:9). */
const RATIO = 0.5625

/** Faz cada projeto "assentar" de frente antes de girar para o próximo. */
function settle(p: number) {
  const base = Math.floor(p)
  const t = Math.min(1, Math.max(0, (p - base - 0.15) / 0.7))
  return base + t * t * (3 - 2 * t)
}

/** Tamanhos do palco, calculados a partir da área disponível. */
function measure(w: number, h: number) {
  const stacked = w < 900 && h > w * 0.8 // celular em pé: tela em cima, texto embaixo
  const scrolls = w < 900 || h < 600 || (w < 1100 && h < 670) // detalhes não cabem inteiros: rolam por dentro
  const content = Math.min(w - (w < 900 ? 40 : 64), Math.max(1200, Math.min(1500, w * 0.76)))
  const left = (w - content) / 2
  const openW = scrolls
    ? Math.min(content, (h * 0.34) / RATIO)
    : Math.max(320, Math.min(content * 0.47, (h - 414) / RATIO))
  const restW = stacked ? Math.min(content * 0.9, (h * 0.34) / RATIO) : Math.min(content * 0.53, (h * 0.52) / RATIO)
  return {
    stacked, scrolls, left, content,
    w: openW, h: openW * RATIO, restScale: restW / openW,
    rest: stacked ? { x: w / 2, y: h * 0.34 } : { x: left + content - restW / 2 - 12, y: h * 0.51 },
    open: { x: scrolls ? w / 2 : left + openW / 2, y: NAV_SPACE + (openW * RATIO) / 2 },
  }
}

const introVariants: Variants = {
  enter: (dir: number) => ({ opacity: 0, y: dir * 90, rotateX: dir * -55 }),
  center: { opacity: 1, y: 0, rotateX: 0, transition: { type: 'spring', stiffness: 170, damping: 24 } },
  exit: (dir: number) => ({ opacity: 0, y: dir * -90, rotateX: dir * 55, transition: { duration: 0.22, ease: 'easeIn' } }),
}

/** Os detalhes chegam do fundo da cena, um depois do outro. */
const detailsVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07, delayChildren: 0.16 } },
  gone: { transition: { staggerChildren: 0.02, staggerDirection: -1 } },
}
const fromDepth: Variants = {
  hidden: { opacity: 0, z: -520, rotateY: -38, x: 90 },
  visible: { opacity: 1, z: 0, rotateY: 0, x: 0, transition: { type: 'spring', stiffness: 120, damping: 20 } },
  gone: { opacity: 0, z: -320, transition: { duration: 0.18 } },
}
const fromFloor: Variants = {
  hidden: { opacity: 0, z: -420, rotateX: -60, y: 110 },
  visible: { opacity: 1, z: 0, rotateX: 0, y: 0, transition: { type: 'spring', stiffness: 130, damping: 20 } },
  gone: { opacity: 0, z: -260, transition: { duration: 0.18 } },
}

export default function ProjectsSection() {
  const trackRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const maximizeRef = useRef<HTMLButtonElement>(null)
  const minimizeRef = useRef<HTMLButtonElement>(null)
  const reduceMotion = useReducedMotion()
  const onScreen = useInView(stageRef, { amount: 0.5 })

  const [size, setSize] = useState(() => measure(window.innerWidth, window.innerHeight))
  const [active, setActive] = useState(0)
  const [direction, setDirection] = useState(1)
  const [openId, setOpenId] = useState<string | null>(null)
  const [slide, setSlide] = useState(0)
  const [zoom, setZoom] = useState(false)

  const project = projects[active]
  const isOpen = openId === project.id
  useEffect(() => setTone('projetos', project.accent), [project.accent])
  const slides = project.images
  const total = slides.length + (project.video ? 1 : 0)

  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return
    const observer = new ResizeObserver(() => setSize(measure(el.clientWidth, el.clientHeight)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  /* ── Rolagem → posição do cilindro ─────────────────────────────── */
  const { scrollYProgress } = useScroll({ target: trackRef, offset: ['start start', 'end end'] })
  // Ao seguir a página pela lateral, o projeto atual fica preso na tela enquanto ela rola, sem passar pelos outros.
  const held = useMotionValue(-1)
  const position = useTransform([scrollYProgress, held], ([v, h]: number[]) => (h >= 0 ? h : settle(v * LAST)))

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    let frame = 0
    const hold = (e: Event) => {
      cancelAnimationFrame(frame)
      const stage = (e as CustomEvent<number>).detail
      held.set(stage)
      setActive(stage)
    }
    // Só solta quando a rolagem já está no projeto preso, ou quando a seção saiu da tela.
    const release = () => {
      const until = performance.now() + 600
      const check = () => {
        const box = track.getBoundingClientRect()
        const away = box.bottom <= 1 || box.top >= window.innerHeight - 1
        if (away || Math.abs(scrollYProgress.get() * LAST - held.get()) < 0.01 || performance.now() > until) held.set(-1)
        else frame = requestAnimationFrame(check)
      }
      frame = requestAnimationFrame(check)
    }
    track.addEventListener('prender-etapa', hold)
    track.addEventListener('soltar-etapa', release)
    return () => {
      cancelAnimationFrame(frame)
      track.removeEventListener('prender-etapa', hold)
      track.removeEventListener('soltar-etapa', release)
    }
  }, [held, scrollYProgress])

  useMotionValueEvent(scrollYProgress, 'change', v => {
    if (held.get() >= 0) return
    const next = Math.min(LAST, Math.max(0, Math.round(v * LAST)))
    if (next === active) return
    setDirection(next > active ? 1 : -1)
    setActive(next)
    setSlide(0)
    setOpenId(null) // rolar para outro projeto fecha o que estava maximizado
  })

  const scrollToProject = useCallback((index: number, behavior: ScrollBehavior = 'smooth') => {
    const track = trackRef.current
    if (!track) return
    const step = (track.offsetHeight - window.innerHeight) / LAST
    window.scrollTo({ top: track.offsetTop + step * index, behavior })
  }, [])

  // Links antigos (/projeto/seeplace) caem aqui como /?projeto=seeplace e abrem o projeto no carrossel.
  useEffect(() => {
    const index = projects.findIndex(p => p.id === new URLSearchParams(window.location.search).get('projeto'))
    if (index < 0) return
    const timer = setTimeout(() => {
      window.history.replaceState(null, '', import.meta.env.BASE_URL)
      scrollToProject(index, 'instant')
      setTimeout(() => setOpenId(projects[index].id), 250)
    }, 80)
    return () => clearTimeout(timer)
  }, [scrollToProject])

  // Outras seções podem pedir para abrir um projeto (as etiquetas da Experiência fazem isso).
  useEffect(() => {
    const onOpen = (e: Event) => {
      const index = projects.findIndex(p => p.id === (e as CustomEvent<string>).detail)
      const track = trackRef.current
      if (index < 0 || !track) return
      leap(documentTop(track) + ((track.offsetHeight - window.innerHeight) / LAST) * index, projects[index].accent)
      const until = performance.now() + 3000
      const wait = () => {
        if (Math.abs(scrollYProgress.get() * LAST - index) < 0.01) setOpenId(projects[index].id)
        else if (performance.now() < until) setTimeout(wait, 80)
      }
      setTimeout(wait, 300)
    }
    window.addEventListener('abrir-projeto', onOpen)
    return () => window.removeEventListener('abrir-projeto', onOpen)
  }, [scrollToProject, scrollYProgress])

  // No toque a rolagem é livre: quando para no meio do caminho, encaixa no projeto mais próximo.
  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return
    let timer = 0
    let touching = false
    const check = () => {
      const raw = scrollYProgress.get() * LAST
      if (touching || raw <= 0 || raw >= LAST) return
      if (Math.abs(raw - Math.round(raw)) > 0.02) scrollToProject(Math.round(raw))
    }
    const later = () => { clearTimeout(timer); timer = window.setTimeout(check, 140) }
    const start = () => { touching = true }
    const end = () => { touching = false; later() }
    window.addEventListener('scroll', later, { passive: true })
    window.addEventListener('touchstart', start, { passive: true })
    window.addEventListener('touchend', end, { passive: true })
    window.addEventListener('touchcancel', end, { passive: true })
    return () => {
      clearTimeout(timer)
      window.removeEventListener('scroll', later)
      window.removeEventListener('touchstart', start)
      window.removeEventListener('touchend', end)
      window.removeEventListener('touchcancel', end)
    }
  }, [scrollYProgress, scrollToProject])

  const nextSection = () => { if (trackRef.current) followPage(trackRef.current, 1, active) }

  /* ── Maximizar / minimizar ─────────────────────────────────────── */
  const openAmount = useSpring(0, { stiffness: 130, damping: 22 })
  useEffect(() => {
    if (reduceMotion) openAmount.jump(isOpen ? 1 : 0)
    else openAmount.set(isOpen ? 1 : 0)
  }, [isOpen, openAmount, reduceMotion])

  const maximize = () => {
    scrollToProject(active)
    setOpenId(project.id)
    setTimeout(() => minimizeRef.current?.focus({ preventScroll: true }), 60)
  }
  const minimize = useCallback(() => {
    setOpenId(null)
    setSlide(0)
    setTimeout(() => maximizeRef.current?.focus({ preventScroll: true }), 60)
  }, [])

  useEffect(() => {
    if (!onScreen || zoom) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) return minimize()
      if (isOpen && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        if ((e.target as HTMLElement).tagName === 'VIDEO') return
        return setSlide(s => (s + (e.key === 'ArrowRight' ? 1 : -1) + total) % total)
      }
      const move = e.key === 'ArrowDown' || e.key === 'PageDown' ? 1 : e.key === 'ArrowUp' || e.key === 'PageUp' ? -1 : 0
      const next = active + move
      if (!move || next < 0 || next > LAST) return
      e.preventDefault()
      scrollToProject(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onScreen, zoom, isOpen, active, total, minimize, scrollToProject])

  // Minimizado, as fotos passam sozinhas. Maximizado, quem controla é a pessoa.
  useEffect(() => {
    if (isOpen || !onScreen || reduceMotion || slides.length < 2) return
    const timer = setInterval(() => setSlide(s => (s + 1) % slides.length), SLIDE_MS)
    return () => clearInterval(timer)
  }, [isOpen, onScreen, reduceMotion, slides.length, active])

  /* ── Câmera ────────────────────────────────────────────────────── */
  const pointerX = useSpring(0, { stiffness: 90, damping: 18 })
  const pointerY = useSpring(0, { stiffness: 90, damping: 18 })
  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || reduceMotion) return
    pointerX.set(e.clientX / window.innerWidth - 0.5)
    pointerY.set(e.clientY / window.innerHeight - 0.5)
  }

  const x = useTransform(openAmount, [0, 1], [size.rest.x, size.open.x])
  const y = useTransform(openAmount, [0, 1], [size.rest.y, size.open.y])
  const scale = useTransform(openAmount, [0, 1], [size.restScale, 1])
  const radius = size.h * 0.5 / Math.tan((21 * Math.PI) / 180) + 46
  const restTurn = size.stacked ? -12 : -24
  const drum = useTransform([openAmount, pointerX, pointerY], ([o, px, py]: number[]) =>
    `rotateY(${restTurn * (1 - o) + px * (14 - o * 8)}deg) rotateX(${(5 - py * 10) * (1 - o * 0.6) - 2 * o}deg) translateZ(${-radius}px)`)
  const detailsTurn = useTransform([pointerX, pointerY], ([px, py]: number[]) =>
    `rotateY(${px * 7}deg) rotateX(${-py * 5}deg)`)

  /* ── Relevo do fundo: em movimento contínuo enquanto a seção está na tela ── */
  const groundRef = useRef<HTMLCanvasElement>(null)
  const accent = useRef(project.accent)
  useEffect(() => { accent.current = project.accent }, [project.accent])
  useEffect(() => {
    const canvas = groundRef.current!
    let relief: Relief | null = null, made = false, gone = false
    const make = () => { if (!made && !gone) { made = true; relief = Relief.create(canvas) } }
    quiet().then(make)
    let frame = 0, last = performance.now(), time = 12, dpr = 1, density = 0, visible = false
    const fit = () => {
      density = window.devicePixelRatio || 1
      dpr = Math.min(density, canvas.clientWidth < 900 ? 2 : 1.5)
      canvas.width = Math.round(canvas.clientWidth * dpr)
      canvas.height = Math.round(canvas.clientHeight * dpr)
    }
    const paint = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (density !== (window.devicePixelRatio || 1)) fit()
      if (!reduceMotion) time += dt
      relief?.draw({ time, dt: reduceMotion ? 1 : dt, accent: accent.current, shift: position.get(), sway: pointerX.get(), open: openAmount.get(), dpr })
      if (visible) frame = requestAnimationFrame(paint)
    }
    const resize = new ResizeObserver(fit)
    resize.observe(canvas)
    fit()
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      cancelAnimationFrame(frame)
      if (visible) { make(); last = performance.now(); frame = requestAnimationFrame(paint) }
    })
    seen.observe(canvas)
    return () => { gone = true; visible = false; cancelAnimationFrame(frame); resize.disconnect(); seen.disconnect(); relief?.dispose() }
  }, [reduceMotion, position, openAmount, pointerX])

  const caption = slide < slides.length ? project.captions?.[slide] : 'Demonstração em vídeo'
  const canZoom = isOpen && slide < slides.length

  return (
    <section
      id="projetos"
      ref={trackRef}
      className="p3-track"
      data-snap-steps={projects.length}
      data-snap-page={size.stacked ? 'bottom' : 'left'}
      style={{ height: `calc(${LAST * STEP_VH}vh + 100vh)`, '--accent': project.accent } as React.CSSProperties}
      aria-label="Meus projetos"
    >
      <div
        ref={stageRef}
        className={`p3-stage${isOpen ? ' is-open' : ''}${size.stacked ? ' is-stacked' : ''}${size.scrolls ? ' is-scrolling' : ''}`}
        style={{ '--accent': project.accent } as React.CSSProperties}
        onPointerMove={onPointerMove}
      >
        <canvas ref={groundRef} className="p3-ground" aria-hidden="true" />

        {/* Cilindro 3D com as telas */}
        <motion.div className="p3-scene" style={{ x, y, scale, width: size.w, height: size.h, marginLeft: -size.w / 2, marginTop: -size.h / 2 }}>
          <motion.div className="p3-drum" style={{ transform: drum }}>
            {projects.map((p, i) => (
              <ProjectScreen
                key={p.id}
                project={p}
                index={i}
                position={position}
                open={openAmount}
                radius={radius}
                hideNext={size.stacked}
                slide={i === active ? slide : 0}
                isFront={i === active}
                isOpen={i === active && isOpen}
                loadImages={Math.abs(i - active) <= 2}
                onClick={() => (i !== active ? scrollToProject(i) : canZoom ? setZoom(true) : !isOpen && maximize())}
              />
            ))}
          </motion.div>
        </motion.div>

        {/* Minimizado: nome, legenda curta e lista de projetos */}
        <div
          className="p3-side"
          style={size.stacked
            ? { left: size.left, width: size.content, top: size.rest.y + (size.h * size.restScale) / 2 + 28 }
            : { left: size.left, width: size.content * 0.4 }}
        >
          <AnimatePresence>
            {!isOpen && (
              <motion.h2 className="p3-heading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>Meus Projetos</motion.h2>
            )}
          </AnimatePresence>
          <div className="p3-intro-slot">
            <AnimatePresence mode="popLayout" custom={direction} initial={false}>
              {!isOpen && (
                <motion.div
                  key={project.id}
                  className="p3-intro"
                  custom={direction}
                  variants={introVariants}
                  initial={reduceMotion ? false : 'enter'}
                  animate="center"
                  exit="exit"
                >
                  <h3 className="p3-name">{project.name}</h3>
                  <p className="p3-kind">{project.kind}</p>
                  <p className="p3-short">{project.description}</p>
                  <button ref={maximizeRef} className="p3-button" onClick={maximize} aria-expanded={false}>
                    <Maximize2 size={17} aria-hidden="true" /> Maximizar projeto
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {!isOpen && (
          <nav className="p3-index" aria-label="Ir para um projeto" style={{ left: size.left, width: size.stacked ? size.content : size.content * 0.4 }}>
            {projects.map((p, i) => (
              <button key={p.id} onClick={() => scrollToProject(i)} aria-current={i === active ? 'true' : undefined} aria-label={p.name}>
                <span>{p.name}</span>
              </button>
            ))}
            <button className="p3-next" onClick={nextSection}>
              <span>Próxima seção</span><ArrowDown size={16} aria-hidden="true" />
            </button>
          </nav>
        )}

        {/* Maximizado: tudo sobre o projeto, na mesma tela */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              key={project.id}
              className="p3-details"
              style={{
                left: size.left,
                width: size.content,
                '--screen-w': `${size.w}px`,
                '--screen-h': `${size.h}px`,
              } as React.CSSProperties}
              variants={detailsVariants}
              initial={reduceMotion ? 'visible' : 'hidden'}
              animate="visible"
              exit="gone"
            >
              <motion.div className="p3-details-turn" style={{ transform: detailsTurn }}>
                <motion.div className="p3-controls" variants={fromDepth}>
                  {total > 1 && (
                    <>
                      <button onClick={() => setSlide(s => (s - 1 + total) % total)} aria-label="Imagem anterior"><ChevronLeft size={18} /></button>
                      <button onClick={() => setSlide(s => (s + 1) % total)} aria-label="Próxima imagem"><ChevronRight size={18} /></button>
                      <span className="p3-count">{slide + 1}/{total}</span>
                    </>
                  )}
                  <span className="p3-caption" aria-live="polite">{caption}</span>
                  {project.video && slide !== slides.length && (
                    <button className="p3-video" onClick={() => setSlide(slides.length)}><Play size={15} aria-hidden="true" /> Ver vídeo</button>
                  )}
                </motion.div>

                <div className="p3-scroll" data-scroll-inner>
                  <motion.div className="p3-about" variants={fromDepth}>
                    <div className="p3-about-top">
                      <div>
                        <h3 className="p3-name">{project.name}</h3>
                        <p className="p3-kind">{project.kind}</p>
                      </div>
                      <button ref={minimizeRef} className="p3-button is-quiet" onClick={minimize} aria-expanded={true}>
                        <Minimize2 size={17} aria-hidden="true" /> Minimizar
                      </button>
                    </div>
                    <p className="p3-long">{project.details}</p>
                  </motion.div>

                  <div className="p3-more">
                    <motion.div className="p3-tech" variants={fromFloor}>
                      <h4>Tecnologias</h4>
                      <ul>{project.technologies.map(t => <li key={t}><span><b>{t}</b><b aria-hidden="true">{t}</b></span></li>)}</ul>
                    </motion.div>
                    <motion.div className="p3-features" variants={fromFloor}>
                      <h4>Funcionalidades</h4>
                      <Features id={project.id} />
                    </motion.div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Lightbox
        images={slides}
        currentIndex={Math.min(slide, slides.length - 1)}
        isOpen={zoom}
        onClose={() => setZoom(false)}
        onPrev={() => setSlide(s => (s - 1 + slides.length) % slides.length)}
        onNext={() => setSlide(s => (s + 1) % slides.length)}
        onGoTo={setSlide}
        title={project.name}
        isMobile={project.isMobile}
      />
    </section>
  )
}
