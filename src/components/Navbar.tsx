import { useEffect, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion'
import { CornerDownLeft, Menu, X } from 'lucide-react'
import { leapTo } from '../lib/leap'
import { useTone } from '../lib/tone'
import logoTavares from '../assets/logo_tavares.webp'
import './navbar.css'

const HOME = 'inicio'
const LINKS = [
  { label: 'Experiência', id: 'experiencia' },
  { label: 'Projetos', id: 'projetos' },
  { label: 'Certificações', id: 'certificacoes' },
  { label: 'Habilidades', id: 'habilidades' },
  { label: 'Contato', id: 'contato' },
]
const CONTACT = 'contato'

/** Menu em teclas, como as do teclado da capa: a seção atual é a tecla pressionada, na cor da cena. */
export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [active, setActive] = useState(HOME)
  const tone = useTone(active)
  const { scrollY } = useScroll()

  // Some ao rolar para baixo e volta ao rolar para cima. Indo por uma tecla, continua à vista.
  useMotionValueEvent(scrollY, 'change', latest => {
    const previous = scrollY.getPrevious() ?? 0
    if (document.documentElement.dataset.leap || latest === previous) return
    setHidden(latest > previous && latest > 150)
    if (latest > previous) setOpen(false)
  })

  // A seção no meio da tela é a tecla pressionada.
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => entries.forEach(entry => entry.isIntersecting && setActive(entry.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    )
    for (const id of [HOME, ...LINKS.map(link => link.id)]) {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const go = (id: string) => {
    setOpen(false)
    setActive(id)
    leapTo(id)
  }

  const keys = LINKS.map(link => (
    <li key={link.id}>
      <button
        className={`key${link.id === CONTACT ? ' is-enter' : ''}`}
        onClick={() => go(link.id)}
        aria-current={active === link.id ? 'true' : undefined}
      >
        {link.label}
        {link.id === CONTACT && <CornerDownLeft size={16} aria-hidden="true" />}
      </button>
    </li>
  ))

  return (
    <nav className="dev-nav" data-hidden={hidden || undefined} style={{ '--tone': tone } as CSSProperties} aria-label="Navegação principal">
      <div className="keys">
        <button className="key is-logo" onClick={() => go(HOME)} aria-label="Voltar ao início" aria-current={active === HOME ? 'true' : undefined}>
          <img src={logoTavares} alt="" />
        </button>
        <ul className="keys-row">{keys}</ul>
        <button className="key is-toggle" onClick={() => setOpen(v => !v)} aria-label={open ? 'Fechar menu' : 'Abrir menu'} aria-expanded={open} data-down={open || undefined}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.ul
            className="keys-board"
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14, transition: { duration: 0.14 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          >
            {keys}
          </motion.ul>
        )}
      </AnimatePresence>
    </nav>
  )
}
