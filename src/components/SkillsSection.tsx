import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import { skillGroups } from '../data/skills'
import { createBlocks, type Blocks } from '../lib/blocks'
import { quiet } from '../lib/gpu'
import './skills.css'

/** Habilidades: cartões 3D por área, sobre um relevo de blocos que ondula e anda com a rolagem. */
export default function SkillsSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const calm = useReducedMotion()

  useEffect(() => {
    const section = sectionRef.current!, canvas = canvasRef.current!, grid = gridRef.current!
    const cards = [...grid.children] as HTMLElement[]
    let blocks: Blocks | null = null, made = false, gone = false
    const make = () => { if (!made && !gone) { made = true; blocks = createBlocks(canvas, { low: [0.03, 0.2, 0.62], high: [0.36, 0.64, 1], sky: [0.05, 0.13, 0.36] }) } }
    quiet().then(make)
    let columns = 1, boxes: { top: number; h: number }[] = []
    let frame = 0, aimX = 0, aimY = 0, x = 0, y = 0
    /** Cartão com o cursor em cima, e quanto cada um já veio para a frente (0 a 1) e se inclinou para o cursor. */
    let over = -1
    const lifts = cards.map(() => ({ up: 0, v: 0, x: 0, y: 0, aimX: 0, aimY: 0 }))

    const resize = new ResizeObserver(() => {
      columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length
      boxes = cards.map(card => ({ top: card.offsetTop, h: card.offsetHeight }))
      if (calm) requestAnimationFrame(draw)
    })
    const pose = (t: number) => {
      const vh = window.innerHeight, top = grid.getBoundingClientRect().top
      x += (aimX - x) * 0.07
      y += (aimY - y) * 0.07
      if (boxes.length) cards.forEach((card, i) => {
        const float = calm ? 0 : Math.sin(t * 1.1 + i * 1.3)
        // De -1 (saindo por cima) a 1 (entrando por baixo): numa coluna só, o cartão deita e levanta conforme a rolagem.
        const where = Math.max(-1, Math.min(1, (top + boxes[i].top + boxes[i].h / 2 - vh / 2) / (vh / 2)))
        const lean = columns === 1 ? Math.sign(where) * Math.max(0, Math.abs(where) - 0.35) * -34 : 0
        const side = columns === 1 ? 0 : ((i % columns) - (columns - 1) / 2) * -5
        const lift = lifts[i]
        // vem para a frente como uma mola; os vizinhos recuam um pouco
        lift.v += (((over === i ? 1 : over < 0 ? 0 : -0.22) - lift.up) * 0.09 - lift.v * 0.26)
        lift.up += lift.v
        lift.x += ((over === i ? lift.aimX : 0) - lift.x) * 0.16
        lift.y += ((over === i ? lift.aimY : 0) - lift.y) * 0.16
        const held = Math.max(0, Math.min(1, lift.up)), rest = 1 - held
        card.style.setProperty('--up', held.toFixed(3))
        card.style.transform = calm ? 'none'
          : `translate3d(0, ${float * 4 * rest - lift.up * 8}px, ${float * 8 * rest + lift.up * 74}px) rotateX(${(lean - y * 9 + float) * rest - lift.y * 17}deg) rotateY(${(side + x * 11 + Math.cos(t * 0.8 + i) * 1.6) * rest + lift.x * 19}deg)`
      })
    }
    const draw = (ms: number) => {
      const t = ms / 1000
      const drawn = blocks?.draw(calm ? 4 : t, calm ? 0 : section.getBoundingClientRect().top * 0.008, x)
      pose(t)
      if (!calm || drawn === false) frame = requestAnimationFrame(draw)
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      aimX = e.clientX / window.innerWidth - 0.5
      aimY = e.clientY / window.innerHeight - 0.5
      const card = (e.target as Element).closest<HTMLElement>('.sk-card')
      over = card ? cards.indexOf(card) : -1
      cards.forEach((c, i) => c.classList.toggle('is-over', i === over))
      if (!card) return
      const box = card.getBoundingClientRect(), px = (e.clientX - box.left) / box.width, py = (e.clientY - box.top) / box.height
      Object.assign(lifts[over], { aimX: px - 0.5, aimY: py - 0.5 })
      card.style.setProperty('--px', `${px - 0.5}`)
      card.style.setProperty('--py', `${py - 0.5}`)
      card.style.setProperty('--mx', `${px * 100}%`)
      card.style.setProperty('--my', `${py * 100}%`)
    }
    const onLeave = () => { over = -1; cards.forEach(c => c.classList.remove('is-over')) }
    // Só anima com a seção na tela.
    const visible = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      if (entry.isIntersecting) { make(); frame = requestAnimationFrame(draw) }
    })
    visible.observe(section)
    resize.observe(grid)
    section.addEventListener('pointermove', onMove)
    section.addEventListener('pointerleave', onLeave)
    return () => {
      gone = true
      cancelAnimationFrame(frame)
      visible.disconnect()
      resize.disconnect()
      section.removeEventListener('pointermove', onMove)
      section.removeEventListener('pointerleave', onLeave)
      blocks?.dispose()
    }
  }, [calm])

  return (
    <section id="habilidades" ref={sectionRef} className="sk" aria-labelledby="sk-title">
      <div className="sk-back" aria-hidden="true"><canvas ref={canvasRef} /></div>
      <div className="sk-inner">
        <h2 id="sk-title">Habilidades</h2>
        <div className="sk-grid" ref={gridRef}>
          {skillGroups.map(({ title, what, skills }) => (
            <article className="sk-card" key={title}>
              <span className="sk-edge" aria-hidden="true" />
              <div className="sk-face">
                <h3>{title}</h3>
                <p>{what}</p>
                <ul>{skills.map((name, i) => <li key={name} style={{ '--i': i } as React.CSSProperties}>{name}</li>)}</ul>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
