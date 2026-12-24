import { useRef } from 'react'
import {
  motion, useScroll, useSpring, useMotionValue, useTransform, useMotionTemplate, useReducedMotion, type Variants,
} from 'framer-motion'
import { experiences, type Experience } from '../data/experiences'
import Section from './Section'
import CodeEyebrow from './CodeEyebrow'

const MONO = "'Fira Code', 'JetBrains Mono', Consolas, monospace"

function withAlpha(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

// Sigla da empresa: "MJ Sistemas" → MJ, "Metro Engenharia" → ME, "Tubomills" → TU.
const monogram = (company: string) => {
  const words = company.split(/\s+/)
  if (words[0].length <= 3) return words[0].toUpperCase()
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase()
}

const slug = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

const listVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07, delayChildren: 0.35 } },
}

const itemVariants: Variants = {
  hidden: { opacity: 0, x: -12 },
  visible: { opacity: 1, x: 0, transition: { type: 'spring', stiffness: 260, damping: 22 } },
}

/** Card de experiência: entra girando em 3D e, no hover, inclina seguindo o mouse com borda e reflexo de luz. */
function ExperienceCard({ exp, index }: { exp: Experience; index: number }) {
  const reduceMotion = useReducedMotion()
  const isCurrent = /atual/i.test(exp.period)

  const pointerX = useMotionValue(0.5)
  const pointerY = useMotionValue(0.5)
  const hover = useMotionValue(0)
  const x = useSpring(pointerX, { stiffness: 200, damping: 22, mass: 0.6 })
  const y = useSpring(pointerY, { stiffness: 200, damping: 22, mass: 0.6 })
  const h = useSpring(hover, { stiffness: 200, damping: 24 })

  const rotateX = useTransform(y, [0, 1], [5, -5])
  const rotateY = useTransform(x, [0, 1], [-7, 7])
  const lift = useTransform(h, [0, 1], [0, -6])
  const posX = useTransform(x, v => `${v * 100}%`)
  const posY = useTransform(y, v => `${v * 100}%`)
  const borderColor = useTransform(h, v => withAlpha(exp.color, 0.15 + v * 0.85))
  const border = useMotionTemplate`radial-gradient(420px circle at ${posX} ${posY}, ${borderColor}, rgba(15, 23, 42, 0.07) 55%)`
  const glare = useMotionTemplate`radial-gradient(520px circle at ${posX} ${posY}, ${withAlpha(exp.color, 0.07)}, transparent 60%)`
  const shadowY = useTransform(h, [0, 1], [10, 30])
  const shadowBlur = useTransform(h, [0, 1], [30, 60])
  const shadowColor = useTransform(h, v => withAlpha(exp.color, 0.06 + v * 0.16))
  const shadow = useMotionTemplate`0 ${shadowY}px ${shadowBlur}px -18px ${shadowColor}`

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || reduceMotion) return
    const rect = e.currentTarget.getBoundingClientRect()
    pointerX.set((e.clientX - rect.left) / rect.width)
    pointerY.set((e.clientY - rect.top) / rect.height)
  }
  const handleLeave = () => {
    pointerX.set(0.5)
    pointerY.set(0.5)
    hover.set(0)
  }

  return (
    <div className="exp-item">
      {/* Marcador na linha do tempo */}
      <div className="exp-node" style={{ borderColor: exp.color }}>
        {isCurrent && (
          <motion.span
            className="exp-node-pulse"
            style={{ background: exp.color }}
            animate={{ scale: [1, 2.6], opacity: [0.5, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
          />
        )}
      </div>

      {/* Entrada em 3D: o card gira para a frente ao aparecer */}
      <motion.div
        style={{ perspective: 1400 }}
        initial={{ opacity: 0, x: -50, rotateY: -16 }}
        whileInView={{ opacity: 1, x: 0, rotateY: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ type: 'spring', stiffness: 90, damping: 18, delay: index * 0.08 }}
      >
        <motion.div
          onPointerMove={handleMove}
          onPointerEnter={() => hover.set(1)}
          onPointerLeave={handleLeave}
          style={{
            rotateX: reduceMotion ? 0 : rotateX,
            rotateY: reduceMotion ? 0 : rotateY,
            y: lift,
            transformStyle: 'preserve-3d',
            padding: 1,
            borderRadius: 18,
            background: border,
            boxShadow: shadow,
          }}
        >
          <div className="exp-card">
            <motion.div className="exp-glare" style={{ background: glare, opacity: h }} />

            {/* Barra no estilo editor de código */}
            <div className="exp-bar">
              <span className="exp-dots"><i /><i /><i /></span>
              <span className="exp-file" style={{ fontFamily: MONO }}>~/experiencia/{slug(exp.company)}.md</span>
              <span
                className="exp-period"
                style={isCurrent
                  ? { background: exp.color, color: '#fff', borderColor: exp.color, boxShadow: `0 6px 18px ${withAlpha(exp.color, 0.35)}` }
                  : { background: withAlpha(exp.color, 0.08), color: exp.color, borderColor: withAlpha(exp.color, 0.25) }}
              >
                {isCurrent && <span className="exp-live" />}
                {exp.period}
              </span>
            </div>

            <div className="exp-body">
              <div className="exp-head" style={{ transform: 'translateZ(36px)' }}>
                <span className="exp-monogram" style={{ color: exp.color, background: withAlpha(exp.color, 0.1), borderColor: withAlpha(exp.color, 0.25) }}>
                  {monogram(exp.company)}
                </span>
                <div style={{ minWidth: 0 }}>
                  <h3>{exp.position}</h3>
                  <div className="exp-company">
                    <strong style={{ color: exp.color }}>{exp.company}</strong>
                    <span className="exp-sep">•</span>
                    <span>{exp.location}</span>
                  </div>
                </div>
              </div>

              <p className="exp-desc" style={{ transform: 'translateZ(20px)' }}>{exp.description}</p>

              <motion.ul
                className="exp-list"
                variants={listVariants}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: '-60px' }}
                style={{ transform: 'translateZ(26px)' }}
              >
                {exp.responsibilities.map(item => (
                  <motion.li
                    key={item}
                    variants={itemVariants}
                    whileHover={{ x: 6 }}
                    style={{ '--exp-color': exp.color } as React.CSSProperties}
                  >
                    <span className="exp-arrow" style={{ fontFamily: MONO, color: exp.color }}>›</span>
                    {item}
                  </motion.li>
                ))}
              </motion.ul>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  )
}

function ExperienceSection() {
  const listRef = useRef<HTMLDivElement>(null)
  // A linha do tempo se preenche conforme a seção é rolada.
  const { scrollYProgress } = useScroll({ target: listRef, offset: ['start 75%', 'end 55%'] })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24 })

  return (
    // Forçamos relative e overflow hidden na Section para a onda gigante não vazar da tela
    <Section id="experiencia" className="bg-white" style={{ position: 'relative', overflow: 'hidden' }}>

      <style>{`
        .wave-background-container {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 100%;
          min-width: 1400px;
          height: 400px;
          z-index: 0;
          pointer-events: none;
          opacity: 0.7;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .animated-wave-line { animation: wavePulse 8s ease-in-out infinite alternate; }
        .animated-wave-line-delayed { animation: wavePulse 12s ease-in-out infinite alternate-reverse; }
        @keyframes wavePulse {
          0% { transform: scaleY(0.9) translateY(-10px) rotate(-1deg); }
          100% { transform: scaleY(1.1) translateY(15px) rotate(1deg); }
        }

        /* Linha do tempo */
        .exp-timeline { position: relative; max-width: 900px; margin: 0 auto; display: flex; flex-direction: column; gap: 2.25rem; padding-left: 44px; }
        .exp-line { position: absolute; left: 15px; top: 8px; bottom: 8px; width: 2px; border-radius: 2px; background: #E5E7EB; overflow: hidden; }
        .exp-line-fill { position: absolute; inset: 0; transform-origin: top; background: linear-gradient(180deg, #0066FF, #7C3AED 55%, #00D084); }
        .exp-item { position: relative; }
        .exp-node { position: absolute; left: -36px; top: 26px; width: 16px; height: 16px; border-radius: 50%; background: #fff; border: 3px solid; z-index: 1; }
        .exp-node-pulse { position: absolute; inset: -3px; border-radius: 50%; }

        /* Card */
        .exp-card { position: relative; border-radius: 17px; background: #fff; overflow: hidden; transform-style: preserve-3d; }
        .exp-glare { position: absolute; inset: 0; pointer-events: none; }
        .exp-bar { position: relative; display: flex; align-items: center; gap: 0.75rem; padding: 0.7rem 1.25rem; border-bottom: 1px solid #F1F2F4; background: #FAFBFC; }
        .exp-dots { display: inline-flex; gap: 6px; flex-shrink: 0; }
        .exp-dots i { width: 10px; height: 10px; border-radius: 50%; background: #FF5F57; }
        .exp-dots i:nth-child(2) { background: #FEBC2E; }
        .exp-dots i:nth-child(3) { background: #28C840; }
        .exp-file { font-size: 0.78rem; color: #9CA3AF; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
        .exp-period { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; font-family: Inter, sans-serif; font-weight: 600; font-size: 0.78rem; padding: 0.3rem 0.8rem; border-radius: 999px; border: 1px solid; white-space: nowrap; }
        .exp-live { width: 7px; height: 7px; border-radius: 50%; background: #fff; animation: expBlink 1.4s ease-in-out infinite; }
        @keyframes expBlink { 50% { opacity: 0.3; } }

        .exp-body { position: relative; padding: 1.5rem 1.75rem 1.75rem; transform-style: preserve-3d; }
        .exp-head { display: flex; gap: 1rem; align-items: center; margin-bottom: 1rem; }
        .exp-monogram { flex-shrink: 0; width: 46px; height: 46px; border-radius: 12px; border: 1px solid; display: inline-flex; align-items: center; justify-content: center; font-family: Poppins, sans-serif; font-weight: 700; font-size: 1rem; letter-spacing: -0.02em; }
        .exp-head h3 { font-family: Poppins, sans-serif; font-weight: 700; font-size: 1.2rem; color: #1A1A1A; line-height: 1.3; }
        .exp-company { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.5rem; margin-top: 2px; font-family: Inter, sans-serif; font-size: 0.875rem; color: #6B7280; }
        .exp-company strong { font-family: Poppins, sans-serif; font-weight: 600; font-size: 0.95rem; }
        .exp-sep { color: #D1D5DB; }
        .exp-desc { font-family: Inter, sans-serif; font-size: 0.95rem; color: #4B5563; line-height: 1.7; margin-bottom: 1.1rem; }
        .exp-list { list-style: none; display: grid; gap: 0.15rem; }
        .exp-list li { display: flex; gap: 0.6rem; align-items: flex-start; padding: 0.35rem 0.5rem; margin-left: -0.5rem; border-radius: 8px; font-family: Inter, sans-serif; font-size: 0.9rem; color: #374151; line-height: 1.55; transition: background 0.2s, color 0.2s; cursor: default; }
        .exp-list li:hover { background: color-mix(in srgb, var(--exp-color) 7%, transparent); color: #111827; }
        .exp-arrow { font-weight: 700; flex-shrink: 0; transition: transform 0.2s; }
        .exp-list li:hover .exp-arrow { transform: translateX(3px); }

        @media (max-width: 640px) {
          .exp-timeline { padding-left: 28px; gap: 1.75rem; }
          .exp-line { left: 7px; }
          .exp-node { left: -28px; width: 14px; height: 14px; }
          .exp-bar { padding: 0.6rem 1rem; }
          .exp-file { display: none; }
          .exp-body { padding: 1.25rem 1.1rem 1.4rem; }
          .exp-monogram { width: 40px; height: 40px; font-size: 0.9rem; }
          .exp-head h3 { font-size: 1.08rem; }
        }
      `}</style>

      {/* BACKGROUND: ONDAS BRILHANTES EM GRADIENTE MUDANDO DE FORMA */}
      <div className="wave-background-container">
        <svg viewBox="0 0 1440 320" width="100%" height="100%" preserveAspectRatio="none" style={{ filter: 'drop-shadow(0 0 15px rgba(0, 102, 255, 0.15))' }}>
          <defs>
            <linearGradient id="wave-glow-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(0, 102, 255, 0.0)" />
              <stop offset="30%" stopColor="rgba(0, 102, 255, 0.12)" />
              <stop offset="50%" stopColor="rgba(138, 43, 226, 0.18)" />
              <stop offset="70%" stopColor="rgba(0, 102, 255, 0.12)" />
              <stop offset="100%" stopColor="rgba(0, 102, 255, 0.0)" />
            </linearGradient>
          </defs>
          <path className="animated-wave-line" fill="none" stroke="url(#wave-glow-grad)" strokeWidth="3" d="M0,96 C288,160 576,32 864,192 C1152,352 1320,160 1440,128" />
          <path className="animated-wave-line-delayed" fill="none" stroke="url(#wave-glow-grad)" strokeWidth="1.5" d="M0,192 C360,64 540,288 900,128 C1260,32 1380,192 1440,224" />
        </svg>
      </div>

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 1.5rem', paddingBottom: '5rem', position: 'relative', zIndex: 1 }}>
        <div style={{ marginTop: '3rem' }}><CodeEyebrow command="git log --experiencia" /></div>
        <h2 className="section-title">Experiência Profissional</h2>
        <div className="section-title-underline" />
        <p className="section-subtitle">Minha trajetória profissional e aprendizados</p>

        <div ref={listRef} className="exp-timeline">
          <div className="exp-line">
            <motion.div className="exp-line-fill" style={{ scaleY: progress }} />
          </div>
          {experiences.map((exp, i) => (
            <ExperienceCard key={exp.company} exp={exp} index={i} />
          ))}
        </div>
      </div>
    </Section>
  )
}

export default ExperienceSection
