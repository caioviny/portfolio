import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { motion, useInView, useMotionTemplate, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { areas, certifications, type AreaId, type Certification } from '../data/certifications'
import { setTone } from '../lib/tone'
import CodeEyebrow from './CodeEyebrow'
import './certs.css'

const FILTERS: (AreaId | 'tudo')[] = ['tudo', ...(Object.keys(areas) as AreaId[])]
const STEP_MS = 4200
/** Quantos certificados aparecem atrás do primeiro. */
const DEPTH = 4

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

/** Formação e certificações: um programa que se lê como texto e, linha a linha, tira cada certificado da pilha. */
export default function CertificationsSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const linesRef = useRef<HTMLOListElement>(null)
  const inView = useInView(sectionRef, { amount: 0.5 })
  const calm = useReducedMotion()
  const [filter, setFilter] = useState<AreaId | 'tudo'>('tudo')
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(true)
  const list = useMemo(() => (filter === 'tudo' ? certifications : certifications.filter(c => c.area === filter)), [filter])
  const cert = list[at]
  const color = areas[cert.area].color

  useEffect(() => setTone('certificacoes', color), [color])

  // O programa roda sozinho, uma linha por vez, até a pessoa escolher uma.
  const running = playing && inView && !calm && list.length > 1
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

  const pick = useCallback((i: number) => { setPlaying(false); setAt((i + list.length) % list.length) }, [list.length])
  const choose = (next: AreaId | 'tudo') => { setFilter(next); setAt(0); setPlaying(true) }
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

  return (
    <section id="certificacoes" ref={sectionRef} className="run" style={{ '--tone': color } as CSSProperties} onPointerMove={onMove} aria-label="Formação e certificações">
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
                  <button className="run-play" onClick={() => setPlaying(v => !v)}>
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
              {list.map((c, i) => {
                const place = (i - at + list.length) % list.length
                const leaving = place === list.length - 1 && list.length > 2
                const area = areas[c.area]
                return (
                  <motion.article
                    key={`${filter}-${c.id}`}
                    className="paper"
                    style={{ '--c': area.color, zIndex: leaving ? 50 : 40 - place } as CSSProperties}
                    aria-hidden={place !== 0}
                    initial={false}
                    animate={leaving
                      ? { x: '-46%', y: '-34%', z: 260, rotateZ: -16, rotateX: 30, opacity: 0 }
                      : { x: place * 34, y: place * -30, z: place * -110, rotateZ: 0, rotateX: 0, opacity: place > DEPTH ? 0 : 1 }}
                    transition={calm ? { duration: 0 } : { type: 'spring', stiffness: 130, damping: 20, opacity: { duration: leaving ? 0.34 : 0.3 } }}
                    onClick={() => place > 0 && pick(i)}
                  >
                    <span className="paper-edge" aria-hidden="true" />
                    <div className="paper-face">
                      <p className="paper-area">{area.label}</p>
                      <h3>{c.title}</h3>
                      <p className="paper-what">{c.what}</p>
                      <dl>
                        <div><dt>Onde</dt><dd>{c.issuer}</dd></div>
                        <div><dt>Quando</dt><dd>{c.date}</dd></div>
                      </dl>
                      <svg className="paper-seal" viewBox="0 0 100 124" aria-hidden="true">
                        <path d="M30 78 20 122l17-9 12 11 4-40zM70 78l10 44-17-9-12 11-4-40z" />
                        <g><path d={SEAL} /><circle cx="50" cy="48" r="29" /><path className="tick" d="m37 49 9 9 18-20" /></g>
                      </svg>
                      {place === 0 && <motion.span className="paper-shine" style={{ backgroundImage: shine }} />}
                      <span className="paper-fog" style={{ opacity: Math.min(0.75, place * 0.2) }} aria-hidden="true" />
                    </div>
                  </motion.article>
                )
              })}
            </motion.div>
            {list.length > 1 && (
              <div className="run-nav">
                <button onClick={() => pick(at - 1)} aria-label="Certificado anterior"><ChevronLeft size={20} /></button>
                <span aria-live="polite">{at + 1} de {list.length}</span>
                <button onClick={() => pick(at + 1)} aria-label="Próximo certificado"><ChevronRight size={20} /></button>
                {/* No celular a janela de código não aparece; o controle dela fica aqui. */}
                <button className="run-nav-play" onClick={() => setPlaying(v => !v)} aria-label={playing ? 'Pausar' : 'Passar sozinho'}>
                  {playing ? <Pause size={17} fill="currentColor" aria-hidden="true" /> : <Play size={17} fill="currentColor" aria-hidden="true" />}
                </button>
              </div>
            )}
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
