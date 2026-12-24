import { useState, useEffect, useRef } from 'react'
import {
  motion, AnimatePresence, useMotionValue, useSpring, useTransform, useMotionTemplate, useReducedMotion,
} from 'framer-motion'
import { ChevronDown, Download, ArrowRight } from 'lucide-react'
import useMouseOrbs from '../hooks/useMouseOrbs'
import InteractiveField from './InteractiveField'

const dynamicSkills = [
  'Desenvolvedor Full Stack',
  'Power Platform',
  'Geoprocessamento',
  'Banco de Dados SQL',
]

const NAME = 'Caio Tavares'

// Mesmo degradê do .gradient-text (azul → roxo), calculado letra a letra
// para que cada letra possa se mover sozinha no hover.
function letterColor(index: number, total: number) {
  const from = [0x00, 0x66, 0xff]
  const to = [0x7c, 0x3a, 0xed]
  const t = total > 1 ? index / (total - 1) : 0
  const [r, g, b] = from.map((c, i) => Math.round(c + (to[i] - c) * t))
  return `rgb(${r}, ${g}, ${b})`
}

const tiltSpring = { stiffness: 150, damping: 18, mass: 0.5 }
const letterSpring = { type: 'spring' as const, stiffness: 500, damping: 14 }

function HeroSection() {
  const [skillIdx, setSkillIdx] = useState(0)
  const [visible, setVisible] = useState(true)
  const containerRef = useRef<HTMLElement | null>(null)
  const mouse = useMouseOrbs(containerRef)
  const reduceMotion = useReducedMotion()

  // Posição do mouse no hero, de -0.5 a 0.5 nos dois eixos. Motion values não re-renderizam o React.
  const pointerX = useMotionValue(0)
  const pointerY = useMotionValue(0)
  const x = useSpring(pointerX, tiltSpring)
  const y = useSpring(pointerY, tiltSpring)

  const rotateX = useTransform(y, [-0.5, 0.5], [10, -10])
  const rotateY = useTransform(x, [-0.5, 0.5], [-14, 14])
  const shadowX = useTransform(x, [-0.5, 0.5], [18, -18])
  const shadowY = useTransform(y, [-0.5, 0.5], [18, -18])
  const titleShadow = useMotionTemplate`${shadowX}px ${shadowY}px 30px rgba(0, 102, 255, 0.18)`
  const spotX = useTransform(x, [-0.5, 0.5], [0, 100])
  const spotY = useTransform(y, [-0.5, 0.5], [0, 100])
  const spotlight = useMotionTemplate`radial-gradient(560px circle at ${spotX}% ${spotY}%, rgba(0, 102, 255, 0.12), transparent 65%)`

  useEffect(() => {
    const interval = setInterval(() => {
      setVisible(false)
      setTimeout(() => {
        setSkillIdx(i => (i + 1) % dynamicSkills.length)
        setVisible(true)
      }, 400)
    }, 3000)
    return () => clearInterval(interval)
  }, [])

  const handleProjectsClick = () => {
    document.getElementById('projetos')?.scrollIntoView({ behavior: 'smooth' })
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || reduceMotion) return
    const rect = e.currentTarget.getBoundingClientRect()
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5)
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5)
  }

  const handlePointerLeave = () => {
    pointerX.set(0)
    pointerY.set(0)
  }

  const words = NAME.split(' ')
  const totalLetters = words.join('').length

  return (
    <section
      ref={containerRef as React.RefObject<HTMLElement>}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #EEF2FF 0%, #F0FDF4 50%, #EFF6FF 100%)',
        display: 'flex',
        alignItems: 'center',
        position: 'relative',
        overflow: 'hidden',
        paddingTop: 68,
      }}
    >
      {/* Fundo interativo com cara de terminal: grade que vira código perto do mouse e no clique */}
      <InteractiveField />

      {/* Orbs */}
      <div className="orb orb-blue" style={{ left: mouse.x * 0.06 - 80, top: mouse.y * 0.06 + 50, transition: 'left 0.2s ease, top 0.2s ease' }} />
      <div className="orb orb-green" style={{ right: -mouse.x * 0.04 + 100, top: mouse.y * 0.05 + 200, transition: 'right 0.25s ease, top 0.25s ease' }} />
      <div className="orb orb-purple" style={{ left: mouse.x * 0.03 + 300, bottom: -mouse.y * 0.04 + 100, transition: 'left 0.3s ease, bottom 0.3s ease' }} />

      {/* Luz que acompanha o mouse */}
      <motion.div style={{ position: 'absolute', inset: 0, background: spotlight, pointerEvents: 'none' }} />

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '4rem 1.5rem', position: 'relative', zIndex: 1, width: '100%' }}>
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          style={{ maxWidth: 750 }}
        >
          {/* Bloco 3D: inclina seguindo o mouse; cada camada fica a uma profundidade diferente */}
          <motion.div
            style={{
              rotateX,
              rotateY,
              transformPerspective: 1100,
              transformStyle: 'preserve-3d',
            }}
          >
            {/* Dynamic skill badge */}
            <div style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: 10, transform: 'translateZ(30px)' }}>
              <div style={{ width: 32, height: 2, background: '#0066FF', borderRadius: 1 }} />
              <AnimatePresence mode="wait">
                {visible && (
                  <motion.span
                    key={skillIdx}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.35 }}
                    style={{
                      fontFamily: 'Inter, sans-serif',
                      fontWeight: 600,
                      fontSize: 15,
                      color: '#0066FF',
                      letterSpacing: '0.02em',
                    }}
                  >
                    {dynamicSkills[skillIdx]}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            {/* Main title */}
            <motion.h1
              aria-label={`Olá, eu sou ${NAME}`}
              style={{
                fontFamily: 'Poppins, sans-serif',
                fontWeight: 800,
                fontSize: 'clamp(2.2rem, 6vw, 3.8rem)',
                lineHeight: 1.15,
                color: '#1A1A1A',
                marginBottom: '1.25rem',
                transform: 'translateZ(80px)',
                textShadow: titleShadow,
              }}
            >
              <span aria-hidden="true">
                Olá, eu sou{' '}
                {words.map((word, w) => {
                  const offset = words.slice(0, w).join('').length
                  return (
                    <span key={word}>
                      <span style={{ display: 'inline-block', whiteSpace: 'nowrap' }}>
                        {word.split('').map((char, c) => {
                          const i = offset + c
                          return (
                            <motion.span
                              key={i}
                              style={{ display: 'inline-block', color: letterColor(i, totalLetters), cursor: 'default' }}
                              whileHover={{ y: -12, scale: 1.18, rotate: i % 2 === 0 ? -6 : 6 }}
                              transition={letterSpring}
                            >
                              {char}
                            </motion.span>
                          )
                        })}
                      </span>
                      {w < words.length - 1 && ' '}
                    </span>
                  )
                })}
              </span>
            </motion.h1>

            {/* Description */}
            <p style={{
              fontFamily: 'Inter, sans-serif',
              fontSize: 'clamp(1rem, 2vw, 1.175rem)',
              color: '#4B5563',
              lineHeight: 1.75,
              marginBottom: '2.5rem',
              maxWidth: 580,
              transform: 'translateZ(40px)',
            }}>
              Desenvolvedor focado em criar aplicações modernas, intuitivas e eficientes,
              sempre buscando unir performance, experiência do usuário e soluções práticas.
            </p>

            {/* CTAs */}
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', transform: 'translateZ(60px)' }}>
              <button className="btn-primary" onClick={handleProjectsClick}>
                Ver Projetos <ArrowRight size={18} />
              </button>
              <a className="btn-outline" href={`${import.meta.env.BASE_URL}curriculo-caio-tavares.pdf`} download>
                Baixar Currículo <Download size={18} />
              </a>
            </div>
          </motion.div>
        </motion.div>

        {/* Scroll indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.5, duration: 0.8 }}
          style={{ position: 'absolute', bottom: 40, left: '50%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}
        >
          <motion.div animate={{ y: [0, 8, 0] }} transition={{ repeat: Infinity, duration: 1.5 }}>
            <ChevronDown size={20} color="#9CA3AF" />
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}

export default HeroSection
