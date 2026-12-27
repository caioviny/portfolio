import { useEffect, useRef, type CSSProperties, type MouseEvent } from 'react'
import { ArrowRight, Download } from 'lucide-react'
import InteractiveField from './InteractiveField'
import { ART, PLAY, createDesk, type Action } from '../lib/desk'
import { fingers } from '../lib/fingers'
import { leapTo } from '../lib/leap'
import { coverReady } from '../lib/gpu'
import plate from '../assets/capa/mesa.webp'
import board from '../assets/capa/teclado.webp'
import left from '../assets/capa/mao-esquerda.webp'
import right from '../assets/capa/mao-direita.webp'
import bare from '../assets/capa/sem-maos.webp'
import sleeves from '../assets/capa/bracos.webp'
import eyes from '../assets/capa/pisca.webp'
import mouth from '../assets/capa/boca.webp'
import look from '../assets/capa/olhar.webp'
import zones from '../assets/capa/zonas.png'
import loose from '../assets/capa/camadas.webp'
import curls from '../assets/capa/cachos.webp'
import heads from '../assets/capa/cabeca.json'
import './hero.css'

const art = import.meta.glob<string>('../assets/capa/acao-*.webp', { eager: true, query: '?url', import: 'default' })
const action = (name: string, play: Action['play'], box: number[], cols: number, rows: number): Action => ({
  sheet: art[`../assets/capa/acao-${name}.webp`], gate: art[`../assets/capa/acao-${name}-area.webp`], play, box, cols, rows,
  head: (heads as Record<string, unknown>)[name] as number[][] | undefined,
})
const WAVE: Action = { ...action('aceno', PLAY.wave, [608, 188, 772, 1080], 4, 4), alive: true, tilt: 0.03, grin: 'smile' }
/** Mão no mouse: só o braço, para o rosto continuar vivo. */
const MOUSE = action('rato', PLAY.mouse, [700, 600, 500, 668], 8, 4)
const THUMB: Action = { ...action('joia', PLAY.thumb, [1040, 268, 660, 1000], 5, 3), alive: true, tilt: -0.03, grin: 'smile' }
/** Ajeita o cabelo com a mão: por onde os dedos passam em cada quadro, os cachos voltam ao lugar. */
const GROOM: Action = {
  ...action('cabelo', PLAY.groom, [700, 188, 680, 1080], 5, 4), alive: true, tilt: -0.02, grin: 'side',
  comb: { 8: [1130, 372], 9: [1140, 360], 10: [1152, 346], 11: [1166, 334], 12: [1182, 322], 13: [1200, 312], 14: [1218, 306], 15: [1236, 304], 16: [1252, 306], 17: [1266, 312] },
}
const ROUTINE = [
  action('cafe', PLAY.coffee, [1040, 268, 820, 1000], 5, 5),
  action('pensar', PLAY.think, [848, 268, 764, 1000], 5, 4),
].filter(a => a.sheet)
/** Toque nos botões: quatro alcances do braço. `tip` é onde o dedo encosta, em pixels da arte. */
const REACH = [
  { tip: 744, name: 't4', x: 700 }, { tip: 584, name: 't3', x: 540 }, { tip: 414, name: 't2', x: 370 }, { tip: 274, name: 't1', x: 230 },
].map(({ tip, name, x }) => ({ tip, action: action(name, PLAY.tap, [x, 188, 1580 - x, 1080], 3, 3) })).filter(r => r.action.sheet)
const TIP_Y = 788
const PAUSE = 6500 // ms digitando com as duas mãos entre uma ação e outra

const NAME = ['Caio', 'Tavares']
const LETTERS = NAME.join('').length
const DESK_COLOR = '#F1F2F6'

// Degradê azul → roxo calculado letra a letra, para cada uma poder se mover sozinha.
function letterStyle(i: number) {
  const t = i / (LETTERS - 1)
  const [r, g, b] = [[0x00, 0x7c], [0x66, 0x3a], [0xff, 0xed]].map(([a, z]) => Math.round(a + (z - a) * t))
  return { '--c': `rgb(${r}, ${g}, ${b})`, '--d': `${0.05 * i}s`, '--r': i % 2 ? '-7deg' : '7deg' } as CSSProperties
}

const RESUME = `${import.meta.env.BASE_URL}curriculo-caio-tavares.pdf`

/** Capa: quem é o Caio e o que ele faz em uma tela só, com ele trabalhando na frente do próprio nome. */
export default function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const posterRef = useRef<HTMLDivElement>(null)
  const nameRef = useRef<HTMLHeadingElement>(null)
  const introRef = useRef<HTMLDivElement>(null)
  const aboutRef = useRef<HTMLDivElement>(null)
  /** Clique em um botão: ele toca primeiro, a ação vem no toque. */
  const press = useRef<(button: HTMLElement, act: () => void) => void>((_, act) => act())

  useEffect(() => {
    const section = sectionRef.current!, canvas = canvasRef.current!, poster = posterRef.current!, name = nameRef.current!
    const intro = introRef.current!, about = aboutRef.current!
    const veils = section.querySelectorAll<HTMLElement>('.hero-veil')
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const view = { x: 0, y: 0, width: 1, height: 1, over: 1 }
    const pointer = { x: 0, y: 0, sx: 0, sy: 0, px: 0, py: 0, moved: -1e9 }
    let desk: Awaited<ReturnType<typeof createDesk>> | null = null
    let frame = 0
    let visible = true
    let gone = false
    let density = 1
    /** Desenha com o dobro de pontos por lado quando a arte aparece reduzida; se a placa não acompanhar, volta ao simples. */
    let rich = true
    /** O relógio dele começa quando ele aparece: o primeiro quadro é igual à imagem parada. */
    let born = 0
    let letGo = () => {}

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
        ? Math.max((h - free - intro.offsetHeight - 24) / (reach + 205), 0.3)
        : Math.min(Math.max(w / ART.width, h / ART.height), (h - free) / (ART.height - ART.hair))
      const desk = tall ? free + reach * scale : h - (ART.height - ART.desk) * scale
      const top = desk - ART.desk * scale
      const hair = top + ART.hair * scale
      density = window.devicePixelRatio || 1
      const dpr = Math.min(w < 900 ? 3 : 2, density)

      view.over = rich && 1 / (scale * dpr) >= 0.85 && w * dpr * 2 <= 4600 ? 2 : 1
      canvas.width = Math.round(w * dpr) * view.over
      canvas.height = Math.round(h * dpr) * view.over
      Object.assign(poster.style, { left: `${(w - ART.width * scale) / 2}px`, top: `${top}px`, width: `${ART.width * scale}px` })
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
        intro.style.cssText = `top:${desk + 205 * scale}px`
      } else {
        const side = `max(28px, calc(50% - ${Math.min(600, w * 0.44)}px))`
        // Os botões ficam na altura em que o dedo dele alcança.
        const cta = intro.querySelector<HTMLElement>('.hero-cta')!
        intro.style.cssText = `left:${side};width:${Math.min(w > 1260 ? 390 : 340, w * (w > 1260 ? 0.29 : 0.24))}px`
        const level = top + TIP_Y * scale - cta.offsetTop - (cta.firstElementChild as HTMLElement).offsetHeight / 2
        const textTop = Math.max(hair + size * 0.33, level)
        intro.style.top = `${textTop}px`
        about.style.cssText = `right:${side};width:${Math.min(300, w * 0.215)}px;top:${textTop}px`
      }
      for (const [text, veil] of [[intro, veils[0]], [about, veils[1]]] as const) {
        veil.style.cssText = `left:${text.offsetLeft - 30}px;top:${text.offsetTop - 22}px;width:${text.offsetWidth + 60}px;height:${text.offsetHeight + 44}px`
      }
      if (calm) draw(born)
    }

    /** O pedaço da arte que está na tela agora, com o leve deslocamento do cursor. */
    const seenView = () => ({ ...view, x: view.x - pointer.sx * 0.008, y: view.y - pointer.sy * 0.004 })
    /** Da tela para a arte, em pixels. */
    const spot = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
      const box = section.getBoundingClientRect(), { x, y, width, height } = seenView()
      return { x: (x + ((clientX - box.left) / box.width) * width) * ART.width, y: (y + ((clientY - box.top) / box.height) * height) * ART.height }
    }
    /** A versão viva só fica no lugar da imagem parada enquanto está inteira na placa de vídeo. */
    let alive = false, hiding = 0
    const swap = (whole: boolean) => {
      if (whole === alive) return
      alive = whole
      clearTimeout(hiding)
      canvas.classList.toggle('is-ready', whole)
      if (whole && !calm) hiding = window.setTimeout(() => { poster.style.visibility = 'hidden' }, 450)
      else poster.style.visibility = ''
    }
    const draw = (now: number) => {
      pointer.sx += (pointer.x - pointer.sx) * 0.06
      pointer.sy += (pointer.y - pointer.sy) * 0.06
      name.style.transform = `translate(${-pointer.sx * 34}px, ${-pointer.sy * 16}px)`
      // Enquanto o cursor se mexe, ele acompanha com os olhos.
      const watching = now - pointer.moved < 1600
      const watch = watching ? spot({ clientX: pointer.px, clientY: pointer.py }) : null
      desk?.render(seenView(), (now - born) / 1000, section.classList.contains('is-tall'), watch)
      swap(!!desk?.whole)
    }
    /** O alcance em que o dedo cai dentro do botão, se houver. */
    const reachFor = (button: HTMLElement) => {
      if (section.classList.contains('is-tall')) return undefined
      const stage = section.getBoundingClientRect(), box = button.getBoundingClientRect()
      const art = (px: number, from: number, size: number, start: number, span: number, full: number) => (start + ((px - from) / size) * span) * full
      const x = (px: number) => art(px, stage.left, stage.width, view.x, view.width, ART.width)
      const y = art((box.top + box.bottom) / 2, stage.top, stage.height, view.y, view.height, ART.height)
      if (Math.abs(y - TIP_Y) > 48) return undefined
      return REACH.find(({ tip }) => tip > x(box.left + 16) && tip < x(box.right - 14))?.action
    }
    let before = 0, slow = 0, counted = 0
    /** Placa de vídeo fraca: se a média passar de 30 ms por quadro, desenha com menos pontos. */
    const watchPace = (now: number) => {
      const gap = now - before
      before = now
      if (view.over < 2 || now - born < 2500 || gap > 250) return
      slow += gap
      if (++counted < 90) return
      if (slow / counted > 30) { rich = false; layout() }
      slow = counted = 0
    }
    const loop = (now: number) => {
      watchPace(now)
      // o Safari às vezes monta a página com densidade 1 e só depois informa a da tela
      if (density !== (window.devicePixelRatio || 1)) layout()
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
      pointer.px = e.clientX
      pointer.py = e.clientY
      pointer.moved = performance.now()
    }

    const show = () => poster.parentElement!.classList.add('is-ready')
    const still = poster.querySelector('img')!
    if (still.complete) show()
    else still.addEventListener('load', show, { once: true })

    const resize = new ResizeObserver(layout)
    resize.observe(section)
    resize.observe(intro)
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; play() })
    seen.observe(section)
    window.addEventListener('pointermove', onMove)
    const back = () => { if (!document.hidden) desk?.check(); play() }
    document.addEventListener('visibilitychange', back)
    window.addEventListener('pageshow', back)

    // Cumprimenta quem chega e trabalha em ciclos: digita, usa o mouse (com a outra mão digitando e depois descansando),
    // volta a digitar. Entre um ciclo e outro, toma café ou para para pensar.
    const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
    const live = async (stage: NonNullable<typeof desk>) => {
      await stage.perform(WAVE, wait(900))
      for (let i = 0; !gone && ROUTINE.length; i++) {
        await stage.browse(MOUSE, wait(PAUSE))
        if (gone) return
        await stage.perform(ROUTINE[i % ROUTINE.length], wait(PAUSE))
      }
    }

    createDesk(canvas, { plate, board, left, right, bare, sleeves, eyes, mouth, look, zones, loose, curls, strands: () => import('../assets/capa/cachos.json').then(m => m.default), groom: GROOM.sheet ? GROOM : undefined, head: heads.parado }, () => gone).then(stage => {
      if (gone || !stage) return
      coverReady()
      if (!stage.live) return
      desk = stage
      born = performance.now()
      draw(born)
      show()
      play()
      const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
      if (!calm) letGo = fingers(section, spot, stage, (zone, at) => {
        if (zone === 'mao-direita') stage.tap(WAVE, () => {}, 5000)
        if (zone === 'mao-esquerda') stage.tap(THUMB, () => {}, 5000)
        // ele olha para onde mexeram
        pointer.px = at.clientX
        pointer.py = at.clientY
        pointer.moved = performance.now()
      })
      if (calm || saving) return
      live(stage).catch(() => {})
      const buttons = [...intro.querySelectorAll<HTMLElement>('.hero-cta > *')]
      const prepare = () => buttons.forEach(button => { const reach = reachFor(button); if (reach) stage.prepare(reach) })
      setTimeout(prepare, 1500)
      buttons.forEach(button => button.addEventListener('pointerenter', prepare))
      press.current = (button, act) => {
        const reach = reachFor(button)
        const touch = () => {
          button.classList.add('is-tapped')
          setTimeout(() => button.classList.remove('is-tapped'), 420)
          setTimeout(act, 170) // o toque aparece antes de a página sair
        }
        if (reach) stage.tap(reach, touch)
        else act()
      }
    }).catch(() => {})

    return () => {
      gone = true
      letGo()
      cancelAnimationFrame(frame)
      resize.disconnect()
      seen.disconnect()
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', back)
      window.removeEventListener('pageshow', back)
      clearTimeout(hiding)
    }
  }, [])

  // O arquivo desce quando o dedo encosta; o segundo clique, feito pelo código, segue o caminho normal do link.
  const released = useRef(false)
  const download = (e: MouseEvent<HTMLAnchorElement>) => {
    if (released.current) { released.current = false; return }
    e.preventDefault()
    const link = e.currentTarget
    press.current(link, () => { released.current = true; link.click() })
  }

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

      <div className="hero-desk" role="img" aria-label="Caio digitando na mesa de trabalho, com notebook, caneca, um mapa e a tela do SeePlace">
        {/* Ele já aparece com a página; a versão viva entra por cima, igual, quando a placa de vídeo termina de se preparar. */}
        <div ref={posterRef} className="hero-still"><img src={plate} alt="" decoding="async" fetchPriority="high" draggable={false} /></div>
        <canvas ref={canvasRef} />
      </div>

      <div ref={introRef} className="hero-text">
        <h2>Desenvolvedor de Sistemas</h2>
        <p>Transformo ideias em sistemas e aplicativos que facilitam o dia a dia das pessoas.</p>
        <div className="hero-cta">
          <button className="btn-primary" onClick={e => press.current(e.currentTarget, () => leapTo('projetos'))}>
            Ver projetos <ArrowRight size={18} />
          </button>
          <a className="btn-outline" href={RESUME} download onClick={download}>
            Baixar currículo <Download size={18} />
          </a>
        </div>
      </div>

      <div ref={aboutRef} className="hero-text hero-about">
        <h2>Gosto de resolver problemas de um jeito simples</h2>
        <p>Se a rotina de alguém ficou mais leve, o trabalho valeu.</p>
      </div>
    </section>
  )
}
