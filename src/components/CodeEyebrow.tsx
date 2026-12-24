import { useEffect, useRef, useState } from 'react'
import { useInView, useReducedMotion } from 'framer-motion'

/**
 * Comando de terminal acima do título da seção, digitado letra a letra quando a seção aparece.
 * Ex.: <CodeEyebrow command="git log --experiencia" />
 */
export default function CodeEyebrow({ command, dark = false, align = 'center' }: {
  command: string
  dark?: boolean
  align?: 'center' | 'left'
}) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })
  const reduceMotion = useReducedMotion()
  const [typed, setTyped] = useState(0)

  useEffect(() => {
    if (!inView || reduceMotion) return
    let i = 0
    const timer = setInterval(() => {
      i++
      setTyped(i)
      if (i >= command.length) clearInterval(timer)
    }, 45)
    return () => clearInterval(timer)
  }, [inView, reduceMotion, command])

  return (
    <div ref={ref} style={{ textAlign: align }}>
      <span className={`code-eyebrow${dark ? ' on-dark' : ''}`} aria-label={`$ ${command}`}>
        <span className="prompt" aria-hidden="true">~$</span>
        <span aria-hidden="true">{reduceMotion ? command : command.slice(0, typed)}</span>
        <span className="caret" aria-hidden="true" />
      </span>
    </div>
  )
}
