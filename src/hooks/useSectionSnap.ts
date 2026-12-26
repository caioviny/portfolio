import { useEffect } from 'react'
import { documentTop, followPage, returnTo } from '../lib/leap'

const DURATION_MIN = 550
const DURATION_MAX = 900
// Depois de uma transição, ignora a inércia do trackpad para não pular duas seções de uma vez.
const COOLDOWN = 450
// Entre etapas o ritmo é de quem gira a roda: no máximo uma etapa a cada tanto.
const STAGE_MAX = 620
const STAGE_EVERY = 230

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

// Para a caminhada da Experiência: acelera, mantém o ritmo e freia.
const steadyPace = (t: number, ramp = 0.23) => {
  const v = 1 / (1 - ramp)
  if (t < ramp) return (v * t * t) / (2 * ramp)
  if (t > 1 - ramp) return 1 - (v * (1 - t) ** 2) / (2 * ramp)
  return v * (t - ramp / 2)
}

/**
 * Rolagem por seção com a roda do mouse: ao sair de uma seção, desliza até o início da próxima
 * (ou até o fim da anterior, subindo). Dentro de seções mais altas que a tela a rolagem continua livre.
 * Seção com `data-snap-page` (Projetos): nesse lado da tela a roda segue a página, sem passar por todas as etapas.
 * Só no desktop (mouse); no celular e com "reduzir movimento" a rolagem fica nativa.
 */
function useSectionSnap() {
  useEffect(() => {
    const enabled = window.matchMedia('(pointer: fine)').matches
      && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!enabled) return

    let animating = false
    // Andando entre etapas da mesma seção: outra girada da roda já muda o destino, sem esperar chegar.
    let ride: { el: HTMLElement; start: number } | null = null
    let stepped = 0
    let lastWheel = 0
    let lastSize = 0
    let lockedUntil = 0
    let frame = 0
    let timer = 0
    // Etapa em que a pessoa estava ao seguir a página: se voltar, encontra a mesma.
    let left: { el: HTMLElement; stage: number } | null = null

    const snapPoints = () => {
      const vh = window.innerHeight
      const maxScroll = document.documentElement.scrollHeight - vh
      const clamp = (v: number) => Math.max(0, Math.min(v, maxScroll))
      return [...document.querySelectorAll<HTMLElement>('#root section, #root footer')]
        .flatMap(el => {
          const top = documentTop(el)
          // Seção em etapas (carrossel de projetos): cada etapa é uma parada.
          const steps = Number(el.dataset.snapSteps ?? 0)
          if (steps > 1) {
            const step = (el.offsetHeight - vh) / (steps - 1)
            const travel = Number(el.dataset.snapDuration ?? 0) // tempo entre etapas, quando a seção define um
            return Array.from({ length: steps }, (_, i) => ({ start: clamp(top + step * i), end: clamp(top + step * i), el, travel }))
          }
          const start = clamp(top)
          return [{ start, end: Math.max(start, clamp(top + el.offsetHeight - vh)), el, travel: 0 }]
        })
        .filter((p, i, all) => i === 0 || p.start > all[i - 1].start + 1)
    }

    const animateTo = (target: number, travel = 0, stage: HTMLElement | null = null) => {
      const from = window.scrollY
      const distance = target - from
      if (Math.abs(distance) < 2) return
      const turning = animating && !!ride // já vinha em movimento: só freia, sem parar e arrancar de novo
      cancelAnimationFrame(frame)
      const duration = travel || Math.min(stage ? STAGE_MAX : DURATION_MAX, Math.max(DURATION_MIN, Math.abs(distance) * 0.6))
      const startTime = performance.now()
      animating = true
      ride = stage && { el: stage, start: target }
      stepped = startTime

      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / duration)
        window.scrollTo({ top: from + distance * (turning ? 1 - (1 - t) ** 3 : travel ? steadyPace(t) : easeInOutCubic(t)), behavior: 'instant' })
        if (t < 1) {
          frame = requestAnimationFrame(step)
        } else {
          animating = false
          lockedUntil = ride ? 0 : performance.now() + COOLDOWN
          ride = null
        }
      }
      frame = requestAnimationFrame(step)
    }

    const during = async (move: Promise<void>) => {
      animating = true
      await move
      animating = false
      lockedUntil = performance.now() + COOLDOWN
    }

    const onPageSide = (e: WheelEvent, side?: string) =>
      side === 'left' ? e.clientX < window.innerWidth / 2 : side === 'bottom' && e.clientY > window.innerHeight / 2

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY
      // Empurrão novo, e não a sobra do anterior: depois de uma pausa, mais forte que o último, ou um clique da roda.
      const now = performance.now(), size = Math.abs(delta)
      const pushed = now - lastWheel > 140 || size > lastSize * 1.35 + 2 || (size === lastSize && size >= 50)
      lastWheel = now
      lastSize = size
      if (animating || now < lockedUntil || document.documentElement.dataset.leap) {
        e.preventDefault()
        if (!animating || !ride || !pushed || now - stepped < STAGE_EVERY) return
        const { el, start } = ride, all = snapPoints(), here = all.findIndex(p => p.el === el && Math.abs(p.start - start) < 3)
        const next = all[here + Math.sign(delta)]
        if (here >= 0 && next?.el === el) animateTo(next.start, next.travel, el)
        return
      }
      // sobra do trackpad logo depois de uma etapa: não conta como pedido novo
      if (now - stepped < 900 && !pushed) { e.preventDefault(); return }

      if (document.body.style.overflow === 'hidden') return // imagem ampliada aberta

      // Área com rolagem própria: só troca de seção quando ela chega ao fim.
      const inner = (e.target as HTMLElement).closest<HTMLElement>('[data-scroll-inner]')
      if (inner) {
        const room = inner.scrollHeight - inner.clientHeight
        if (room > 1 && (delta > 0 ? inner.scrollTop < room - 1 : inner.scrollTop > 1)
          && getComputedStyle(inner).overflowY !== 'visible') return
      }

      const y = window.scrollY
      const points = snapPoints()
      let current = 0
      points.forEach((p, i) => { if (p.start <= y + 2) current = i })
      const section = points[current]
      if (!section) return

      const first = points.findIndex(p => p.el === section.el)
      const inStages = y >= points[first].start - 2 && y <= points[first].end + section.el.offsetHeight - window.innerHeight + 2
      if (inStages && onPageSide(e, section.el.dataset.snapPage)) {
        e.preventDefault()
        const stage = current - first
        left = delta > 0 ? { el: section.el, stage } : null
        during(followPage(section.el, delta > 0 ? 1 : -1, stage))
        return
      }

      if (delta > 0) {
        // Ainda há conteúdo desta seção abaixo: rola livre.
        if (y + delta <= section.end) return
        const next = points[current + 1]
        if (!next) return
        e.preventDefault()
        if (next.el === section.el) { animateTo(next.start, next.travel, next.el); return }
        // A seção pode pedir um instante antes de sair (na Experiência, o personagem puxa a tela).
        const leave = new CustomEvent('saindo', { detail: { wait: 0, travel: 0 } })
        section.el.dispatchEvent(leave)
        if (!leave.detail.wait) { animateTo(next.start); return }
        animating = true
        timer = window.setTimeout(() => animateTo(next.start, leave.detail.travel), leave.detail.wait)
      } else {
        if (y + delta >= section.start) return
        e.preventDefault()
        const previous = points[current - 1]
        if (left && previous?.el === left.el && section.el !== left.el) {
          const { el, stage } = left
          left = null
          during(returnTo(el, stage, Number(el.dataset.snapSteps)))
          return
        }
        {
          const same = previous?.el === section.el
          animateTo(previous ? previous.end : 0, same ? previous.travel : 0, same ? previous.el : null)
        }
      }
    }

    // Se o usuário arrastar a barra de rolagem ou usar o teclado, a animação para.
    const cancel = () => {
      if (!animating) return
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      animating = false
      ride = null
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', cancel)
    window.addEventListener('mousedown', cancel)
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', cancel)
      window.removeEventListener('mousedown', cancel)
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [])
}

export default useSectionSnap
