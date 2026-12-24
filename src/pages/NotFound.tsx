import { useLocation } from 'wouter'
import { motion } from 'framer-motion'
import { Home, ArrowLeft } from 'lucide-react'

export default function NotFound() {
  const [, navigate] = useLocation()

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #EEF2FF 0%, #EFF6FF 100%)',
      padding: '2rem',
      textAlign: 'center',
    }}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <div style={{
          fontFamily: 'Poppins, sans-serif',
          fontWeight: 800,
          fontSize: 'clamp(5rem, 20vw, 10rem)',
          background: 'linear-gradient(135deg, #0066FF, #7C3AED)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          lineHeight: 1,
          marginBottom: '1rem',
        }}>
          404
        </div>
        <h1 style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 700, fontSize: '1.75rem', color: '#1A1A1A', marginBottom: '0.75rem' }}>
          Página não encontrada
        </h1>
        <p style={{ fontFamily: 'Inter, sans-serif', color: '#6B7280', fontSize: '1rem', marginBottom: '2rem' }}>
          Parece que você se perdeu. Essa página não existe.
        </p>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button className="btn-primary" onClick={() => navigate('/')}>
            <Home size={18} /> Ir para o início
          </button>
          <button className="btn-outline" onClick={() => history.back()}>
            <ArrowLeft size={18} /> Voltar
          </button>
        </div>
      </motion.div>
    </div>
  )
}
