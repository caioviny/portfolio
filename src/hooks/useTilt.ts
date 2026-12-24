import { useMotionValue, useSpring, useTransform, useReducedMotion } from 'framer-motion'

/**
 * Inclinação 3D que segue o mouse. Devolve os valores animados (rotação, elevação, posição do cursor
 * em % e intensidade do hover de 0 a 1) e os handlers para ligar no elemento.
 */
export default function useTilt({ maxX = 8, maxY = 10, liftPx = 6 } = {}) {
  const reduceMotion = useReducedMotion()
  const pointerX = useMotionValue(0.5)
  const pointerY = useMotionValue(0.5)
  const hover = useMotionValue(0)
  const x = useSpring(pointerX, { stiffness: 220, damping: 22, mass: 0.6 })
  const y = useSpring(pointerY, { stiffness: 220, damping: 22, mass: 0.6 })
  const h = useSpring(hover, { stiffness: 200, damping: 24 })

  const rotateX = useTransform(y, [0, 1], [maxX, -maxX])
  const rotateY = useTransform(x, [0, 1], [-maxY, maxY])
  const lift = useTransform(h, [0, 1], [0, -liftPx])
  const posX = useTransform(x, v => `${v * 100}%`)
  const posY = useTransform(y, v => `${v * 100}%`)

  const handlers = {
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType !== 'mouse' || reduceMotion) return
      const rect = e.currentTarget.getBoundingClientRect()
      pointerX.set((e.clientX - rect.left) / rect.width)
      pointerY.set((e.clientY - rect.top) / rect.height)
    },
    onPointerEnter: () => hover.set(1),
    onPointerLeave: () => {
      pointerX.set(0.5)
      pointerY.set(0.5)
      hover.set(0)
    },
  }

  return {
    rotateX: reduceMotion ? 0 : rotateX,
    rotateY: reduceMotion ? 0 : rotateY,
    lift,
    posX,
    posY,
    hover: h,
    handlers,
  }
}
