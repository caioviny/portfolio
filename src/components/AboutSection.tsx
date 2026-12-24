import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { CheckCircle, Briefcase, Database, Cpu, Map } from 'lucide-react'
import useMouseOrbs from '../hooks/useMouseOrbs'
import CodeEyebrow from './CodeEyebrow'
import CompetencyCard3D from './CompetencyCard3D'

const competencies = [
  { icon: <Cpu size={24} />, title: 'Full Stack', items: ['Python', 'PHP', 'Java', 'TypeScript'], color: '#60A5FA' },
  { icon: <Database size={24} />, title: 'Banco de Dados', items: ['MySQL', 'SQL Server', 'PostgreSQL', 'PostGIS'], color: '#A855F7' },
  { icon: <Briefcase size={24} />, title: 'Automação', items: ['Power Apps', 'Power Automate', 'Fluxos de Processo'], color: '#00D084' },
  { icon: <Map size={24} />, title: 'Geoprocessamento', items: ['QGIS', 'Lizmap', 'QFieldCloud'], color: '#F59E0B' },
]

// Framer Motion Variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.12, delayChildren: 0.1 }
  }
}

const textVariants = {
  hidden: { opacity: 0, x: -30, filter: 'blur(4px)' },
  visible: { 
    opacity: 1, 
    x: 0, 
    filter: 'blur(0px)',
    transition: { type: 'spring', bounce: 0.2, duration: 0.8 } 
  }
}

const listContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.3 }
  }
}

const listItemVariants = {
  hidden: { opacity: 0, x: -15, filter: 'blur(4px)' },
  visible: { 
    opacity: 1, 
    x: 0, 
    filter: 'blur(0px)',
    transition: { type: 'spring', bounce: 0.3 } 
  }
}

const gridVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.12, delayChildren: 0.2 }
  }
}

const cardVariants = {
  hidden: { opacity: 0, y: 40, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring' as const, bounce: 0.4, duration: 0.8 }
  }
}

function AboutSection() {
  const containerRef = useRef<HTMLElement | null>(null)
  const mouse = useMouseOrbs(containerRef)
  
  // NOVO: Estado para gerenciar qual parágrafo está focado pelo mouse
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  // Configuração da transição fluida para o efeito de foco óptico nos parágrafos
  const textTransition = {
    type: 'spring',
    stiffness: 140,
    damping: 22
  }

  const paragraphTexts = [
    <>Atualmente, atuo como Desenvolvedor de Sistemas na <strong style={{ color: '#00D084', fontWeight: 600 }}>EMBASA</strong>, desenvolvendo aplicações internas, automações de processos e soluções voltadas para geoprocessamento.</>,
    <>Tenho experiência com desenvolvimento Full Stack, Power Platform e bancos de dados SQL, integrando tecnologia e dados geográficos para simplificar processos e atender a necessidades reais das equipes.</>,
    <>Gosto de transformar problemas em soluções práticas, desenvolvendo aplicações funcionais e intuitivas que tornam as rotinas de trabalho mais eficientes.</>
  ]

  return (
    <section
      id="sobre"
      ref={containerRef as React.RefObject<HTMLElement>}
      style={{
        background: 'linear-gradient(135deg, #0A0F1C 0%, #1E1B4B 100%)',
        padding: '6rem 0',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* INJEÇÃO DE CSS PARA ANIMAÇÃO DE FUNDO E EFEITOS TECH */}
      <style>{`
        .about-tech-grid {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          z-index: 0;
          pointer-events: none;
          opacity: 0.12;
          background-image: 
            linear-gradient(to right, rgba(96, 165, 250, 0.15) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(96, 165, 250, 0.15) 1px, transparent 1px);
          background-size: 55px 55px;
          animation: aboutGridScroll 35s linear infinite;
        }

        @keyframes aboutGridScroll {
          from { background-position: 0 0; }
          to { background-position: 55px 55px; }
        }

        .about-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
          gap: 4rem;
          align-items: start;
        }

        /* Cards sempre em 2x2; em telas bem estreitas, um por linha */
        .competency-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 1.25rem;
        }

        .competency-chip {
          font-family: Inter, sans-serif;
          font-size: 0.75rem;
          line-height: 1;
          color: rgba(255, 255, 255, 0.72);
          padding: 0.35rem 0.6rem;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.08);
          white-space: nowrap;
          transition: color 0.2s, border-color 0.2s, background 0.2s;
        }
        .competency-chip:hover {
          color: #fff;
          border-color: var(--chip-color);
          background: rgba(255, 255, 255, 0.08);
        }

        @media (max-width: 1100px) {
          .about-grid { grid-template-columns: 1fr; gap: 3rem; }
        }
        @media (max-width: 440px) {
          .competency-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      {/* GRADE EM MOVIMENTO */}
      <div className="about-tech-grid" />

      {/* Orbs interativas */}
      <div className="orb orb-blue" style={{ opacity: 0.18, left: mouse.x * 0.05 - 60, top: mouse.y * 0.04 + 40, width: '400px', height: '400px', filter: 'blur(80px)', transition: 'left 0.2s ease, top 0.2s ease' }} />
      <div className="orb orb-green" style={{ opacity: 0.12, right: -mouse.x * 0.03 + 80, bottom: mouse.y * 0.04, width: '350px', height: '350px', filter: 'blur(90px)', transition: 'right 0.25s ease, bottom 0.25s ease' }} />
      <div className="orb orb-purple" style={{ opacity: 0.2, left: mouse.x * 0.06 + 400, top: -mouse.y * 0.03 + 200, width: '450px', height: '450px', filter: 'blur(100px)', transition: 'left 0.3s ease, top 0.3s ease' }} />

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 1.5rem', position: 'relative', zIndex: 1 }}>
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.15 }}
          transition={{ duration: 0.6 }}
        >
          <CodeEyebrow command="whoami" dark align="left" />
          <h2 style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 800, fontSize: 'clamp(1.75rem, 4vw, 2.5rem)', color: 'white', marginBottom: '0.5rem' }}>
            Sobre Mim
          </h2>
          <div style={{ width: 60, height: 4, background: 'linear-gradient(90deg, #0066FF, #00D084)', borderRadius: 2, marginBottom: '2rem' }} />
        </motion.div>

        <div className="about-grid">
          
          {/* Left: Description */}
          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: false, amount: 0.2 }}
          >
            {/* RENDERIZAÇÃO MAPEADA PARA PERMITIR FOCO INTERATIVO DE BLUR */}
            {paragraphTexts.map((text, index) => {
              const isAnyHovered = hoveredIndex !== null
              const isCurrentHovered = hoveredIndex === index

              return (
                <motion.p
                  key={index}
                  variants={textVariants}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  animate={{
                    // Se o mouse estiver sobre este: brilha branco puro. Se estiver em outro: fica fosco e com leve desfoque.
                    color: isCurrentHovered ? 'rgba(255, 255, 255, 1)' : 'rgba(255, 255, 255, 0.7)',
                    filter: !isCurrentHovered && isAnyHovered ? 'blur(1.5px)' : 'blur(0px)',
                    opacity: !isCurrentHovered && isAnyHovered ? 0.35 : 1,
                    textShadow: isCurrentHovered ? '0px 0px 12px rgba(255, 255, 255, 0.2)' : 'none'
                  }}
                  transition={textTransition}
                  style={{
                    fontFamily: 'Inter, sans-serif',
                    fontSize: '1.05rem',
                    lineHeight: 1.85,
                    marginBottom: '1.5rem',
                    cursor: 'default',
                  }}
                >
                  {text}
                </motion.p>
              )
            })}

            {/* Sidebar info com Glassmorphism */}
            <motion.div 
              variants={textVariants}
              style={{ 
                marginTop: '2.5rem', 
                padding: '1.5rem', 
                background: 'rgba(255,255,255,0.02)', 
                borderRadius: 20, 
                border: '1px solid rgba(255,255,255,0.06)', 
                backdropFilter: 'blur(12px)',
                boxShadow: '0 10px 30px rgba(0,0,0,0.15)'
              }}
            >
              <h3 style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 600, fontSize: '1rem', color: 'white', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                Principais Competências
              </h3>
              
              <motion.div variants={listContainerVariants} initial="hidden" whileInView="visible" viewport={{ once: false }}>
                {[
                  'Desenvolvimento Full Stack (JavaScript, Python, PHP, Java)',
                  'Banco de Dados (MySQL, SQL Server, PostgreSQL)',
                  'Geoprocessamento com QGIS e Python',
                  'Power Apps e Power Automate',
                  'Prototipação com Figma',
                ].map((item, i) => (
                  <motion.div 
                    key={i} 
                    variants={listItemVariants}
                    whileHover={{ scale: 1.02, color: '#FFFFFF', x: 4 }}
                    transition={{ type: 'spring', stiffness: 200, damping: 18 }}
                    style={{ display: 'flex', gap: 12, marginBottom: '0.75rem', alignItems: 'center', cursor: 'default' }}
                  >
                    <CheckCircle size={16} style={{ color: '#00D084', flexShrink: 0 }} />
                    <span style={{ fontFamily: 'Inter, sans-serif', fontSize: '0.92rem', color: 'rgba(255,255,255,0.7)', transition: 'color 0.2s' }}>{item}</span>
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>
          </motion.div>

          {/* Right: Competency Cards */}
          <motion.div
            variants={gridVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: false, amount: 0.15 }}
            className="competency-grid"
          >
            {competencies.map((comp, i) => (
              <CompetencyCard3D
                key={comp.title}
                index={i}
                icon={comp.icon}
                title={comp.title}
                items={comp.items}
                color={comp.color}
                variants={cardVariants}
              />
            ))}
          </motion.div>

        </div>
      </div>
    </section>
  )
}

export default AboutSection
