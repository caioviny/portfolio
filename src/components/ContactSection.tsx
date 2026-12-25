import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { useReducedMotion } from 'framer-motion'
import { Check, Copy, FileDown, Github, Mail } from 'lucide-react'
import { fitQuad } from '../lib/quad'
import scene from '../assets/contato/cena.webp'
import thumbSheet from '../assets/contato/polegar.webp'
import portrait from '../assets/contato/eu.webp'
import contours from '../assets/contato/curvas.svg'
import './contact.css'

const EMAIL = 'caiotdev@gmail.com'
const RESUME = `${import.meta.env.BASE_URL}curriculo-caio-tavares.pdf`
const LinkedinMark = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M4.5 3a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6ZM3 8.300h3.100V21H3V8.300Zm5.1 0h3v1.800h.1c.4-.8 1.5-2 3.4-2 3.6 0 4.3 2.3 4.3 5.300V21h-3.100v-6.700c0-1.6 0-3.5-2.1-3.500s-2.5 1.7-2.5 3.400V21H8.100V8.300Z" />
  </svg>
)
const ROWS: { label: string; value: string; href: string; color: string; opening: string; icon: ReactNode; file?: boolean }[] = [
  { label: 'E-mail', value: EMAIL, href: `mailto:${EMAIL}`, color: '#2F7BFF', opening: 'Abrindo o e-mail', icon: <Mail aria-hidden="true" /> },
  { label: 'LinkedIn', value: 'in/caio-t-665bb9288', href: 'https://www.linkedin.com/in/caio-t-665bb9288/', color: '#0A66C2', opening: 'Abrindo o LinkedIn', icon: <LinkedinMark /> },
  { label: 'GitHub', value: '@caioviny', href: 'https://github.com/caioviny', color: '#3A4358', opening: 'Abrindo o GitHub', icon: <Github aria-hidden="true" /> },
  { label: 'Currículo', value: 'Baixar em PDF', href: RESUME, color: '#1E9E6A', opening: 'Baixando o currículo', icon: <FileDown aria-hidden="true" />, file: true },
]

/**
 * A cena é uma imagem de 2400 x 1080 com as mãos e o aparelho. A tela é HTML encaixado nos quatro cantos do vidro,
 * e por cima vem o polegar direito: 5 quadros por linha para deslizar e mais um, por linha, encostando no vidro.
 */
const SCENE = { w: 2400, h: 1080 }
const GLASS: [number, number][] = [[1257.51, 126.87], [1622.65, 126.87], [1625.27, 920.84], [1254.88, 920.84]]
const PHONE = { x: 1440, y: 524, top: 107, w: 392 }
const THUMB = { x: 1465, y: 430, w: 480, h: 650, cols: 6, perRow: 5, press: 16 }
const SCREEN = { w: 390, h: 844, list: 452, row: 76 }
const NAV = 74 // o aparelho começa abaixo do menu
const ZOOM = 1.018 // sobra para a cena se mover com o mouse
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

export default function ContactSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const appRef = useRef<HTMLDivElement>(null)
  const shadowRef = useRef<HTMLSpanElement>(null)
  /** Estado da mão, lido a cada quadro sem passar pelo React. */
  const hand = useRef({ aim: 1, at: 1, speed: 0, press: false, busy: false, held: false, since: 0 })
  const calm = !!useReducedMotion()
  const [upright, setUpright] = useState(false)
  const [opened, setOpened] = useState(0)
  const [copied, setCopied] = useState(false)
  const [clock, setClock] = useState('')
  const glass = useMemo(() => fitQuad(SCREEN.w, SCREEN.h, GLASS).css, [])

  /* A cena cobre a seção com o aparelho sempre inteiro; o polegar desliza até a linha da vez. */
  useEffect(() => {
    const section = sectionRef.current!, stage = stageRef.current!, canvas = canvasRef.current!, shadow = shadowRef.current!
    const links = [...listRef.current!.querySelectorAll('a')]
    const ctx = canvas.getContext('2d')!
    const sheet = new Image()
    const h = hand.current
    let base = { x: 0, y: 0, s: 1 }, shown = -1, frame = 0, before = 0
    let toX = 0, toY = 0, px = 0, py = 0

    const place = () => {
      const zoom = calm ? 1 : ZOOM
      const x = base.x - PHONE.x * base.s * (zoom - 1) + px * 11
      const y = base.y - (SCENE.h * base.s * (zoom - 1)) / 2 + py * 5
      stage.style.transform = `translate(${x}px, ${y}px) scale(${base.s * zoom})`
    }
    const measure = () => {
      const w = section.clientWidth, vh = section.clientHeight, tall = w < vh * 1.15
      setUpright(tall)
      if (tall) {
        const top = w < 600 ? 178 : 230
        const s = Math.max(Math.min((w * 0.8) / PHONE.w, (vh - top + 40) / 900), (vh - top + 70) / SCENE.h)
        base = { s, x: w / 2 - PHONE.x * s, y: top - 60 * s }
      } else {
        const s = Math.max(vh / SCENE.h, w / SCENE.w)
        base = { s, x: Math.min(0, Math.max(w - SCENE.w * s, w * 0.625 - PHONE.x * s)), y: Math.max(0, NAV - PHONE.top * s) }
      }
      section.toggleAttribute('data-gap', base.y > 0)
      place()
    }
    const paint = (n: number) => {
      if (n === shown || !sheet.naturalWidth) return
      shown = n
      ctx.clearRect(0, 0, THUMB.w, THUMB.h)
      ctx.drawImage(sheet, (n % THUMB.cols) * THUMB.w, Math.floor(n / THUMB.cols) * THUMB.h, THUMB.w, THUMB.h, 0, 0, THUMB.w, THUMB.h)
    }
    const step = (t: number) => {
      const dt = Math.min(0.032, (t - before) / 1000 || 0.016)
      before = t
      // Enquanto ninguém mexe, o polegar passeia pelos contatos.
      if (!h.held && !h.busy && !calm && t - h.since > 2800) { h.since = t; h.aim = (h.aim + 1) % ROWS.length }
      if (calm) { h.at = h.aim; h.speed = 0 } else {
        const [pull, drag] = h.busy ? [460, 39] : [190, 25]
        h.speed += ((h.aim - h.at) * pull - h.speed * drag) * dt
        h.at += h.speed * dt
      }
      paint(h.press ? THUMB.press + h.aim : Math.max(0, Math.min(THUMB.press - 1, Math.round(h.at * THUMB.perRow))))
      shadow.style.transform = `translateY(${h.at * SCREEN.row + 15}px)`
      shadow.style.opacity = h.press ? '0.72' : '0.46'
      const near = Math.round(h.at)
      links.forEach((a, i) => { a.toggleAttribute('data-aim', i === near); a.toggleAttribute('data-press', h.press && i === h.aim) })
      px += (toX - px) * 0.06
      py += (toY - py) * 0.06
      place()
      frame = requestAnimationFrame(step)
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || calm) return
      toX = 0.5 - e.clientX / window.innerWidth
      toY = 0.5 - e.clientY / window.innerHeight
    }

    const resize = new ResizeObserver(measure)
    resize.observe(section)
    section.addEventListener('pointermove', onMove)
    // Só anima com a seção na tela, e a folha do polegar só baixa quando ela se aproxima.
    const nearby = new IntersectionObserver(([entry]) => { if (entry.isIntersecting && !sheet.src) sheet.src = thumbSheet }, { rootMargin: '150% 0px' })
    const visible = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      if (entry.isIntersecting) { before = performance.now(); h.since = before; frame = requestAnimationFrame(step) }
    })
    nearby.observe(section)
    visible.observe(section)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect(); nearby.disconnect(); visible.disconnect()
      section.removeEventListener('pointermove', onMove)
    }
  }, [calm])

  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }))
    tick()
    const timer = setInterval(tick, 15000)
    return () => clearInterval(timer)
  }, [])

  const hold = (row: number) => { hand.current.held = true; if (!hand.current.busy) hand.current.aim = row }
  const release = () => { hand.current.held = false; hand.current.since = performance.now() }

  /* Toque: o polegar chega, encosta, o aplicativo nasce no ícone e toma a tela, e só então o endereço abre. */
  const passing = useRef(false)
  const tap = async (e: MouseEvent<HTMLAnchorElement>, row: number) => {
    if (passing.current) { passing.current = false; return }
    if (calm || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    const h = hand.current, link = e.currentTarget, app = appRef.current!
    if (h.busy) return
    h.busy = true
    h.aim = row
    setOpened(row)
    await wait(80 + Math.min(Math.abs(h.at - row), 3) * 60)
    h.press = true
    link.querySelector('.ct-ripple')!.animate(
      [{ transform: 'scale(0.4)', opacity: 0.5 }, { transform: 'scale(16)', opacity: 0 }],
      { duration: 520, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' },
    )
    await wait(110)
    h.press = false
    const top = SCREEN.list + SCREEN.row * row + 16, bottom = SCREEN.h - top - 44
    const small = `inset(${top}px 312px ${bottom}px 34px round 13px)`, full = 'inset(0px 0px 0px 0px round 56px)'
    app.animate([{ clipPath: small, opacity: 1 }, { clipPath: full, opacity: 1 }], { duration: 380, easing: 'cubic-bezier(0.3, 0.9, 0.25, 1)', fill: 'forwards' })
    app.firstElementChild!.animate([{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 0, transform: 'scale(0.75)', offset: 0.25 }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'ease-out' })
    await wait(430)
    passing.current = true
    link.click()
    passing.current = false
    await wait(1100)
    app.animate([{ clipPath: full, opacity: 1 }, { clipPath: small, opacity: 1, offset: 0.92 }, { clipPath: small, opacity: 0 }], { duration: 340, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' })
    await wait(340)
    h.busy = false
    h.since = performance.now()
  }

  const copy = async () => {
    try { await navigator.clipboard.writeText(EMAIL) } catch { return }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const box: CSSProperties = { left: THUMB.x, top: THUMB.y, width: THUMB.w, height: THUMB.h }
  return (
    <section id="contato" ref={sectionRef} className={`ct${upright ? ' is-upright' : ''}`} aria-label="Contato">
      <div className="ct-stage" ref={stageRef}>
        <img className="ct-photo" src={scene} width={SCENE.w} height={SCENE.h} loading="lazy" draggable={false} alt="Mãos segurando um celular diante da mesa de trabalho, com código aberto no monitor ao fundo" />
        <div className="ct-screen" style={{ transform: glass }} onPointerLeave={release}>
          <div className="ct-cover">
            <img src={contours} alt="" loading="lazy" draggable={false} />
            <img src={portrait} alt="Caio Tavares olhando para o celular na mão" loading="lazy" draggable={false} />
          </div>
          <div className="ct-status" aria-hidden="true"><span>{clock}</span><i /></div>
          <span className="ct-island" />
          <p className="ct-name"><b>Caio Tavares</b>Desenvolvedor de Sistemas</p>
          <ul ref={listRef}>
            {ROWS.map(({ label, value, href, color, icon, file }, i) => (
              <li key={label}>
                <a
                  href={href}
                  {...(file ? { download: true } : href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                  onPointerEnter={e => { if (e.pointerType === 'mouse') hold(i) }}
                  onFocus={() => hold(i)}
                  onBlur={release}
                  onClick={e => tap(e, i)}
                >
                  <span className="ct-icon" style={{ background: color }}>{icon}</span>
                  <span className="ct-label"><b>{label}</b>{value}</span>
                  <span className="ct-ripple" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
          <span className="ct-shadow" ref={shadowRef} aria-hidden="true" />
          <div className="ct-app" ref={appRef} style={{ background: ROWS[opened].color }} aria-hidden="true">
            <div>{ROWS[opened].icon}<p>{ROWS[opened].opening}</p></div>
          </div>
          <span className="ct-glare" aria-hidden="true" />
          <span className="ct-bar" aria-hidden="true" />
        </div>
        <canvas className="ct-thumb" ref={canvasRef} width={THUMB.w} height={THUMB.h} style={box} aria-hidden="true" />
      </div>

      <div className="ct-text">
        <h2>Vamos conversar?</h2>
        <p>Estou sempre aberto a novas oportunidades e parcerias. Escolha no celular por onde a gente se fala.</p>
        <button className="ct-copy" onClick={copy}>
          {copied ? <Check size={19} aria-hidden="true" /> : <Copy size={19} aria-hidden="true" />}
          <span aria-live="polite">{copied ? 'E-mail copiado' : EMAIL}</span>
        </button>
      </div>

      <p className="ct-credit">
        Mãos adaptadas de <a href="https://sketchfab.com/3d-models/rigged-hand-eae97cc2a742413cb5338ab942b12c1e" target="_blank" rel="noreferrer">Rigged hand</a>, de Elena FF,{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>
      </p>
    </section>
  )
}
