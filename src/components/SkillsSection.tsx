import { useState } from 'react'
import { motion, AnimatePresence, useMotionTemplate, useTransform, type Variants } from 'framer-motion'
import { CodeXml, Database, Map as MapIcon, Workflow, Wrench, Users, type LucideIcon } from 'lucide-react'
import { skillCategories, type SkillCategory } from '../data/skills'
import { categoryTitle } from '../data/skillGlossary'
import Section from './Section'
import CodeEyebrow from './CodeEyebrow'
import EditorBar from './EditorBar'
import useTilt from '../hooks/useTilt'

type Mode = 'simple' | 'code'

const icons: Record<string, LucideIcon> = {
  'Desenvolvimento': CodeXml,
  'Banco de Dados': Database,
  'Geoprocessamento': MapIcon,
  'Power Platform': Workflow,
  'Ferramentas': Wrench,
  'Qualidades': Users,
}

const gridVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
}

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 40, rotateX: -10 },
  visible: { opacity: 1, y: 0, rotateX: 0, transition: { type: 'spring', stiffness: 120, damping: 18 } },
}

const swap = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.2 },
}

const plain = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '')
const fileName = (title: string) => plain(title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
const varName = (title: string) =>
  plain(title).split(/[^A-Za-z0-9]+/).filter(Boolean)
    .map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join('')

function withAlpha(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

function SkillCard({ cat, mode }: { cat: SkillCategory; mode: Mode }) {
  const tilt = useTilt({ maxX: 4, maxY: 5, liftPx: 5 })

  const glow = useTransform(tilt.hover, v => withAlpha(cat.color, 0.12 + v * 0.75))
  const border = useMotionTemplate`radial-gradient(340px circle at ${tilt.posX} ${tilt.posY}, ${glow}, rgba(15, 23, 42, 0.08) 55%)`
  const shadowColor = useTransform(tilt.hover, v => withAlpha(cat.color, v * 0.35))
  const shadow = useMotionTemplate`0 22px 44px -22px ${shadowColor}`

  const Icon = icons[cat.title] ?? CodeXml
  const chipStyle = { '--skill-color': cat.color, '--skill-bg': cat.bgColor } as React.CSSProperties

  return (
    <motion.div variants={cardVariants} style={{ perspective: 1000 }}>
      <motion.div
        {...tilt.handlers}
        style={{
          rotateX: tilt.rotateX,
          rotateY: tilt.rotateY,
          y: tilt.lift,
          padding: 1,
          borderRadius: 16,
          background: border,
          boxShadow: shadow,
          height: '100%',
        }}
      >
        <div className="skill-card">
          <EditorBar
            file={`skills/${fileName(cat.title)}.ts`}
            right={<span style={{ color: cat.color }}>{cat.skills.length} itens</span>}
          />

          <AnimatePresence mode="wait" initial={false}>
            {mode === 'simple' ? (
              <motion.div key="simple" className="skill-simple" {...swap}>
                <div className="skill-head">
                  <span className="skill-icon" style={{ color: cat.color, background: cat.bgColor, borderColor: withAlpha(cat.color, 0.25) }}>
                    <Icon size={20} />
                  </span>
                  <h3>{categoryTitle[cat.title] ?? cat.title}</h3>
                </div>
                <div className="skill-chips">
                  {cat.skills.map(skill => <span key={skill} className="skill-chip" style={chipStyle}>{skill}</span>)}
                </div>
              </motion.div>
            ) : (
              <motion.div key="code" className="skill-code" {...swap}>
                <div><span className="skill-kw">export const</span> <span style={{ color: cat.color, fontWeight: 600 }}>{varName(cat.title)}</span> <span className="skill-punct">= [</span></div>
                <div className="skill-tokens">
                  {cat.skills.map(skill => <span key={skill} className="skill-token" style={chipStyle}>'{skill}'</span>)}
                </div>
                <div><span className="skill-punct">]</span></div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  )
}

function SkillsSection() {
  const [mode, setMode] = useState<Mode>('simple')

  return (
    <Section id="habilidades" className="bg-white" style={{ paddingTop: '6rem' }}>
      <style>{`
        .skill-card { height: 100%; border-radius: 15px; background: #fff; overflow: hidden; display: flex; flex-direction: column; }

        /* Modo linguagem simples */
        .skill-simple { flex: 1; display: flex; flex-direction: column; gap: 1rem; padding: 1.25rem 1.3rem 1.4rem; }
        .skill-head { display: flex; align-items: center; gap: 0.75rem; }
        .skill-icon { flex-shrink: 0; width: 42px; height: 42px; border-radius: 12px; border: 1px solid; display: inline-flex; align-items: center; justify-content: center; }
        .skill-head h3 { font-family: Poppins, sans-serif; font-weight: 600; font-size: 1.08rem; color: #1A1A1A; line-height: 1.3; }
        .skill-chips { display: flex; flex-wrap: wrap; gap: 0.45rem; }
        .skill-chip {
          font-family: Inter, sans-serif;
          font-size: 0.82rem;
          font-weight: 500;
          line-height: 1;
          color: var(--skill-color);
          background: var(--skill-bg);
          border: 1px solid color-mix(in srgb, var(--skill-color) 22%, transparent);
          padding: 0.42rem 0.75rem;
          border-radius: 999px;
          cursor: default;
          transition: background 0.2s, color 0.2s, transform 0.2s, box-shadow 0.2s;
        }
        .skill-chip:hover {
          background: var(--skill-color);
          color: #fff;
          transform: translateY(-2px);
          box-shadow: 0 6px 14px -6px var(--skill-color);
        }

        /* Modo código */
        .skill-code { flex: 1; padding: 1.1rem 1.25rem 1.3rem; font-family: var(--mono); font-size: 0.85rem; line-height: 1.6; display: flex; flex-direction: column; gap: 0.6rem; }
        .skill-kw { color: #7C3AED; }
        .skill-punct { color: #9CA3AF; }
        .skill-tokens { display: flex; flex-wrap: wrap; gap: 0.45rem; padding-left: 1rem; }
        .skill-token { font-size: 0.8rem; color: var(--skill-color); background: var(--skill-bg); border: 1px solid color-mix(in srgb, var(--skill-color) 22%, transparent); padding: 0.3rem 0.65rem; border-radius: 6px; }

        /* Alternador simples / código */
        .skill-toggle { display: inline-flex; padding: 4px; border-radius: 999px; background: #F3F4F6; border: 1px solid #E5E7EB; margin: -1.5rem auto 2.5rem; }
        .skill-toggle .label-short { display: none; }
        .skill-toggle button { position: relative; display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.5rem 1rem; border: 0; border-radius: 999px; background: transparent; font-family: Inter, sans-serif; font-size: 0.85rem; font-weight: 500; color: #6B7280; cursor: pointer; white-space: nowrap; transition: color 0.2s; }
        .skill-toggle button[aria-pressed="true"] { color: #111827; }
        .skill-toggle-bg { position: absolute; inset: 0; border-radius: 999px; background: #fff; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.1); }
        .skill-toggle button > span { position: relative; }
        .skill-toggle .mono { font-family: var(--mono); font-weight: 600; color: #0066FF; }

        @media (max-width: 480px) {
          .skill-toggle button { padding: 0.5rem 0.9rem; font-size: 0.82rem; }
          .skill-toggle .label-long { display: none; }
          .skill-toggle .label-short { display: inline; }
        }
      `}</style>

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 1.5rem', marginBottom: '4rem' }}>
        <CodeEyebrow command="npm ls --skills" />
        <h2 className="section-title">Habilidades</h2>
        <div className="section-title-underline" />
        <p className="section-subtitle">Tecnologias e competências que domino</p>

        <div style={{ textAlign: 'center' }}>
          <div className="skill-toggle" role="group" aria-label="Modo de exibição das habilidades">
            {([['simple', 'Aa', 'Linguagem simples', 'Simples'], ['code', '</>', 'Ver como código', 'Código']] as const).map(([value, glyph, label, short]) => (
              <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}>
                {mode === value && <motion.span layoutId="skill-toggle-bg" className="skill-toggle-bg" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                <span className="mono">{glyph}</span>
                <span className="label-long">{label}</span>
                <span className="label-short">{short}</span>
              </button>
            ))}
          </div>
        </div>

        <motion.div
          variants={gridVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-50px' }}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))',
            gap: '1.5rem',
          }}
        >
          {skillCategories.map(cat => <SkillCard key={cat.title} cat={cat} mode={mode} />)}
        </motion.div>
      </div>
    </Section>
  )
}

export default SkillsSection
