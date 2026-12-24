import { motion } from 'framer-motion'
import { Mail, Linkedin, Github, ArrowRight, MessageSquare } from 'lucide-react'
import Section from './Section'
import EditorBar from './EditorBar'

function ContactSection() {
  const contactLinks = [
    { 
      icon: <Mail size={22} />, 
      label: 'Email', 
      desc: 'caiotdev@gmail.com',
      href: 'mailto:caiotdev@gmail.com',
      color: '#0066FF' // Blue
    },
    { 
      icon: <Linkedin size={22} />, 
      label: 'LinkedIn', 
      desc: 'in/caio-t-665bb9288',
      href: 'https://www.linkedin.com/in/caio-t-665bb9288/',
      color: '#0077B5' 
    },
    { 
      icon: <Github size={22} />, 
      label: 'GitHub', 
      desc: '@caioviny',
      href: 'https://github.com/caioviny',
      color: '#7C3AED' // Purple
    },
  ]

  const getRgbColor = (hex: string) => {
    if (hex === '#0066FF') return '0,102,255'
    if (hex === '#25D366') return '37,211,102'
    if (hex === '#0077B5') return '0,119,181'
    return '124,58,237'
  }

  return (
    <Section id="contato" style={{ 
      background: '#0A0F1C', 
      padding: '6rem 0 4rem',
      // junto com o rodapé, ocupa a tela inteira
      minHeight: 'calc(100svh - 77px)',
      display: 'grid',
      alignItems: 'center',
      position: 'relative',
      overflow: 'hidden'
    }}>
      
      {/* INJEÇÃO DE CSS DE ALTA PERFORMANCE PARA O BACKGROUND TECH */}
      <style>{`
        /* GRADE DIGITAL ESCURA */
        .tech-grid-bg {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          z-index: 0;
          pointer-events: none;
          opacity: 0.25;
          background-image: 
            linear-gradient(to right, rgba(0, 102, 255, 0.1) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(0, 102, 255, 0.1) 1px, transparent 1px);
          background-size: 60px 60px;
          animation: gridScrollDynamic 25s linear infinite;
        }

        @keyframes gridScrollDynamic {
          from { background-position: 0 0; }
          to { background-position: 60px 60px; }
        }

        /* PARTÍCULAS DE LUZ FLUTUANTES (GLOWING ORBS) */
        .particle-orb {
          position: absolute;
          border-radius: 50%;
          mix-blend-mode: screen;
          pointer-events: none;
          z-index: 0;
          filter: blur(40px);
        }

        .orb-1 {
          width: 6px;
          height: 6px;
          background: #0066FF;
          box-shadow: 0 0 20px #0066FF, 0 0 40px #0066FF;
          animation: floatParticle1 12s ease-in-out infinite alternate;
        }

        .orb-2 {
          width: 8px;
          height: 8px;
          background: #7C3AED;
          box-shadow: 0 0 20px #7C3AED, 0 0 40px #7C3AED;
          animation: floatParticle2 16s ease-in-out infinite alternate;
        }

        .orb-3 {
          width: 5px;
          height: 5px;
          background: #25D366;
          box-shadow: 0 0 15px #25D366;
          animation: floatParticle3 10s ease-in-out infinite alternate;
        }

        @keyframes floatParticle1 {
          0% { top: 20%; left: 15%; transform: scale(1) translate(0, 0); opacity: 0.3; }
          50% { opacity: 0.8; }
          100% { top: 45%; left: 35%; transform: scale(1.5) translate(40px, -30px); opacity: 0.4; }
        }

        @keyframes floatParticle2 {
          0% { bottom: 15%; right: 20%; transform: scale(1.2) translate(0, 0); opacity: 0.5; }
          50% { opacity: 0.2; }
          100% { bottom: 50%; right: 40%; transform: scale(0.8) translate(-60px, 40px); opacity: 0.7; }
        }

        @keyframes floatParticle3 {
          0% { top: 70%; left: 10%; transform: translate(0, 0); opacity: 0.6; }
          100% { top: 25%; left: 25%; transform: translate(30px, 50px); opacity: 0.2; }
        }
      `}</style>

      {/* 1. SUAS ORBS DE GRADIENTE ORIGINAIS (MANTIDAS) */}
      <div style={{
        position: 'absolute', top: '-10%', left: '-10%', width: '50%', height: '50%',
        background: 'radial-gradient(circle, rgba(0, 102, 255, 0.15) 0%, transparent 70%)',
        filter: 'blur(60px)', pointerEvents: 'none', zIndex: 0
      }} />
      <div style={{
        position: 'absolute', bottom: '-10%', right: '-10%', width: '50%', height: '50%',
        background: 'radial-gradient(circle, rgba(124, 58, 237, 0.15) 0%, transparent 70%)',
        filter: 'blur(60px)', pointerEvents: 'none', zIndex: 0
      }} />

      {/* 2. NOVA GRADE CIBERNÉTICA EM MOVIMENTO */}
      <div className="tech-grid-bg" />

      {/* 3. NOVAS PARTÍCULAS DE NEON QUE GANHAM VIDA NA TELA */}
      <div className="particle-orb orb-1" />
      <div className="particle-orb orb-2" />
      <div className="particle-orb orb-3" />

      {/* CONTEÚDO PRINCIPAL */}
      <div style={{ width: '100%', maxWidth: 1100, margin: '0 auto', padding: '0 1.5rem', position: 'relative', zIndex: 1 }}>
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false }}
          transition={{ duration: 0.7 }}
          style={{
            background: 'rgba(255, 255, 255, 0.02)',
            border: '1px solid rgba(255, 255, 255, 0.05)',
            backdropFilter: 'blur(20px)',
            borderRadius: 24,
            padding: 0,
            overflow: 'hidden',
            textAlign: 'center',
            boxShadow: '0 20px 40px rgba(0,0,0,0.3)'
          }}
        >
          <EditorBar dark file="bash — ~/contato.sh" right={<span style={{ color: '#34D399' }}>● online</span>} />
          <div style={{ padding: '2.5rem 2rem 2rem' }}>
          <p className="term-line"><span className="term-prompt">~$</span> echo "$MENSAGEM"</p>
          <h2 style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 800, fontSize: 'clamp(1.75rem, 4vw, 2.5rem)', color: 'white', marginBottom: '1rem' }}>
            Vamos <span style={{ color: '#0066FF' }}>Colaborar?</span>
          </h2>
          <p style={{ fontFamily: 'Inter, sans-serif', fontSize: '1rem', color: 'rgba(255,255,255,0.6)', maxWidth: 600, margin: '0 auto 2.5rem', lineHeight: 1.6 }}>
            Estou sempre aberto a novas oportunidades e parcerias incríveis. Sinta-se à vontade para me mandar uma mensagem!
          </p>

          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', 
            gap: '1rem',
            textAlign: 'left'
          }}>
            {contactLinks.map((link, i) => (
              <motion.a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false }}
                transition={{ duration: 0.5, delay: 0.1 + i * 0.1 }}
                whileHover={{ y: -4, scale: 1.02 }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  borderRadius: 16,
                  padding: '1.5rem',
                  textDecoration: 'none',
                  position: 'relative',
                  overflow: 'hidden',
                  transition: 'background 0.3s, border-color 0.3s, box-shadow 0.3s'
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)'
                  e.currentTarget.style.borderColor = link.color
                  e.currentTarget.style.boxShadow = `0 8px 24px ${link.color}20`
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)'
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.06)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              >
                <div style={{ 
                  display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1rem'
                }}>
                  <div style={{ 
                    width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                    background: `rgba(${getRgbColor(link.color)}, 0.15)`,
                    color: link.color,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    {link.icon}
                  </div>
                  <div>
                    <h3 style={{ fontFamily: 'var(--mono)', fontWeight: 600, fontSize: '1rem', color: 'white', marginBottom: '0.1rem' }}>
                      {link.label.toLowerCase()}
                    </h3>
                    <p style={{ fontFamily: 'Inter, sans-serif', fontSize: '0.85rem', color: 'rgba(255,255,255,0.5)' }}>
                      {link.desc}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: link.color, fontWeight: 600, fontSize: '0.8rem', marginTop: 'auto', fontFamily: 'var(--mono)' }}>
                  ./conectar <ArrowRight size={14} />
                </div>
              </motion.a>
            ))}
          </div>
          <p className="term-line" style={{ marginTop: '2rem', marginBottom: 0 }}>
            <span className="term-prompt">~$</span> <span className="term-caret" />
          </p>
          </div>
        </motion.div>
      </div>
    </Section>
  )
}

export default ContactSection
