function Footer() {
  return (
    <footer style={{
      background: '#0F172A',
      padding: '1.75rem 1.5rem',
      textAlign: 'center',
      fontFamily: 'var(--mono)',
      fontSize: '0.82rem',
      color: 'rgba(255,255,255,0.5)',
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'center',
      alignItems: 'center',
      gap: '0.4rem 1rem',
    }}>
      <span>
        <span style={{ color: '#C792EA' }}>&lt;</span>
        <span style={{ color: '#82AAFF' }}>CaioTavares</span>
        <span style={{ color: '#C792EA' }}> /&gt;</span>
      </span>
      <span>© {new Date().getFullYear()} · Todos os direitos reservados</span>
      <span style={{ color: 'rgba(255,255,255,0.35)' }}>// feito com React + TypeScript + Vite</span>
    </footer>
  )
}

export default Footer
