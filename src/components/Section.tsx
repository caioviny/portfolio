import { motion } from 'framer-motion'

function Section({ children, className = '', id = '', style }: { children: React.ReactNode; className?: string; id?: string; style?: React.CSSProperties }) {
  return (
    <motion.section
      id={id}
      className={`py-20 ${className}`}
      initial={{ opacity: 0, y: 50, scale: 0.95 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: false, margin: "0px 0px -100px 0px" }}
      transition={{ duration: 0.7, type: 'spring', bounce: 0.3 }}
      style={style}
    >
      {children}
    </motion.section>
  )
}

export default Section

