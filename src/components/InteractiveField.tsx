import { useEffect, useRef } from 'react'

interface Cell {
  bx: number // posição de repouso
  by: number
  x: number
  y: number
  vx: number
  vy: number
  glow: number // brilho da onda contínua (0 a 1)
  hit: number // energia da onda de clique (0 a 1)
  char: string
}

interface Ripple {
  x: number
  y: number
  start: number
  label: string
}

const BLUE = [0, 102, 255]
const PURPLE = [124, 58, 237]
const GREEN = [0, 168, 107]
const IDLE = [99, 115, 160]

const GLYPHS = '{}[]()<>/\\;:=+-*&|!?#$%01'.split('')
const SNIPPETS = [
  '$ npm run build ✓',
  'git commit -m "feat: ✨"',
  'SELECT * FROM projetos;',
  'print("Olá, mundo!")',
  'console.log("Caio")',
  'deploy() → 200 OK',
  'def resolver(problema):',
  'git push origin main',
]

const MONO = "'Fira Code', 'JetBrains Mono', Consolas, 'Courier New', monospace"
const RIPPLE_SPEED = 0.55 // px por ms
const RIPPLE_LIFE = 1600 // ms

const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]

function mix(a: number[], b: number[], t: number) {
  return a.map((c, i) => Math.round(c + (b[i] - c) * t))
}

/**
 * Fundo do hero com cara de terminal: uma grade de pixels que ondula sozinha e vira código
 * onde há energia — perto do cursor os símbolos acendem, se afastam e embaralham; cada clique
 * solta uma onda e "executa" um comando no ponto clicado.
 */
export default function InteractiveField() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const parent = canvas.parentElement
    if (!parent) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let width = 0
    let height = 0
    let spacing = 34
    let cells: Cell[] = []
    const ripples: Ripple[] = []
    let snippetIndex = 0
    let density = 1

    // Cursor real e cursor suavizado (o suavizado é o que o campo segue).
    const target = { x: -9999, y: -9999, active: false }
    const mouse = { x: -9999, y: -9999, strength: 0 }

    const build = () => {
      const rect = parent.getBoundingClientRect()
      width = rect.width
      height = rect.height
      density = window.devicePixelRatio || 1
      const dpr = Math.min(density, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      spacing = width < 640 ? 28 : 34
      const cols = Math.ceil(width / spacing) + 1
      const rows = Math.ceil(height / spacing) + 1
      const offsetX = (width - (cols - 1) * spacing) / 2
      const offsetY = (height - (rows - 1) * spacing) / 2
      cells = []
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = offsetX + c * spacing
          const by = offsetY + r * spacing
          cells.push({ bx, by, x: bx, y: by, vx: 0, vy: 0, glow: 0, hit: 0, char: randomGlyph() })
        }
      }
    }

    const radius = () => Math.max(160, Math.min(width, height) * 0.28)

    const draw = (now: number) => {
      if (density !== (window.devicePixelRatio || 1)) build()
      ctx.clearRect(0, 0, width, height)

      // Suaviza o cursor: o campo "persegue" o mouse com atraso, o que deixa tudo fluido.
      if (target.active) {
        mouse.x += (target.x - mouse.x) * 0.16
        mouse.y += (target.y - mouse.y) * 0.16
      }
      mouse.strength += ((target.active ? 1 : 0) - mouse.strength) * 0.08

      const R = radius()
      for (let i = ripples.length - 1; i >= 0; i--) {
        if (now - ripples[i].start > RIPPLE_LIFE) ripples.splice(i, 1)
      }

      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      let currentFont = ''

      for (const cell of cells) {
        // 1. Física
        let tx = cell.bx
        let ty = cell.by
        cell.glow = 0
        cell.hit = 0
        if (!reduceMotion) {
          // Ondulação contínua; a crista da onda acende e vira código.
          const wave = Math.sin(cell.bx * 0.011 + now * 0.0011) * Math.cos(cell.by * 0.013 + now * 0.0009)
          ty += wave * 5
          tx += Math.sin(cell.by * 0.009 + now * 0.0007) * 2
          cell.glow = Math.max(0, wave - 0.55) / 0.45
        }

        const dx = cell.x - mouse.x
        const dy = cell.y - mouse.y
        const dist = Math.hypot(dx, dy) || 1
        if (dist < R && mouse.strength > 0.01) {
          const f = Math.pow(1 - dist / R, 2) * 30 * mouse.strength
          tx += (dx / dist) * f
          ty += (dy / dist) * f
        }

        for (const rp of ripples) {
          const age = Math.max(0, now - rp.start)
          const rx = cell.bx - rp.x
          const ry = cell.by - rp.y
          const rd = Math.hypot(rx, ry) || 1
          const off = Math.abs(rd - age * RIPPLE_SPEED)
          const band = 70
          if (off < band) {
            const amp = (1 - off / band) * (1 - age / RIPPLE_LIFE)
            tx += (rx / rd) * amp * 18
            ty += (ry / rd) * amp * 18
            cell.hit = Math.max(cell.hit, amp)
          }
        }

        cell.vx = (cell.vx + (tx - cell.x) * 0.12) * 0.78
        cell.vy = (cell.vy + (ty - cell.y) * 0.12) * 0.78
        cell.x += cell.vx
        cell.y += cell.vy

        // 2. Desenho: pixel apagado ou caractere aceso
        const near = dist < R ? (1 - dist / R) * mouse.strength : 0
        const energy = Math.max(near, cell.hit, cell.glow * 0.45)

        if (energy < 0.12) {
          ctx.fillStyle = `rgba(${IDLE[0]}, ${IDLE[1]}, ${IDLE[2]}, 0.22)`
          ctx.fillRect(cell.x - 1, cell.y - 1, 2, 2)
          continue
        }

        // Quanto mais energia, mais rápido o caractere embaralha.
        if (!reduceMotion && Math.random() < 0.015 + energy * 0.12) cell.char = randomGlyph()

        const color = cell.hit > near
          ? GREEN
          : near > 0.12
            ? mix(BLUE, PURPLE, Math.min(1, Math.max(0, (cell.x - mouse.x + R) / (2 * R))))
            : BLUE
        const font = `${energy > 0.6 ? 600 : 500} ${energy > 0.6 ? 15 : energy > 0.3 ? 13 : 12}px ${MONO}`
        if (font !== currentFont) {
          ctx.font = font
          currentFont = font
        }
        ctx.fillStyle = `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${0.2 + energy * 0.7})`
        ctx.fillText(cell.char, cell.x, cell.y)
      }

      // 3. Ondas de clique: anel tracejado e o "comando" executado no ponto clicado
      ctx.textAlign = 'left'
      for (const rp of ripples) {
        const age = Math.max(0, now - rp.start)
        const life = 1 - age / RIPPLE_LIFE
        ctx.setLineDash([4, 8])
        ctx.strokeStyle = `rgba(0, 168, 107, ${life * 0.45})`
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(rp.x, rp.y, age * RIPPLE_SPEED, 0, Math.PI * 2)
        ctx.stroke()
        ctx.setLineDash([])

        ctx.font = `600 13px ${MONO}`
        ctx.fillStyle = `rgba(0, 140, 90, ${Math.min(1, life * 1.4)})`
        ctx.fillText(rp.label, rp.x + 14, rp.y - 14 - (1 - life) * 18)
      }

      // 4. Coordenadas do cursor, como num inspetor
      if (mouse.strength > 0.05) {
        ctx.font = `500 11px ${MONO}`
        ctx.fillStyle = `rgba(0, 102, 255, ${mouse.strength * 0.7})`
        ctx.fillText(`[${Math.round(mouse.x)}, ${Math.round(mouse.y)}]`, mouse.x + 16, mouse.y + 22)
      }
    }

    // Só anima enquanto o hero está visível e a aba está ativa.
    let frame = 0
    let running = false
    const loop = (now: number) => {
      draw(now)
      frame = requestAnimationFrame(loop)
    }
    const start = () => {
      if (running) return
      running = true
      frame = requestAnimationFrame(loop)
    }
    const stop = () => {
      running = false
      cancelAnimationFrame(frame)
    }

    const toLocal = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      return { x: e.clientX - rect.left, y: e.clientY - rect.top, inside: e.clientY >= rect.top && e.clientY <= rect.bottom }
    }

    /** Mexendo no Caio ou nas coisas da mesa: o código do fundo fica quieto. */
    const elsewhere = (e: PointerEvent) => e.target instanceof Element && !!e.target.closest('.is-touching')
    const onMove = (e: PointerEvent) => {
      const p = toLocal(e)
      if (!p.inside || elsewhere(e)) { target.active = false; return }
      if (!target.active && mouse.strength < 0.05) { mouse.x = p.x; mouse.y = p.y }
      target.x = p.x
      target.y = p.y
      target.active = true
      if (reduceMotion) draw(performance.now())
    }
    const onLeave = () => { target.active = false }
    // No toque não existe "sair": sem isto o último ponto tocado ficaria aceso.
    const onRelease = (e: PointerEvent) => { if (e.pointerType !== 'mouse') target.active = false }
    const onDown = (e: PointerEvent) => {
      const p = toLocal(e)
      if (!p.inside || reduceMotion || elsewhere(e)) return
      ripples.push({ x: p.x, y: p.y, start: performance.now(), label: SNIPPETS[snippetIndex++ % SNIPPETS.length] })
      if (ripples.length > 4) ripples.shift()
    }

    build()
    if (reduceMotion) draw(0)

    const resizeObserver = new ResizeObserver(() => {
      build()
      if (reduceMotion) draw(0)
    })
    resizeObserver.observe(parent)

    const visibility = new IntersectionObserver(([entry]) => {
      if (reduceMotion) return
      if (entry.isIntersecting && !document.hidden) start()
      else stop()
    })
    visibility.observe(canvas)

    const onVisibilityChange = () => {
      if (reduceMotion) return
      if (document.hidden) stop()
      else start()
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onRelease)
    window.addEventListener('pointercancel', onRelease)
    document.addEventListener('pointerleave', onLeave)
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      stop()
      resizeObserver.disconnect()
      visibility.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onRelease)
      window.removeEventListener('pointercancel', onRelease)
      document.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0 }}
    />
  )
}
