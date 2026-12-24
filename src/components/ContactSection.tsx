import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react'
import { AnimatePresence, motion, useInView, useMotionTemplate, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import { Check, ChevronRight, Copy, Github, Linkedin, Mail, MapPin, type LucideIcon } from 'lucide-react'
import { fitQuad } from '../lib/quad'
import phone from '../assets/contato/celular.webp'
import leftArm from '../assets/contato/esquerdo.webp'
import rightArm from '../assets/contato/direito.webp'
import body from '../assets/contato/corpo.webp'
import avatar from '../assets/contato/avatar.webp'
import './contact.css'

const EMAIL = 'caiotdev@gmail.com'
const CONTACTS: { label: string; value: string; href: string; color: string; Icon: LucideIcon }[] = [
  { label: 'E-mail', value: EMAIL, href: `mailto:${EMAIL}`, color: '#E5484D', Icon: Mail },
  { label: 'LinkedIn', value: 'in/caio-t-665bb9288', href: 'https://www.linkedin.com/in/caio-t-665bb9288/', color: '#0A66C2', Icon: Linkedin },
  { label: 'GitHub', value: '@caioviny', href: 'https://github.com/caioviny', color: '#1F2328', Icon: Github },
]

/**
 * A cena foi renderizada em camadas de um quadro de 2000 x 1600: celular, braço que segura, mão que toca e corpo.
 * Entre o celular e as mãos entra a tela, que é HTML encaixado nos quatro cantos do vidro.
 */
const LAYERS = {
  phone: { src: phone, box: [740, 340, 320, 540] },
  left: { src: leftArm, box: [680, 560, 660, 660] },
  right: { src: rightArm, box: [860, 480, 620, 660] },
  body: { src: body, box: [900, 300, 820, 1300] },
}
const GLASS: [number, number][] = [[795.6, 402.9], [987.2, 396.4], [1003.3, 816.5], [814.3, 828.9]]
/** Onde está a ponta do dedo na imagem, e o cotovelo em torno do qual o braço gira. */
const TIP = [971.3, 599.3], ELBOW = [1480, 1070]
/** Tela do celular, em pixels de layout. */
const SCREEN = { w: 240, h: 519, rowTop: 128, row: 58, gap: 9 }
const SPRING = { stiffness: 210, damping: 24, mass: 0.7 }

function useLayout() {
  const ref = useRef<HTMLElement>(null)
  const [size, setSize] = useState({ w: 1440, h: 723 })
  useEffect(() => {
    const el = ref.current!
    const observer = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const tall = size.w < 900
  const scale = tall ? Math.min(1.5, Math.max(0.95, size.w / 385)) : Math.max(0.95, (size.h - 72) / 588)
  // No computador a cena ocupa a metade direita; no celular, o aparelho vem para a frente e ele chega mais perto.
  const x = tall ? size.w * 0.33 - 900 * scale : Math.max(size.w * 0.525, 560 + 170 * scale) - 900 * scale
  const y = tall ? 0 : 72 - 345 * scale
  return { ref, tall, scale, x, y, near: tall ? -118 : 0 }
}

export default function ContactSection() {
  const { ref, tall, scale, x, y, near } = useLayout()
  const inView = useInView(ref, { amount: 0.4 })
  const calm = useReducedMotion()
  const [aim, setAim] = useState(0)
  const [held, setHeld] = useState(false)
  const [tap, setTap] = useState<{ row: number; id: number } | null>(null)
  const [banner, setBanner] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const [clock, setClock] = useState('')
  const glass = useMemo(() => fitQuad(SCREEN.w, SCREEN.h, GLASS.map(([gx, gy]) => [gx * scale, gy * scale])), [scale])

  /* O braço gira no cotovelo para o dedo cair na linha certa. */
  const turn = useSpring(0, SPRING), slideX = useSpring(0, SPRING), slideY = useSpring(0, SPRING), push = useSpring(0, { stiffness: 700, damping: 26 })
  useEffect(() => {
    const [tx, ty] = glass.at(SCREEN.w * 0.89, SCREEN.rowTop + aim * (SCREEN.row + SCREEN.gap) + SCREEN.row / 2).map(v => v / scale)
    const angle = Math.atan2(ty - ELBOW[1], tx - ELBOW[0]) - Math.atan2(TIP[1] - ELBOW[1], TIP[0] - ELBOW[0])
    const cos = Math.cos(angle), sin = Math.sin(angle), dx = TIP[0] - ELBOW[0], dy = TIP[1] - ELBOW[1]
    const goal = [angle * 180 / Math.PI, tx - (ELBOW[0] + dx * cos - dy * sin), ty - (ELBOW[1] + dx * sin + dy * cos)]
    ;[turn, slideX, slideY].forEach((value, i) => (calm ? value.jump(goal[i]) : value.set(goal[i])))
  }, [aim, glass, scale, calm, turn, slideX, slideY])

  // Enquanto ninguém mexe, o dedo passeia pelos contatos.
  useEffect(() => {
    if (!inView || held || calm) return
    const timer = setInterval(() => setAim(i => (i + 1) % CONTACTS.length), 2600)
    return () => clearInterval(timer)
  }, [inView, held, calm])

  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }))
    tick()
    const timer = setInterval(tick, 15000)
    return () => clearInterval(timer)
  }, [])

  /* Toque: o dedo vai até a linha, encosta, e só então o contato abre. */
  const released = useRef(false)
  const open = (e: MouseEvent<HTMLAnchorElement>, row: number) => {
    if (released.current) { released.current = false; return }
    if (calm || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    const link = e.currentTarget
    setHeld(true)
    setAim(row)
    setTimeout(() => { push.set(1); setTap({ row, id: performance.now() }); setBanner(row) }, 260)
    setTimeout(() => push.set(0), 400)
    setTimeout(() => { released.current = true; link.click() }, 560)
    setTimeout(() => setBanner(null), 2400)
  }

  const copy = async () => {
    try { await navigator.clipboard.writeText(EMAIL) } catch { return }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  /* As camadas se afastam de leve com o mouse. */
  const px = useSpring(0, { stiffness: 70, damping: 18 }), py = useSpring(0, { stiffness: 70, damping: 18 })
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || calm) return
    px.set(e.clientX / window.innerWidth - 0.5)
    py.set(e.clientY / window.innerHeight - 0.5)
  }
  const nearX = useTransform(px, v => v * -16 + near * scale), nearY = useTransform(py, v => v * -7)
  const farX = useTransform(px, v => v * 9), farY = useTransform(py, v => v * 5)
  const arm = useTransform([turn, slideX, slideY, push], ([r, sx, sy, p]: number[]) =>
    `translate(${(sx - p * 9) * scale}px, ${(sy + p * 2) * scale}px) rotate(${r - p * 0.5}deg)`)
  const shadowAt = useTransform(push, [0, 1], [0.2, 0.42])
  const word = useMotionTemplate`translate(${useTransform(px, v => v * 40)}px, ${useTransform(py, v => v * 18)}px)`

  const place = ([bx, by, bw, bh]: number[]): CSSProperties => ({ left: bx * scale, top: by * scale, width: bw * scale, height: bh * scale })
  const rowY = SCREEN.rowTop + aim * (SCREEN.row + SCREEN.gap) + SCREEN.row / 2

  return (
    <section id="contato" ref={ref} className={`ct${tall ? ' is-tall' : ''}`} onPointerMove={onMove} aria-label="Contato">
      <motion.span className="ct-word" style={{ transform: word }} aria-hidden="true">Oi!</motion.span>

      <div className="ct-text">
        <h2>Vamos conversar?</h2>
        <p>Estou sempre aberto a novas oportunidades e parcerias. Toque em um contato no celular ou me escreva direto.</p>
        <button className="ct-copy" onClick={copy}>
          {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
          <span aria-live="polite">{copied ? 'E-mail copiado' : EMAIL}</span>
        </button>
      </div>

      <div className="ct-scene" style={tall ? { height: 905 * scale, marginTop: -330 * scale + 24 } : undefined}>
        <div className="ct-stage" style={{ left: x, top: y }}>
          <motion.div className="ct-layer" style={{ x: farX, y: farY }}>
            <img src={LAYERS.phone.src} alt="" style={place(LAYERS.phone.box)} draggable={false} />
            <div
              className="ct-screen"
              style={{ width: SCREEN.w, height: SCREEN.h, transform: glass.css }}
              onPointerEnter={() => setHeld(true)}
              onPointerLeave={() => setHeld(false)}
            >
              <div className="ct-status" aria-hidden="true"><b>{clock}</b><i /></div>
              <div className="ct-me">
                <img src={avatar} alt="" width={54} height={54} />
                <p><b>Caio Tavares</b>Desenvolvedor</p>
              </div>
              <ul style={{ top: SCREEN.rowTop, gap: SCREEN.gap }}>
                {CONTACTS.map(({ label, value, href, color, Icon }, i) => (
                  <li key={label}>
                    <a
                      href={href}
                      {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                      style={{ height: SCREEN.row, '--c': color } as CSSProperties}
                      data-aim={(aim === i && held) || undefined}
                      onPointerEnter={() => setAim(i)}
                      onFocus={() => { setHeld(true); setAim(i) }}
                      onBlur={() => setHeld(false)}
                      onClick={e => open(e, i)}
                    >
                      <span className="ct-icon"><Icon size={19} aria-hidden="true" /></span>
                      <span className="ct-label"><b>{label}</b>{value}</span>
                      <ChevronRight size={17} aria-hidden="true" />
                      {tap?.row === i && <span key={tap.id} className="ct-ripple" aria-hidden="true" />}
                    </a>
                  </li>
                ))}
              </ul>
              <p className="ct-place"><MapPin size={14} aria-hidden="true" /> Bahia, Brasil</p>
              <motion.span className="ct-shadow" aria-hidden="true" animate={{ y: rowY + 9 }} transition={calm ? { duration: 0 } : { type: 'spring', ...SPRING }} style={{ opacity: shadowAt }} />
              <AnimatePresence>
                {banner !== null && (
                  <motion.p className="ct-banner" role="status" initial={{ y: -100 }} animate={{ y: 0 }} exit={{ y: -100 }} transition={{ type: 'spring', stiffness: 420, damping: 32 }}>
                    Abrindo {CONTACTS[banner].label}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
            <img className="is-front" src={LAYERS.left.src} alt="" style={place(LAYERS.left.box)} draggable={false} />
          </motion.div>

          <motion.div className="ct-layer is-front" style={{ x: farX, y: farY }}>
            <motion.img
              src={LAYERS.right.src} alt="" draggable={false}
              style={{ ...place(LAYERS.right.box), transform: arm, transformOrigin: `${(ELBOW[0] - LAYERS.right.box[0]) * scale}px ${(ELBOW[1] - LAYERS.right.box[1]) * scale}px` }}
            />
          </motion.div>

          <motion.div className="ct-layer is-front" style={{ x: nearX, y: nearY }}>
            <img className="ct-body" src={LAYERS.body.src} alt="Caio de costas, segurando um celular com os contatos dele na tela" style={place(LAYERS.body.box)} draggable={false} />
          </motion.div>
        </div>
      </div>
    </section>
  )
}
