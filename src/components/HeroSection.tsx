import { useEffect, useRef, type CSSProperties } from 'react'
import { ArrowRight, Download } from 'lucide-react'
import InteractiveField from './InteractiveField'
import { ART, createDesk } from '../lib/desk'
import plate from '../assets/capa/mesa.webp'
import hands from '../assets/capa/maos.webp'
import eyes from '../assets/capa/pisca.webp'
import './hero.css'

const NAME = ['Caio', 'Tavares']
const LETTERS = NAME.join('').length
const DESK_COLOR = '#F1F2F6'

// Degradê azul → roxo calculado letra a letra, para cada uma poder se mover sozinha.
function letterStyle(i: number) {
  const t = i / (LETTERS - 1)
  const [r, g, b] = [[0x00, 0x7c], [0x66, 0x3a], [0xff, 0xed]].map(([a, z]) => Math.round(a + (z - a) * t))
  return { '--c': `rgb(${r}, ${g}, ${b})`, '--d': `${0.05 * i}s`, '--r': i % 2 ? '-7deg' : '7deg' } as CSSProperties
}

/** Capa: quem é o Caio e o que ele faz em uma tela só, com ele trabalhando na frente do próprio nome. */
export default function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const nameRef = useRef<HTMLHeadingElement>(null)
  const introRef = useRef<HTMLDivElement>(null)
  const aboutRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const section = sectionRef.current!, canvas = canvasRef.current!, name = nameRef.current!
    const intro = introRef.current!, about = aboutRef.current!
    const veils = section.querySelectorAll<HTMLElement>('.hero-veil')
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const view = { x: 0, y: 0, width: 1, height: 1 }
    const pointer = { x: 0, y: 0, sx: 0, sy: 0 }
    let render: Awaited<ReturnType<typeof createDesk>> | null = null
    let frame = 0
    let visible = true
    let gone = false

    const layout = () => {
      const w = section.clientWidth, h = section.clientHeight
      const tall = w < 900 || h > w * 1.05
      section.classList.toggle('is-tall', tall)
      const size = tall ? Math.min(w * 0.222, 170) : Math.min(w * 0.138, h * 0.25)
      const greeting = Math.max(17, size * 0.13) * 1.55
      const reach = ART.desk - ART.hair
      // A mesa vai de ponta a ponta, e o cabelo só cobre a parte de baixo do nome.
      const free = tall ? 80 + greeting + size * 1.5 : 78 + greeting + size * 0.59
      const scale = tall
        ? Math.max((h - free - intro.offsetHeight - 24) / (reach + 185), 0.3)
        : Math.min(Math.max(w / ART.width, h / ART.height), (h - free) / (ART.height - ART.hair))
      const desk = tall ? free + reach * scale : h - (ART.height - ART.desk) * scale
      const top = desk - ART.desk * scale
      const hair = top + ART.hair * scale
      const dpr = Math.min(2, window.devicePixelRatio || 1)

      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      view.width = w / (ART.width * scale)
      view.height = h / (ART.height * scale)
      view.x = 0.5 - view.width / 2
      view.y = -top / (ART.height * scale)

      section.style.setProperty('--name', `${size}px`)
      // No celular o texto fica sobre a mesa, que continua até o fim da tela.
      const edge = desk + 120 * scale
      section.style.background = tall ? `linear-gradient(transparent ${edge}px, ${DESK_COLOR} ${edge}px), var(--gradient-hero)` : ''
      name.style.top = `${tall ? 80 : hair - greeting - size * 0.59}px`
      if (tall) {
        intro.style.cssText = `top:${desk + 185 * scale}px`
      } else {
        const side = `max(28px, calc(50% - ${Math.min(600, w * 0.44)}px))`
        intro.style.cssText = `left:${side};width:${Math.min(w > 1260 ? 390 : 340, w * (w > 1260 ? 0.29 : 0.24))}px;top:${hair + size * 0.45}px`
        about.style.cssText = `right:${side};width:${Math.min(300, w * 0.215)}px;top:${hair + size * 0.45}px`
      }
      for (const [text, veil] of [[intro, veils[0]], [about, veils[1]]] as const) {
        veil.style.cssText = `left:${text.offsetLeft - 30}px;top:${text.offsetTop - 22}px;width:${text.offsetWidth + 60}px;height:${text.offsetHeight + 44}px`
      }
      if (calm) draw(0)
    }

    const draw = (now: number) => {
      pointer.sx += (pointer.x - pointer.sx) * 0.06
      pointer.sy += (pointer.y - pointer.sy) * 0.06
      name.style.transform = `translate(${-pointer.sx * 34}px, ${-pointer.sy * 16}px)`
      render?.({ ...view, x: view.x - pointer.sx * 0.008, y: view.y - pointer.sy * 0.004 }, now / 1000, section.classList.contains('is-tall'))
    }
    const loop = (now: number) => {
      draw(now)
      frame = requestAnimationFrame(loop)
    }
    const play = () => {
      cancelAnimationFrame(frame)
      if (!calm && visible && !document.hidden) frame = requestAnimationFrame(loop)
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || calm) return
      pointer.x = e.clientX / window.innerWidth - 0.5
      pointer.y = e.clientY / window.innerHeight - 0.5
    }

    const resize = new ResizeObserver(layout)
    resize.observe(section)
    resize.observe(intro)
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; play() })
    seen.observe(section)
    window.addEventListener('pointermove', onMove)
    document.addEventListener('visibilitychange', play)

    createDesk(canvas, { plate, hands, eyes }).then(fn => {
      if (gone) return
      render = fn
      draw(0)
      canvas.classList.add('is-ready')
      play()
    }).catch(() => {})

    return () => {
      gone = true
      cancelAnimationFrame(frame)
      resize.disconnect()
      seen.disconnect()
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', play)
    }
  }, [])

  return (
    <section ref={sectionRef} id="inicio" className="hero">
      <div className="hero-field"><InteractiveField /></div>
      <div className="hero-veil" />
      <div className="hero-veil" />

      <h1 ref={nameRef} className="hero-name" aria-label="Olá, eu sou Caio Tavares">
        <small aria-hidden="true">Olá, eu sou</small>
        {NAME.map((word, w) => (
          <span key={word} aria-hidden="true">
            {w > 0 && ' '}
            <span className="word">
              {[...word].map((char, c) => <i key={c} style={letterStyle((w ? NAME[0].length : 0) + c)}>{char}</i>)}
            </span>
          </span>
        ))}
      </h1>

      <canvas ref={canvasRef} className="hero-desk" role="img" aria-label="Caio digitando na mesa de trabalho, com notebook, caneca, um mapa e a tela do SeePlace" />

      <div ref={introRef} className="hero-text">
        <h2>Desenvolvedor Full Stack na Geotecnologia da EMBASA</h2>
        <p>Crio sistemas, automações e mapas que chegam às equipes de campo.</p>
        <div className="hero-cta">
          <button className="btn-primary" onClick={() => document.getElementById('projetos')?.scrollIntoView({ behavior: 'smooth' })}>
            Ver projetos <ArrowRight size={18} />
          </button>
          <a className="btn-outline" href={`${import.meta.env.BASE_URL}curriculo-caio-tavares.pdf`} download>
            Baixar currículo <Download size={18} />
          </a>
        </div>
      </div>

      <div ref={aboutRef} className="hero-text hero-about">
        <h2>Gosto de transformar problema em solução prática</h2>
        <p>Se a rotina de alguém ficou mais simples, o trabalho valeu.</p>
      </div>
    </section>
  )
}
