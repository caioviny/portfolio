import { motion, useMotionValue, useSpring, useTransform, useMotionTemplate, useReducedMotion, type Variants } from 'framer-motion'

interface Props {
  icon: React.ReactNode
  title: string
  items: string[]
  color: string // hex, ex.: #60A5FA
  index: number
  variants?: Variants
}

const tiltSpring = { stiffness: 220, damping: 20, mass: 0.6 }
const hoverSpring = { stiffness: 200, damping: 22 }

function withAlpha(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

/**
 * Card de competência em 3D: inclina seguindo o mouse, com borda e reflexo de luz
 * que acompanham o cursor e camadas (ícone, título, tecnologias) em profundidades diferentes.
 */
export default function CompetencyCard3D({ icon, title, items, color, index, variants }: Props) {
  const reduceMotion = useReducedMotion()

  // Posição do mouse dentro do card (0 a 1) e intensidade do hover (0 a 1).
  const pointerX = useMotionValue(0.5)
  const pointerY = useMotionValue(0.5)
  const hover = useMotionValue(0)
  const x = useSpring(pointerX, tiltSpring)
  const y = useSpring(pointerY, tiltSpring)
  const h = useSpring(hover, hoverSpring)

  const rotateX = useTransform(y, [0, 1], [12, -12])
  const rotateY = useTransform(x, [0, 1], [-14, 14])
  const lift = useTransform(h, [0, 1], [0, -8])
  const posX = useTransform(x, v => `${v * 100}%`)
  const posY = useTransform(y, v => `${v * 100}%`)

  // Em repouso a borda fica discreta; no hover a cor acende onde está o cursor.
  const borderColor = useTransform(h, v => withAlpha(color, 0.18 + v * 0.82))
  const border = useMotionTemplate`radial-gradient(280px circle at ${posX} ${posY}, ${borderColor}, rgba(255, 255, 255, 0.09) 45%, rgba(255, 255, 255, 0.05) 75%)`
  const glare = useMotionTemplate`radial-gradient(340px circle at ${posX} ${posY}, rgba(255, 255, 255, 0.13), transparent 55%)`
  const shadowY = useTransform(h, [0, 1], [0, 24])
  const shadowBlur = useTransform(h, [0, 1], [0, 46])
  const shadowColor = useTransform(h, v => withAlpha(color, v * 0.55))
  const shadow = useMotionTemplate`0 ${shadowY}px ${shadowBlur}px -14px ${shadowColor}`
  const iconRotate = useTransform(h, [0, 1], [0, -8])
  const iconScale = useTransform(h, [0, 1], [1, 1.1])
  const iconGlow = useTransform(h, [0, 1], [0, 28])
  const iconShadow = useMotionTemplate`0 0 ${iconGlow}px ${withAlpha(color, 0.6)}`
  const barWidth = useTransform(h, [0, 1], ['18%', '100%'])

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
    <motion.div variants={variants} style={{ perspective: 900, height: '100%' }}>
      <motion.div
        onPointerMove={handleMove}
        onPointerEnter={() => hover.set(1)}
        onPointerLeave={handleLeave}
        style={{
          rotateX: reduceMotion ? 0 : rotateX,
          rotateY: reduceMotion ? 0 : rotateY,
          y: lift,
          transformStyle: 'preserve-3d',
          height: '100%',
          padding: 1,
          borderRadius: 20,
          background: border,
          boxShadow: shadow,
          cursor: 'default',
        }}
      >
        <div
          style={{
            position: 'relative',
            height: '100%',
            borderRadius: 19,
            padding: '1.5rem 1.4rem 1.4rem',
            background: 'linear-gradient(160deg, rgba(24, 22, 56, 0.96), rgba(14, 13, 34, 0.96))',
            transformStyle: 'preserve-3d',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.9rem',
          }}
        >
          {/* Reflexo de luz que segue o cursor */}
          <motion.div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 19,
              background: glare,
              opacity: h,
              pointerEvents: 'none',
            }}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', transform: 'translateZ(60px)' }}>
            <motion.div
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color,
                background: withAlpha(color, 0.12),
                border: `1px solid ${withAlpha(color, 0.35)}`,
                rotate: iconRotate,
                scale: iconScale,
                boxShadow: iconShadow,
              }}
            >
              {icon}
            </motion.div>
            <span style={{ fontFamily: "'Fira Code', Consolas, monospace", fontSize: '0.75rem', color: 'rgba(255, 255, 255, 0.3)' }}>
              {String(index + 1).padStart(2, '0')}
            </span>
          </div>

          <h3
            style={{
              fontFamily: 'Poppins, sans-serif',
              fontWeight: 600,
              fontSize: '1.08rem',
              lineHeight: 1.3,
              color: 'white',
              overflowWrap: 'break-word',
              transform: 'translateZ(40px)',
            }}
          >
            {title}
          </h3>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', transform: 'translateZ(28px)' }}>
            {items.map(item => (
              <span
                key={item}
                className="competency-chip"
                style={{ '--chip-color': withAlpha(color, 0.5) } as React.CSSProperties}
              >
                {item}
              </span>
            ))}
          </div>

          {/* Barra de destaque que se estende no hover */}
          <motion.div
            style={{
              marginTop: 'auto',
              height: 2,
              width: barWidth,
              borderRadius: 2,
              background: `linear-gradient(90deg, ${color}, ${withAlpha(color, 0)})`,
              transform: 'translateZ(20px)',
            }}
          />
        </div>
      </motion.div>
    </motion.div>
  )
}
