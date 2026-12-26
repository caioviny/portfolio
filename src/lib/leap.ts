import { toneOf } from './tone'

/** Posição no documento sem contar transforms (as seções entram com y/scale animados). */
export function documentTop(el: HTMLElement) {
  let top = 0
  for (let node: HTMLElement | null = el; node; node = node.offsetParent as HTMLElement | null) top += node.offsetTop
  return top
}

const COVER = 360, REVEAL = 420, STAGGER = 34

/**
 * Vai direto a um ponto da página sem atravessar o que está no meio (a caminhada da Experiência e o carrossel de
 * projetos só andam quando a pessoa rola por eles): uma parede de blocos cobre a tela, a página troca e ela sai.
 */
export async function leap(top: number, tone: string) {
  const root = document.documentElement
  const target = () => Math.max(0, Math.min(top, root.scrollHeight - window.innerHeight))
  const go = () => window.scrollTo({ top: target(), behavior: 'instant' })
  const distance = target() - window.scrollY
  if (Math.abs(distance) < 2 || root.dataset.leap) return
  if (document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return go()

  root.dataset.leap = distance > 0 ? 'down' : 'up'
  const wall = document.createElement('div')
  wall.className = 'leap-wall'
  wall.setAttribute('aria-hidden', 'true')
  wall.style.setProperty('--tone', tone)
  const blocks = Array.from({ length: window.innerWidth < 700 ? 4 : 8 }, () => wall.appendChild(document.createElement('i')))
  const side = distance > 0 ? 1 : -1
  const move = (from: number, to: number, duration: number, easing: string) => Promise.all(blocks.map((block, i) => block.animate(
    [{ transform: `translateY(${from}%)` }, { transform: `translateY(${to}%)` }],
    { duration, easing, delay: i * STAGGER, fill: 'both' },
  ).finished))
  try {
    const covered = move(106 * side, 0, COVER, 'cubic-bezier(0.3, 0.7, 0.3, 1)')
    document.body.append(wall)
    await covered
    go()
    // um respiro para as seções se desenharem na posição nova
    await new Promise(done => setTimeout(done, 90))
    await move(0, -106 * side, REVEAL, 'cubic-bezier(0.6, 0, 0.4, 1)')
  } finally {
    wall.remove()
    delete root.dataset.leap
  }
}

export function leapTo(id: string) {
  const el = document.getElementById(id)
  return el ? leap(documentTop(el), toneOf(id)) : Promise.resolve()
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/** Rola até `top` no mesmo ritmo da passagem entre as outras seções. */
export function glide(top: number, time = 0) {
  const from = window.scrollY, distance = top - from
  const duration = time || Math.min(900, Math.max(550, Math.abs(distance) * 0.6))
  return new Promise<void>(done => {
    const begin = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, now - begin) / duration)
      window.scrollTo({ top: from + distance * ease(t), behavior: 'instant' })
      if (t < 1) requestAnimationFrame(step)
      else done()
    }
    requestAnimationFrame(step)
  })
}

const tell = (track: HTMLElement, name: string, stage?: number) => track.dispatchEvent(new CustomEvent(name, { detail: stage }))
const ends = (track: HTMLElement) => {
  const top = documentTop(track)
  return { top, bottom: top + track.offsetHeight - window.innerHeight }
}

/** Sai de uma seção em etapas pela etapa atual: a tela fica presa nela e a página rola até a seção vizinha. */
export async function followPage(track: HTMLElement, direction: 1 | -1, stage: number) {
  const { top, bottom } = ends(track)
  tell(track, 'prender-etapa', stage)
  window.scrollTo({ top: direction > 0 ? bottom : top, behavior: 'instant' })
  await glide(Math.max(0, direction > 0 ? bottom + window.innerHeight : top - window.innerHeight))
  tell(track, 'soltar-etapa')
}

/** Volta, por baixo, para a etapa em que a pessoa estava. */
export async function returnTo(track: HTMLElement, stage: number, steps: number) {
  const { top, bottom } = ends(track)
  tell(track, 'prender-etapa', stage)
  await glide(bottom)
  window.scrollTo({ top: top + ((bottom - top) / (steps - 1)) * stage, behavior: 'instant' })
  tell(track, 'soltar-etapa')
}
