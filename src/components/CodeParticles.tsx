import { useEffect, useRef } from 'react'

const SYMBOLS = [
  'console.log("Caio Tavares")',
  'print("Full Stack")',
  'printf("Comunicativo")',
  'echo "Proativo"',
  'return "Solucionador"',
  '<Developer />',
  'SELECT * FROM Habilidades',
  'while(true) { code() }',
  'Hello World',
  'import { Inovação }'
]
const COLORS = [
  'rgba(0, 102, 255, 0.3)',   // Blue
  'rgba(0, 208, 132, 0.3)',   // Green
  'rgba(124, 58, 237, 0.3)',  // Purple
  'rgba(156, 163, 175, 0.2)'  // Gray
]

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  symbol: string
  color: string
  baseX: number
  baseY: number
}

export default function CodeParticles() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = window.innerWidth
    let height = window.innerHeight
    canvas.width = width
    canvas.height = height

    let particles: Particle[] = []
    
    // Create particles based on screen width
    const initParticles = () => {
      particles = []
      const particleCount = Math.min(Math.floor(width / 40), 35) 

      for (let i = 0; i < particleCount; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          baseX: 0,
          baseY: 0,
          vx: (Math.random() - 0.5) * 0.4, // Slower for reading
          vy: (Math.random() - 0.5) * 0.4,
          size: Math.random() * 6 + 10, // 10 to 16 px (smaller for longer text)
          symbol: SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
          color: COLORS[Math.floor(Math.random() * COLORS.length)]
        })
      }
    }
    
    initParticles()

    let mouse = { x: -1000, y: -1000 }
    
    const onMouseMove = (e: MouseEvent) => {
      // Get mouse position relative to canvas
      const rect = canvas.getBoundingClientRect()
      mouse.x = e.clientX - rect.left
      mouse.y = e.clientY - rect.top
    }
    
    const onMouseLeave = () => {
      mouse.x = -1000
      mouse.y = -1000
    }

    window.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseleave', onMouseLeave)

    const onResize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width
      canvas.height = height
      initParticles()
    }
    window.addEventListener('resize', onResize)

    let animationFrameId: number

    const render = () => {
      ctx.clearRect(0, 0, width, height)
      
      particles.forEach(p => {
        // Move
        p.x += p.vx
        p.y += p.vy

        // Wrap around screen instead of hard bounce, creates a more continuous flow
        if (p.x < -50) p.x = width + 50
        if (p.x > width + 50) p.x = -50
        if (p.y < -50) p.y = height + 50
        if (p.y > height + 50) p.y = -50

        // Mouse interaction
        const dx = mouse.x - p.x
        const dy = mouse.y - p.y
        const dist = Math.sqrt(dx * dx + dy * dy)
        
        const maxDist = 200

        if (dist < maxDist) {
          // Draw connecting line to mouse
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(mouse.x, mouse.y)
          const opacity = 1 - dist / maxDist
          
          // Convert rgba(r,g,b, 0.3) to rgba(r,g,b, computed_opacity)
          const baseColor = p.color.substring(0, p.color.lastIndexOf(',') + 1)
          ctx.strokeStyle = `${baseColor} ${opacity * 0.4})`
          ctx.lineWidth = 1.5
          ctx.stroke()
          
          // Slight repel effect to feel interactive
          const force = (maxDist - dist) / maxDist
          p.x -= (dx / dist) * force * 1.2
          p.y -= (dy / dist) * force * 1.2
        }

        // Draw symbol
        ctx.font = `600 ${p.size}px 'Fira Code', 'Courier New', monospace`
        ctx.fillStyle = p.color
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(p.symbol, p.x, p.y)
      })

      animationFrameId = requestAnimationFrame(render)
    }

    render()

    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseleave', onMouseLeave)
      window.removeEventListener('resize', onResize)
      cancelAnimationFrame(animationFrameId)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 0, // Behind everything
      }}
    />
  )
}
