import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { motion, useInView, useMotionTemplate, useReducedMotion, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { areas, certifications, type AreaId, type Certification } from '../data/certifications'
import { documentTop } from '../lib/leap'
import { setTone } from '../lib/tone'
import CodeEyebrow from './CodeEyebrow'
import './certs.css'

const FILTERS: (AreaId | 'tudo')[] = ['tudo', ...(Object.keys(areas) as AreaId[])]
const STEP_MS = 4200
/** Quantos certificados aparecem atrás do primeiro. */
const DEPTH = 4
/** No celular a seção fica presa na tela e a rolagem passa os certificados: quanto de tela rola para cada um. */
const NARROW = '(max-width: 900px)'
const SCROLL_STEP = 32 // svh
const watchNarrow = (notify: () => void) => { const q = window.matchMedia(NARROW); q.addEventListener('change', notify); return () => q.removeEventListener('change', notify) }

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v))
const smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }

/** Posição de um certificado na pilha. `flow` é o certificado da frente e anda em fração: 2,4 está entre o terceiro e o quarto. */
function poseOf(i: number, count: number, flow: number, loop: boolean) {
  const place = loop && count > 1 ? (((i - flow) % count) + count) % count : i - flow
  // Quanto do cartão já saiu: ele voa para fora e, quando a pilha dá a volta, reaparece no fundo.
  const out = loop && count > 1 ? (place > count - 1 ? count - place : 0) : clamp(-place)
  if (out > 0 && (out < 0.62 || !loop)) {
    const t = smooth(out)
    return { transform: `translate3d(${-52 * t}%, ${-30 * t}%, ${190 * t}px) rotateZ(${-15 * t}deg) rotateX(${26 * t}deg)`, opacity: 1 - smooth((out - 0.22) / 0.38), zIndex: 50, fog: 0 }
  }
  const p = Math.max(0, place)
  const back = out > 0 ? smooth((out - 0.62) / 0.38) : 1
  return { transform: `translate3d(${p * 34}px, ${p * -30}px, ${p * -110}px)`, opacity: clamp(DEPTH + 1 - p) * back, zIndex: 40 - Math.ceil(p), fog: Math.min(0.75, p * 0.2) }
}

/** Uma linha do programa: parece código, mas se lê como uma frase. */
function Line({ cert, n, on, onPick }: { cert: Certification; n: number; on: boolean; onPick: () => void }) {
  return (
    <li>
      <button className="run-line" data-on={on || undefined} style={{ '--c': areas[cert.area].color } as CSSProperties} aria-pressed={on} onClick={onPick}>
        <span className="run-n" aria-hidden="true">{on ? <Play size={11} fill="currentColor" /> : n}</span>
        <code>
          <span className="t-who">caio</span><span className="t-p">.</span><span className="t-do">aprendeu</span><span className="t-p">(</span>
          <span className="t-str">"{cert.title}"</span><span className="t-p">)</span>
          <span className="t-note"> // {cert.issuer}, {cert.year}</span>
        </code>
      </button>
    </li>
  )
}

interface PaperProps { cert: Certification; i: number; count: number; front: boolean; loop: boolean; flow: MotionValue<number>; shine: MotionValue<string>; onPick: () => void }

function Paper({ cert, i, count, front, loop, flow, shine, onPick }: PaperProps) {
  const pose = useTransform(flow, v => poseOf(i, count, v, loop))
  const transform = useTransform(pose, p => p.transform), opacity = useTransform(pose, p => p.opacity), zIndex = useTransform(pose, p => p.zIndex), fog = useTransform(pose, p => p.fog)
  const visibility = useTransform(pose, p => (p.opacity > 0.01 ? 'visible' : 'hidden'))
  const area = areas[cert.area]
  return (
    <motion.article className="paper" style={{ ['--c' as string]: area.color, transform, opacity, zIndex, visibility }} aria-hidden={!front} onClick={() => { if (!front) onPick() }}>
      <span className="paper-edge" aria-hidden="true" />
      <div className="paper-face">
        <p className="paper-area">{area.label}</p>
        <h3>{cert.title}</h3>
        <p className="paper-what">{cert.what}</p>
        <dl>
          <div><dt>Onde</dt><dd>{cert.issuer}</dd></div>
          <div><dt>Quando</dt><dd>{cert.date}</dd></div>
        </dl>
        <svg className="paper-seal" viewBox="0 0 100 124" aria-hidden="true">
          <path d="M30 78 20 122l17-9 12 11 4-40zM70 78l10 44-17-9-12 11-4-40z" />
          <g><path d={SEAL} /><circle cx="50" cy="48" r="29" /><path className="tick" d="m37 49 9 9 18-20" /></g>
        </svg>
        {front && <motion.span className="paper-shine" style={{ backgroundImage: shine }} />}
        <motion.span className="paper-fog" style={{ opacity: fog }} aria-hidden="true" />
      </div>
    </motion.article>
  )
}

/** Formação e certificações: um programa que se lê como texto e, linha a linha, tira cada certificado da pilha. */
export default function CertificationsSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const linesRef = useRef<HTMLOListElement>(null)
  const inView = useInView(sectionRef, { amount: 0.5 })
  const calm = useReducedMotion()
  const scrub = useSyncExternalStore(watchNarrow, () => window.matchMedia(NARROW).matches)
  const pinRef = useRef<HTMLDivElement>(null)
  const flow = useSpring(0, { stiffness: 190, damping: 27, mass: 0.8 })
  const [filter, setFilter] = useState<AreaId | 'tudo'>('tudo')
  const [at, setAt] = useState(0)
  // null: ninguém escolheu ainda, então roda sozinho, a não ser com "reduzir movimento" ligado.
  const [chosen, setChosen] = useState<boolean | null>(null)
  const playing = chosen ?? !calm
  const list = useMemo(() => (filter === 'tudo' ? certifications : certifications.filter(c => c.area === filter)), [filter])
  const cert = list[at]
  const color = areas[cert.area].color

  useEffect(() => setTone('certificacoes', color), [color])

  // O programa roda sozinho, uma linha por vez, até a pessoa escolher uma.
  const running = playing && inView && !scrub && list.length > 1
  useEffect(() => {
    if (!running) return
    const timer = setTimeout(() => setAt(i => (i + 1) % list.length), STEP_MS)
    return () => clearTimeout(timer)
  }, [running, at, list.length])

  // Mantém a linha atual à vista, sem mexer na página.
  useEffect(() => {
    const box = linesRef.current, line = box?.children[at] as HTMLElement | undefined
    if (!box || !line || box.scrollHeight <= box.clientHeight) return
    box.scrollTo({ top: line.offsetTop - box.clientHeight / 2 + line.offsetHeight / 2, behavior: calm ? 'instant' : 'smooth' })
  }, [at, calm])

  /* Computador: a pilha gira pelo caminho mais curto até o certificado escolhido. */
  const target = useRef(0)
  useEffect(() => {
    if (scrub) return
    const n = list.length, gap = (((at - target.current) % n) + n) % n
    target.current += gap > n / 2 ? gap - n : gap
    if (calm) flow.jump(target.current); else flow.set(target.current)
  }, [at, list, scrub, calm, flow])

  /* Celular: a rolagem leva a pilha, na velocidade do dedo. Cada certificado para um pouco na frente antes de sair. */
  useEffect(() => {
    if (!scrub) return
    const section = sectionRef.current!, pin = pinRef.current!
    const follow = () => {
      const travel = section.offsetHeight - pin.offsetHeight, last = list.length - 1
      const at = travel > 0 ? clamp(-section.getBoundingClientRect().top / travel) * last : 0
      const whole = Math.min(last, Math.floor(at)), next = whole + smooth((at - whole - 0.2) / 0.75)
      if (calm) flow.jump(Math.round(next)); else flow.set(next)
      setAt(Math.round(next))
    }
    follow()
    window.addEventListener('scroll', follow, { passive: true })
    window.addEventListener('resize', follow)
    return () => { window.removeEventListener('scroll', follow); window.removeEventListener('resize', follow) }
  }, [scrub, list, calm, flow])

  const scrollToCard = (i: number, behavior: ScrollBehavior) => {
    const section = sectionRef.current!, travel = section.offsetHeight - pinRef.current!.offsetHeight
    window.scrollTo({ top: documentTop(section) + (travel * i) / Math.max(1, list.length - 1), behavior })
  }
  const pick = (i: number) => {
    if (scrub) return scrollToCard(clamp(i, 0, list.length - 1), calm ? 'instant' : 'smooth')
    setChosen(false)
    setAt((i + list.length) % list.length)
  }
  const choose = (next: AreaId | 'tudo') => {
    if (scrub) scrollToCard(0, 'instant')
    setFilter(next); setAt(0); setChosen(null)
    target.current = 0; flow.jump(0)
  }
  /** O play já passa para o próximo na hora, para dar para ver que funcionou. */
  const toggle = () => { setChosen(!playing); if (!playing) setAt(i => (i + 1) % list.length) }
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    pick(at + (e.key === 'ArrowRight' ? 1 : -1))
  }

  /* A cena inteira segue o mouse, e um brilho passa pelo papel. */
  const px = useSpring(0, { stiffness: 90, damping: 18 }), py = useSpring(0, { stiffness: 90, damping: 18 })
  const editorTurn = useTransform([px, py], ([x, y]: number[]) => `rotateY(${11 + x * 8}deg) rotateX(${3 - y * 6}deg)`)
  const deckTurn = useTransform([px, py], ([x, y]: number[]) => `rotateY(${-15 + x * 14}deg) rotateX(${5 - y * 10}deg)`)
  const shineX = useTransform(px, v => `${50 + v * 110}%`), shineY = useTransform(py, v => `${50 + v * 110}%`)
  const shine = useMotionTemplate`radial-gradient(420px circle at ${shineX} ${shineY}, rgb(255 255 255 / 0.55), transparent 65%)`
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || calm) return
    px.set(e.clientX / window.innerWidth - 0.5)
    py.set(e.clientY / window.innerHeight - 0.5)
  }

  const height = scrub ? `${100 + (list.length - 1) * SCROLL_STEP}svh` : undefined
  return (
    <section id="certificacoes" ref={sectionRef} className="run" style={{ '--tone': color, height } as CSSProperties} onPointerMove={onMove} aria-label="Formação e certificações">
      <div className="run-pin" ref={pinRef}>
      <div className="run-floor" aria-hidden="true"><i /></div>

      <div className="run-inner">
        <header className="run-head">
          <CodeEyebrow command="rodar certificacoes" dark align="left" />
          <h2>Formação e certificações</h2>
        </header>

        <div className="run-filters" role="group" aria-label="Filtrar por assunto">
          {FILTERS.map(id => (
            <button key={id} aria-pressed={filter === id} style={{ '--c': id === 'tudo' ? '#fff' : areas[id].color } as CSSProperties} onClick={() => choose(id)}>
              {id === 'tudo' ? 'Tudo' : areas[id].label}
              <b>{id === 'tudo' ? certifications.length : certifications.filter(c => c.area === id).length}</b>
            </button>
          ))}
        </div>

        <div className="run-stage">
          <div className="run-left">
            <motion.div className="run-editor" style={{ transform: calm ? undefined : editorTurn }}>
              <div className="editor-bar on-dark">
                <span className="editor-dots" aria-hidden="true"><i /><i /><i /></span>
                <span className="editor-file">caio.aprendeu</span>
                {list.length > 1 && (
                  <button className="run-play" onClick={toggle}>
                    {playing ? <><Pause size={13} fill="currentColor" aria-hidden="true" /> Pausar</> : <><Play size={13} fill="currentColor" aria-hidden="true" /> Rodar</>}
                  </button>
                )}
              </div>
              <ol ref={linesRef} className="run-lines" data-scroll-inner>
                {list.map((c, i) => <Line key={c.id} cert={c} n={i + 1} on={i === at} onPick={() => pick(i)} />)}
              </ol>
              <div className="run-progress" aria-hidden="true"><i key={`${filter}-${at}`} data-run={running || undefined} style={{ animationDuration: `${STEP_MS}ms` }} /></div>
            </motion.div>
          </div>

          <div className="run-right" onKeyDown={onKey}>
            <motion.div className="run-deck" style={{ transform: calm ? undefined : deckTurn }}>
              {list.map((c, i) => <Paper key={`${filter}-${c.id}`} cert={c} i={i} count={list.length} front={i === at} loop={!scrub} flow={flow} shine={shine} onPick={() => pick(i)} />)}
            </motion.div>
            {list.length > 1 && (
              <div className="run-nav">
                <button onClick={() => pick(at - 1)} aria-label="Certificado anterior" disabled={scrub && at === 0}><ChevronLeft size={20} /></button>
                <span aria-live="polite">{at + 1} de {list.length}</span>
                <button onClick={() => pick(at + 1)} aria-label="Próximo certificado" disabled={scrub && at === list.length - 1}><ChevronRight size={20} /></button>
              </div>
            )}
          </div>
        </div>
      </div>
      </div>
    </section>
  )
}

/** Contorno ondulado do selo. */
const SEAL = (() => {
  const points = Array.from({ length: 128 }, (_, i) => {
    const a = (i / 128) * Math.PI * 2, r = 41 + 3.4 * Math.cos(a * 16)
    return `${(50 + r * Math.cos(a)).toFixed(1)} ${(48 + r * Math.sin(a)).toFixed(1)}`
  })
  return `M${points.join('L')}Z`
})()
