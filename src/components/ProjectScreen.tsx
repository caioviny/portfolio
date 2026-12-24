import { useState } from 'react'
import { AnimatePresence, motion, useTransform, type MotionValue } from 'framer-motion'
import type { Project } from '../data/projects'

/** Imagens que passam no carrossel. Nos apps de celular a primeira é uma foto de mockup, trocada pelos celulares em 3D. */
export function slidesOf(project: Project) {
  return project.isMobile && project.images.length > 1 ? project.images.slice(1) : project.images
}

/** Quantas "folhas" formam a espessura da tela. */
const SLAB = [1, 2, 3, 4, 5]

/** Foto da tela. Se a proporção fugir de 16:9, aparece inteira sobre uma cópia desfocada, sem cortar nada. */
function Shot({ src, alt }: { src: string; alt: string }) {
  const [odd, setOdd] = useState(false)
  return (
    <>
      {odd && <img src={src} alt="" className="p3-shot-back" />}
      <img
        src={src}
        alt={alt}
        className={odd ? 'is-whole' : undefined}
        onLoad={e => {
          const { naturalWidth: w, naturalHeight: h } = e.currentTarget
          setOdd(h > 0 && Math.abs(w / h / (16 / 9) - 1) > 0.12)
        }}
      />
    </>
  )
}

interface Props {
  project: Project
  index: number
  /** Posição do carrossel: 2 = terceiro projeto de frente, 2.5 = no meio do caminho para o quarto */
  position: MotionValue<number>
  /** 0 = minimizado, 1 = maximizado */
  open: MotionValue<number>
  radius: number
  /** No celular o texto fica embaixo da tela, então a próxima só aparece quando está chegando */
  hideNext: boolean
  slide: number
  isFront: boolean
  isOpen: boolean
  loadImages: boolean
  onClick: () => void
}

/** Uma tela do cilindro 3D. Sistemas aparecem como monitor; apps, como três celulares. */
export default function ProjectScreen({ project, index, position, open, radius, hideNext, slide, isFront, isOpen, loadImages, onClick }: Props) {
  const slides = slidesOf(project)
  const showVideo = isOpen && !!project.video && slide === slides.length

  const transform = useTransform([position, open], ([p, o]: number[]) => {
    const angle = (index - p) * (42 + o * 34)
    return `rotateX(${-angle}deg) translateZ(${radius}px)`
  })
  const opacity = useTransform([position, open], ([p, o]: number[]) => {
    const distance = Math.abs(index - p)
    const resting = distance <= 1.05 ? 1 : Math.max(0, 1 - (distance - 1.05) * 2.2)
    if (hideNext && index > p) return Math.max(0, 1 - distance * 1.5)
    return resting * (1 - o * Math.min(1, distance))
  })
  // Névoa na cor do ambiente: quanto mais longe da frente, mais apagada a tela.
  const fog = useTransform(position, p => Math.min(0.62, Math.abs(index - p) * 0.55))
  const visibility = useTransform(opacity, v => (v < 0.01 ? 'hidden' : 'visible'))

  return (
    <motion.div
      className={`p3-screen${project.isMobile ? ' is-phones' : ''}`}
      style={{ transform, visibility }}
      onClick={onClick}
    >
      {project.isMobile ? (
        [-1, 0, 1].map(side => {
          const src = slides[(slide + side + slides.length) % slides.length]
          return (
            <motion.div key={side} className="p3-phone" data-side={side} style={{ opacity }}>
              {loadImages && (
                <AnimatePresence initial={false}>
                  <motion.img
                    key={src}
                    src={src}
                    alt={side === 0 && isFront ? `Tela ${slide + 1} do ${project.name}` : ''}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.5 }}
                  />
                </AnimatePresence>
              )}
              <motion.div className="p3-fog" style={{ opacity: fog }} />
            </motion.div>
          )
        })
      ) : (
        <>
          {SLAB.map(n => (
            <motion.div key={n} className="p3-slab" style={{ opacity, transform: `translateZ(${-n * 3}px)` }} />
          ))}
          <motion.div className="p3-face" style={{ opacity }}>
            {loadImages && (showVideo ? (
              <video src={project.video} controls autoPlay playsInline onClick={e => e.stopPropagation()} />
            ) : (
              <AnimatePresence initial={false}>
                <motion.div
                  key={slide}
                  className="p3-shot"
                  initial={{ opacity: 0, scale: 1.04 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6 }}
                >
                  <Shot
                    src={slides[Math.min(slide, slides.length - 1)]}
                    alt={isFront ? project.captions?.[slide] ?? `Tela ${slide + 1} do ${project.name}` : ''}
                  />
                </motion.div>
              </AnimatePresence>
            ))}
            <motion.div className="p3-fog" style={{ opacity: fog }} />
          </motion.div>
        </>
      )}
    </motion.div>
  )
}
