import { useState } from 'react'
import { motion, AnimatePresence, useMotionTemplate, useTransform, type Variants } from 'framer-motion'
import { Award, BookOpen, GraduationCap, Star, Folder, FolderOpen, FileJson, GitBranch } from 'lucide-react'
import { certifications, type Certification } from '../data/certifications'
import CodeEyebrow from './CodeEyebrow'
import useTilt from '../hooks/useTilt'

// ─── ICON mapping per issuer ────────────────────────────────────────────────
function IssuerIcon({ issuer, size = 16 }: { issuer: string; size?: number }) {
  if (issuer === 'SENAI') return <GraduationCap size={size} />
  if (issuer === 'Rocketseat') return <Star size={size} />
  if (issuer === 'EF SET') return <BookOpen size={size} />
  return <Award size={size} />
}

// ─── Unique categories ───────────────────────────────────────────────────────
const ALL = 'Todas'
const categories = [ALL, ...Array.from(new Set(certifications.map(c => c.category)))]

const fileName = (category: string) =>
  category.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '.json'

function withAlpha(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

// ─── Animation variants ─────────────────────────────────────────────────────
const gridVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.06, delayChildren: 0.05 } },
}

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 24, rotateX: -12 },
  visible: { opacity: 1, y: 0, rotateX: 0, transition: { type: 'spring', stiffness: 160, damping: 20 } },
  exit: { opacity: 0, y: -10, transition: { duration: 0.15 } },
}

// ─── Card: um certificado escrito como objeto JSON ───────────────────────────
function CertCard({ cert, index }: { cert: Certification; index: number }) {
  const tilt = useTilt({ maxX: 7, maxY: 9, liftPx: 5 })
  const borderColor = useTransform(tilt.hover, v => withAlpha(cert.color, 0.12 + v * 0.88))
  const border = useMotionTemplate`radial-gradient(300px circle at ${tilt.posX} ${tilt.posY}, ${borderColor}, rgba(255, 255, 255, 0.07) 55%)`
  const glare = useMotionTemplate`radial-gradient(320px circle at ${tilt.posX} ${tilt.posY}, ${withAlpha(cert.color, 0.12)}, transparent 60%)`

  const lines: { key: string; value: string; highlight?: boolean }[] = [
    { key: 'titulo', value: cert.title, highlight: true },
    { key: 'emissor', value: cert.issuer },
    { key: 'data', value: cert.date },
    { key: 'categoria', value: cert.category },
  ]

  return (
    <motion.div variants={cardVariants} style={{ perspective: 1000 }} layout>
      <motion.div
        {...tilt.handlers}
        style={{
          rotateX: tilt.rotateX,
          rotateY: tilt.rotateY,
          y: tilt.lift,
          padding: 1,
          borderRadius: 14,
          background: border,
          transformStyle: 'preserve-3d',
          height: '100%',
        }}
      >
        <div className="cert-card">
          <motion.div className="cert-glare" style={{ background: glare, opacity: tilt.hover }} />

          <div className="cert-card-head">
            <span className="cert-icon" style={{ color: cert.color, background: withAlpha(cert.color, 0.12), borderColor: withAlpha(cert.color, 0.3) }}>
              <IssuerIcon issuer={cert.issuer} />
            </span>
            <span className="cert-var">
              <span className="tk-keyword">const</span> <span className="tk-var">cert{String(index + 1).padStart(2, '0')}</span> <span className="tk-punct">=</span> <span className="tk-punct">{'{'}</span>
            </span>
          </div>

          <div className="cert-code">
            {lines.map((line, i) => (
              <div key={line.key} className="cert-line">
                <span className="cert-ln">{i + 2}</span>
                <span className="cert-text">
                  <span className="tk-key">{line.key}</span>
                  <span className="tk-punct">: </span>
                  <span className={line.highlight ? 'tk-string-strong' : 'tk-string'}>"{line.value}"</span>
                  <span className="tk-punct">,</span>
                </span>
              </div>
            ))}
            <div className="cert-line">
              <span className="cert-ln">{lines.length + 2}</span>
              <span className="tk-punct">{'}'}</span>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

// ─── Component ───────────────────────────────────────────────────────────────
function CertificationsSection() {
  const [activeCategory, setActiveCategory] = useState(ALL)

  const filtered = activeCategory === ALL
    ? certifications
    : certifications.filter(c => c.category === activeCategory)

  const countOf = (cat: string) => cat === ALL ? certifications.length : certifications.filter(c => c.category === cat).length

  return (
    <section id="certificacoes" className="cert-section">
      <style>{`
        .cert-section {
          position: relative;
          padding: 6rem 0 7rem;
          background: #0B1020;
          overflow: hidden;
        }
        .cert-section::before {
          content: '';
          position: absolute;
          inset: 0;
          background-image:
            linear-gradient(to right, rgba(147, 197, 253, 0.05) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(147, 197, 253, 0.05) 1px, transparent 1px);
          background-size: 48px 48px;
          mask-image: radial-gradient(ellipse at 50% 30%, #000 30%, transparent 75%);
          -webkit-mask-image: radial-gradient(ellipse at 50% 30%, #000 30%, transparent 75%);
          pointer-events: none;
        }
        .cert-glow {
          position: absolute;
          width: 60%;
          height: 50%;
          left: 20%;
          top: -10%;
          background: radial-gradient(ellipse, rgba(0, 102, 255, 0.18), transparent 70%);
          filter: blur(40px);
          pointer-events: none;
        }

        /* Janela da IDE */
        .ide {
          position: relative;
          border-radius: 16px;
          overflow: hidden;
          background: #0F1629;
          border: 1px solid rgba(255, 255, 255, 0.08);
          box-shadow: 0 30px 80px -30px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(0, 102, 255, 0.05);
        }
        .ide-body { display: grid; grid-template-columns: 270px minmax(0, 1fr); min-height: 520px; }
        .ide-file-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; }

        .ide-explorer {
          border-right: 1px solid rgba(255, 255, 255, 0.07);
          background: rgba(255, 255, 255, 0.015);
          padding: 1rem 0.5rem;
          font-family: var(--mono);
          font-size: 0.8rem;
        }
        .ide-label { padding: 0 0.75rem 0.75rem; font-size: 0.68rem; letter-spacing: 0.12em; color: rgba(255, 255, 255, 0.35); }
        .ide-folder { display: flex; align-items: center; gap: 0.45rem; padding: 0.3rem 0.75rem; color: rgba(255, 255, 255, 0.75); }
        .ide-files { display: flex; flex-direction: column; gap: 2px; padding-left: 0.9rem; }
        .ide-file {
          position: relative;
          display: flex;
          align-items: center;
          gap: 0.45rem;
          width: 100%;
          padding: 0.38rem 0.75rem;
          border: 0;
          border-radius: 6px;
          background: transparent;
          color: rgba(255, 255, 255, 0.55);
          font: inherit;
          text-align: left;
          cursor: pointer;
          transition: color 0.15s, background 0.15s;
          white-space: nowrap;
        }
        .ide-file:hover { color: #fff; background: rgba(255, 255, 255, 0.04); }
        .ide-file.active { color: #fff; }
        .ide-file-active-bg { position: absolute; inset: 0; border-radius: 6px; background: rgba(0, 102, 255, 0.18); border: 1px solid rgba(0, 102, 255, 0.35); }
        .ide-file > * { position: relative; }
        .ide-count { margin-left: auto; font-size: 0.7rem; color: rgba(255, 255, 255, 0.35); }

        .ide-editor { display: flex; flex-direction: column; min-width: 0; }
        .ide-tabs { display: flex; border-bottom: 1px solid rgba(255, 255, 255, 0.07); background: rgba(255, 255, 255, 0.02); font-family: var(--mono); font-size: 0.78rem; }
        .ide-tab { display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.65rem 1rem; color: #fff; background: #0F1629; border-right: 1px solid rgba(255, 255, 255, 0.07); box-shadow: inset 0 2px 0 #0066FF; }
        .ide-tab-close { color: rgba(255, 255, 255, 0.35); margin-left: 0.25rem; }
        .ide-content { padding: 1.5rem; flex: 1; }
        .cert-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 1rem; }

        /* Card de certificado */
        .cert-card {
          position: relative;
          height: 100%;
          border-radius: 13px;
          background: linear-gradient(160deg, #131C33, #0E1527);
          padding: 1rem 1.1rem 1.1rem;
          overflow: hidden;
          font-family: var(--mono);
          font-size: 0.8rem;
          line-height: 1.7;
        }
        .cert-glare { position: absolute; inset: 0; pointer-events: none; }
        .cert-card-head { position: relative; display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.4rem; }
        .cert-icon { flex-shrink: 0; width: 30px; height: 30px; border-radius: 8px; border: 1px solid; display: inline-flex; align-items: center; justify-content: center; }
        .cert-var { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cert-code { position: relative; }
        .cert-line { display: grid; grid-template-columns: 1.6rem minmax(0, 1fr); }
        .cert-ln { color: rgba(255, 255, 255, 0.2); user-select: none; }
        .cert-text { padding-left: 1rem; overflow-wrap: anywhere; }

        .tk-keyword { color: #C792EA; }
        .tk-var { color: #82AAFF; }
        .tk-key { color: #7FDBCA; }
        .tk-punct { color: rgba(255, 255, 255, 0.45); }
        .tk-string { color: #ECC48D; }
        .tk-string-strong { color: #FFFFFF; font-weight: 500; }

        .ide-status {
          display: flex;
          align-items: center;
          gap: 1.25rem;
          padding: 0.35rem 1rem;
          background: #0066FF;
          color: rgba(255, 255, 255, 0.92);
          font-family: var(--mono);
          font-size: 0.72rem;
        }
        .ide-status span { display: inline-flex; align-items: center; gap: 0.35rem; }
        .ide-status .push { margin-left: auto; }

        @media (max-width: 860px) {
          .ide-body { grid-template-columns: minmax(0, 1fr); }
          .ide-explorer { min-width: 0; }
          .ide-explorer { border-right: 0; border-bottom: 1px solid rgba(255, 255, 255, 0.07); padding: 0.75rem 0.5rem; }
          .ide-label, .ide-folder { display: none; }
          .ide-files { flex-direction: row; overflow-x: auto; padding-left: 0; scrollbar-width: none; }
          .ide-files::-webkit-scrollbar { display: none; }
          .ide-file { width: auto; }
          .ide-content { padding: 1rem; }
        }
        @media (max-width: 560px) {
          .ide-status .hide-sm { display: none; }
        }
      `}</style>

      <div className="cert-glow" />

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 1.5rem', position: 'relative', zIndex: 1 }}>

        {/* ── Header ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          style={{ textAlign: 'center', marginBottom: '3rem' }}
        >
          <CodeEyebrow command="cat certificacoes.json" dark />
          <h2 style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 800, fontSize: 'clamp(2rem, 4vw, 2.75rem)', color: '#fff', marginBottom: '0.75rem' }}>
            Formação &amp;{' '}
            <span style={{ background: 'linear-gradient(90deg, #4D94FF, #A78BFA)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Certificações
            </span>
          </h2>
          <p style={{ fontFamily: 'Inter, sans-serif', color: 'rgba(255, 255, 255, 0.6)', fontSize: '1.05rem', maxWidth: 560, margin: '0 auto', lineHeight: 1.7 }}>
            Minha jornada de aprendizado contínuo — desenvolvimento, dados e infraestrutura.
          </p>
        </motion.div>

        {/* ── Janela da IDE ── */}
        <motion.div
          className="ide"
          initial={{ opacity: 0, y: 40, rotateX: 8 }}
          whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ type: 'spring', stiffness: 70, damping: 18 }}
          style={{ transformPerspective: 1600 }}
        >
          <div className="editor-bar on-dark">
            <span className="editor-dots" aria-hidden="true"><i /><i /><i /></span>
            <span className="editor-file">caio-tavares — certificacoes</span>
          </div>

          <div className="ide-body">
            {/* Explorador de arquivos: cada categoria é um arquivo (e o filtro da seção) */}
            <nav className="ide-explorer" aria-label="Filtrar certificações por categoria">
              <div className="ide-label">EXPLORADOR</div>
              <div className="ide-folder">
                {activeCategory === ALL ? <FolderOpen size={15} color="#FEBC2E" /> : <Folder size={15} color="#FEBC2E" />}
                certificacoes/
              </div>
              <div className="ide-files">
                {categories.map(cat => {
                  const active = cat === activeCategory
                  return (
                    <button
                      key={cat}
                      className={`ide-file${active ? ' active' : ''}`}
                      onClick={() => setActiveCategory(cat)}
                      aria-pressed={active}
                    >
                      {active && <motion.span layoutId="ide-active" className="ide-file-active-bg" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                      <FileJson size={14} color={active ? '#4D94FF' : '#ECC48D'} />
                      <span className="ide-file-name">{fileName(cat)}</span>
                      <span className="ide-count">{countOf(cat)}</span>
                    </button>
                  )
                })}
              </div>
            </nav>

            <div className="ide-editor">
              <div className="ide-tabs">
                <span className="ide-tab">
                  <FileJson size={14} color="#4D94FF" />
                  {fileName(activeCategory)}
                  <span className="ide-tab-close">×</span>
                </span>
              </div>

              <div className="ide-content">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeCategory}
                    className="cert-grid"
                    variants={gridVariants}
                    initial="hidden"
                    animate="visible"
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                  >
                    {filtered.map((cert, index) => (
                      <CertCard key={cert.id} cert={cert} index={index} />
                    ))}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Barra de status */}
          <div className="ide-status">
            <span><GitBranch size={12} /> main</span>
            <span className="hide-sm">UTF-8</span>
            <span className="hide-sm">JSON</span>
            <span className="push">{filtered.length} {filtered.length === 1 ? 'certificado' : 'certificados'}</span>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

export default CertificationsSection
