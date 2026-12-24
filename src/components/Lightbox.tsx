import { useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'

interface LightboxProps {
  images: string[]
  currentIndex: number
  isOpen: boolean
  onClose: () => void
  onPrev: () => void
  onNext: () => void
  onGoTo: (index: number) => void
  title?: string
  isMobile?: boolean
}

export default function Lightbox({ images, currentIndex, isOpen, onClose, onPrev, onNext, onGoTo, title, isMobile }: LightboxProps) {

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!isOpen) return
    if (e.key === 'Escape') onClose()
    if (e.key === 'ArrowLeft') onPrev()
    if (e.key === 'ArrowRight') onNext()
  }, [isOpen, onClose, onPrev, onNext])

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  // Lock body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [isOpen])

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0, 0, 0, 0.92)',
            backdropFilter: 'blur(16px)',
          }}
          onClick={onClose}
        >
          {/* Top bar: title + close */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '1rem 1.5rem',
              zIndex: 10,
            }}
            onClick={e => e.stopPropagation()}
          >
            <span style={{
              fontFamily: 'Poppins, sans-serif',
              fontWeight: 600,
              fontSize: '1rem',
              color: 'rgba(255,255,255,0.8)',
            }}>
              {title && `${title} — `}{currentIndex + 1} / {images.length}
            </span>
            <button
              onClick={onClose}
              style={{
                background: 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: 12,
                width: 44,
                height: 44,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: 'white',
                transition: 'background 0.2s',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.2)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.1)')}
              aria-label="Fechar"
            >
              <X size={22} />
            </button>
          </div>

          {/* Main image */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '4.5rem 4rem 5rem',
            }}
            onClick={e => e.stopPropagation()}
          >
            <AnimatePresence mode="wait">
              <motion.img
                key={currentIndex}
                src={images[currentIndex]}
                alt={`${title || 'Imagem'} ${currentIndex + 1}`}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.25 }}
                style={{
                  maxWidth: '100%',
                  maxHeight: '100%',
                  objectFit: 'contain',
                  borderRadius: isMobile ? 20 : 12,
                  boxShadow: '0 16px 64px rgba(0,0,0,0.5)',
                  userSelect: 'none',
                }}
                draggable={false}
              />
            </AnimatePresence>
          </div>

          {/* Left arrow */}
          {images.length > 1 && (
            <>
              <button
                onClick={e => { e.stopPropagation(); onPrev() }}
                style={{
                  position: 'absolute',
                  left: 16,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'rgba(255,255,255,0.1)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: 14,
                  width: 48,
                  height: 48,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: 'white',
                  transition: 'all 0.2s',
                  zIndex: 10,
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = 'rgba(0,102,255,0.7)'
                  e.currentTarget.style.borderColor = 'rgba(0,102,255,0.9)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.1)'
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.2)'
                }}
                aria-label="Imagem anterior"
              >
                <ChevronLeft size={26} />
              </button>

              {/* Right arrow */}
              <button
                onClick={e => { e.stopPropagation(); onNext() }}
                style={{
                  position: 'absolute',
                  right: 16,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'rgba(255,255,255,0.1)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: 14,
                  width: 48,
                  height: 48,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: 'white',
                  transition: 'all 0.2s',
                  zIndex: 10,
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = 'rgba(0,102,255,0.7)'
                  e.currentTarget.style.borderColor = 'rgba(0,102,255,0.9)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.1)'
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.2)'
                }}
                aria-label="Próxima imagem"
              >
                <ChevronRight size={26} />
              </button>
            </>
          )}

          {/* Dot indicators */}
          {images.length > 1 && (
            <div
              style={{
                position: 'absolute',
                bottom: 20,
                left: '50%',
                transform: 'translateX(-50%)',
                display: 'flex',
                gap: 8,
                padding: '0.6rem 1rem',
                background: 'rgba(0,0,0,0.5)',
                borderRadius: 50,
                backdropFilter: 'blur(8px)',
                zIndex: 10,
              }}
              onClick={e => e.stopPropagation()}
            >
              {images.map((_, i) => (
                <button
                  key={i}
                  onClick={() => onGoTo(i)}
                  style={{
                    width: i === currentIndex ? 24 : 10,
                    height: 10,
                    borderRadius: 5,
                    background: i === currentIndex ? '#0066FF' : 'rgba(255,255,255,0.35)',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease',
                    padding: 0,
                  }}
                  aria-label={`Imagem ${i + 1}`}
                />
              ))}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
