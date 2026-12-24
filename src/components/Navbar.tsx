import { useState, useEffect } from 'react'
import { motion, AnimatePresence, useScroll, useSpring, useMotionValueEvent } from 'framer-motion'
import { Menu, X, GitBranch, SquareTerminal } from 'lucide-react'
import logoTavares from '../assets/logo_tavares.png'

const navLinks = [
  { label: 'Sobre', id: 'sobre' },
  { label: 'Experiência', id: 'experiencia' },
  { label: 'Projetos', id: 'projetos' },
  { label: 'Certificações', id: 'certificacoes' },
  { label: 'Habilidades', id: 'habilidades' },
]
const CONTACT_ID = 'contato'

function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)

  const { scrollY, scrollYProgress } = useScroll()
  // Barra de progresso de leitura, como um build carregando.
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 26 })

  // Esconde ao rolar para baixo e reaparece ao rolar para cima.
  useMotionValueEvent(scrollY, 'change', latest => {
    const previous = scrollY.getPrevious() ?? 0
    setScrolled(latest > 20)
    if (latest > previous && latest > 150) {
      setHidden(true)
      setMenuOpen(false)
    } else if (latest < previous) {
      setHidden(false)
    }
  })

  // Marca no menu a seção que está na tela.
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => entries.forEach(entry => entry.isIntersecting && setActive(entry.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    )
    for (const id of [...navLinks.map(l => l.id), CONTACT_ID]) {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [])

  const goTo = (id: string) => {
    setMenuOpen(false)
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  // O destaque deslizante acompanha o hover e, sem hover, fica na seção ativa.
  const highlighted = hovered ?? active

  return (
    <motion.nav
      className="dev-nav"
      animate={{ y: hidden ? '-120%' : 0 }}
      transition={{ type: 'tween', duration: 0.3, ease: 'easeInOut' }}
      aria-label="Navegação principal"
    >
      <style>{`
        .dev-nav { position: fixed; top: 0; left: 0; right: 0; z-index: 1000; padding: 10px 1rem 0; pointer-events: none; }
        .dev-nav-shell {
          pointer-events: auto;
          position: relative;
          max-width: 1200px;
          margin: 0 auto;
          height: 58px;
          display: flex;
          align-items: center;
          gap: 1rem;
          padding: 0 0.6rem 0 1rem;
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.72);
          backdrop-filter: blur(18px) saturate(180%);
          -webkit-backdrop-filter: blur(18px) saturate(180%);
          border: 1px solid rgba(15, 23, 42, 0.08);
          box-shadow: 0 1px 0 rgba(255, 255, 255, 0.6) inset;
          overflow: hidden;
          transition: box-shadow 0.3s, background 0.3s;
        }
        .dev-nav-shell.is-scrolled { background: rgba(255, 255, 255, 0.86); box-shadow: 0 12px 32px -12px rgba(15, 23, 42, 0.18); }

        .dev-nav-brand { display: flex; align-items: center; gap: 0.85rem; flex-shrink: 0; background: none; border: 0; padding: 0; cursor: pointer; }
        .dev-nav-brand img { height: 40px; width: auto; object-fit: contain; }
        .dev-nav-path {
          display: inline-flex; align-items: center; gap: 0.5rem;
          padding-left: 0.85rem; border-left: 1px solid rgba(15, 23, 42, 0.1);
          font-family: var(--mono); font-size: 0.78rem; color: #64748B; white-space: nowrap;
        }
        .dev-nav-path .branch { display: inline-flex; align-items: center; gap: 0.25rem; color: #00A86B; }
        .dev-nav-path .caret { width: 7px; height: 1em; background: #0066FF; animation: caretBlink 1s infinite; }

        .dev-nav-links { display: flex; align-items: center; gap: 2px; margin-left: auto; list-style: none; }
        .dev-nav-link {
          position: relative; display: inline-flex; align-items: center; gap: 0.4rem;
          padding: 0.5rem 0.8rem; border: 0; border-radius: 9px; background: transparent; cursor: pointer;
          font-family: Inter, sans-serif; font-size: 0.9rem; font-weight: 500; color: #475569; white-space: nowrap;
          transition: color 0.2s;
        }
        .dev-nav-link > * { position: relative; }
        .dev-nav-link .idx { font-family: var(--mono); font-size: 0.72rem; color: #94A3B8; transition: color 0.2s; }
        .dev-nav-link.is-on { color: #0F172A; }
        .dev-nav-link.is-on .idx { color: #0066FF; }
        .dev-nav-pill { position: absolute; inset: 0; border-radius: 9px; background: rgba(0, 102, 255, 0.08); border: 1px solid rgba(0, 102, 255, 0.14); }
        .dev-nav-active-dot { position: absolute; left: 50%; bottom: 3px; width: 14px; height: 2px; margin-left: -7px; border-radius: 2px; background: linear-gradient(90deg, #0066FF, #7C3AED); }

        .dev-nav-cta {
          display: inline-flex; align-items: center; gap: 0.45rem; flex-shrink: 0;
          padding: 0.55rem 0.95rem; border: 0; border-radius: 10px; cursor: pointer;
          background: #0F172A; color: #fff;
          font-family: var(--mono); font-size: 0.82rem; font-weight: 600;
          box-shadow: 0 6px 16px -8px rgba(15, 23, 42, 0.6);
          transition: background 0.2s, transform 0.2s;
        }
        .dev-nav-cta:hover { background: #0066FF; transform: translateY(-1px); }
        .dev-nav-cta .prompt { color: #34D399; }
        .dev-nav-cta:hover .prompt { color: #fff; }

        .dev-nav-progress { position: absolute; left: 0; right: 0; bottom: 0; height: 2px; transform-origin: left; background: linear-gradient(90deg, #0066FF, #7C3AED, #00D084); }

        .dev-nav-toggle { display: none; margin-left: auto; width: 42px; height: 42px; border-radius: 10px; border: 1px solid rgba(15, 23, 42, 0.1); background: #fff; color: #0F172A; align-items: center; justify-content: center; cursor: pointer; }

        /* Menu móvel em forma de terminal */
        .dev-nav-term {
          pointer-events: auto;
          max-width: 1200px; margin: 8px auto 0; overflow: hidden;
          border-radius: 14px; background: #0F172A; border: 1px solid rgba(255, 255, 255, 0.08);
          box-shadow: 0 24px 48px -16px rgba(15, 23, 42, 0.55);
          font-family: var(--mono);
        }
        .dev-nav-term-body { padding: 0.9rem 1rem 1rem; }
        .dev-nav-term .cmd { font-size: 0.8rem; color: rgba(255, 255, 255, 0.5); margin-bottom: 0.5rem; }
        .dev-nav-term .cmd .prompt { color: #34D399; font-weight: 600; }
        .dev-nav-term button {
          display: flex; align-items: center; gap: 0.75rem; width: 100%;
          padding: 0.7rem 0.6rem; border: 0; border-radius: 8px; background: transparent; cursor: pointer;
          font-family: var(--mono); font-size: 0.95rem; color: rgba(255, 255, 255, 0.85); text-align: left;
        }
        .dev-nav-term button:hover, .dev-nav-term button.is-on { background: rgba(0, 102, 255, 0.16); color: #fff; }
        .dev-nav-term .idx { color: #82AAFF; font-size: 0.78rem; }
        .dev-nav-term .arrow { margin-left: auto; color: rgba(255, 255, 255, 0.3); }

        @media (max-width: 1180px) { .dev-nav-path { display: none; } }
        @media (max-width: 960px) {
          .dev-nav-links, .dev-nav-cta { display: none; }
          .dev-nav-toggle { display: inline-flex; }
        }
        @media (prefers-reduced-motion: reduce) { .dev-nav-path .caret { animation: none; } }
      `}</style>

      <div className={`dev-nav-shell${scrolled ? ' is-scrolled' : ''}`}>
        <button className="dev-nav-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Voltar ao início">
          <img src={logoTavares} alt="Tavares" />
          <span className="dev-nav-path" aria-hidden="true">
            ~/caio-tavares
            <span className="branch"><GitBranch size={12} />main</span>
            <span className="caret" />
          </span>
        </button>

        <ul className="dev-nav-links" onMouseLeave={() => setHovered(null)}>
          {navLinks.map((link, i) => {
            const on = highlighted === link.id
            return (
              <li key={link.id}>
                <button
                  className={`dev-nav-link${on ? ' is-on' : ''}`}
                  onClick={() => goTo(link.id)}
                  onMouseEnter={() => setHovered(link.id)}
                  aria-current={active === link.id ? 'true' : undefined}
                >
                  {on && <motion.span layoutId="dev-nav-pill" className="dev-nav-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <span className="idx">{String(i + 1).padStart(2, '0')}</span>
                  <span>{link.label}</span>
                  {active === link.id && <motion.span layoutId="dev-nav-active" className="dev-nav-active-dot" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                </button>
              </li>
            )
          })}
        </ul>

        <button className="dev-nav-cta" onClick={() => goTo(CONTACT_ID)}>
          <span className="prompt">&gt;_</span> Contato
        </button>

        <button
          className="dev-nav-toggle"
          onClick={() => setMenuOpen(open => !open)}
          aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <motion.span className="dev-nav-progress" style={{ scaleX: progress }} />
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="dev-nav-term"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          >
            <div className="editor-bar on-dark">
              <span className="editor-dots" aria-hidden="true"><i /><i /><i /></span>
              <span className="editor-file">bash — menu</span>
              <span className="editor-right"><SquareTerminal size={14} /></span>
            </div>
            <div className="dev-nav-term-body">
              <p className="cmd"><span className="prompt">~$</span> ls ./portfolio</p>
              {[...navLinks, { label: 'Contato', id: CONTACT_ID }].map((link, i) => (
                <motion.button
                  key={link.id}
                  className={active === link.id ? 'is-on' : undefined}
                  onClick={() => goTo(link.id)}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.04 * i }}
                >
                  <span className="idx">{String(i + 1).padStart(2, '0')}</span>
                  {link.label}
                  <span className="arrow">→</span>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  )
}

export default Navbar
