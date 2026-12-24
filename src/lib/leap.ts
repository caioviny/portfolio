/** Posição no documento sem contar transforms (as seções entram com y/scale animados). */
export function documentTop(el: HTMLElement) {
  let top = 0
  for (let node: HTMLElement | null = el; node; node = node.offsetParent as HTMLElement | null) top += node.offsetTop
  return top
}

let latest = 0

/**
 * Vai direto a um ponto da página: a tela atual sai e a de destino entra, sem atravessar o que está no meio
 * (a corrida da Experiência e o carrossel de projetos só andam quando a pessoa rola por eles).
 */
export async function leap(top: number) {
  const root = document.documentElement
  const to = Math.max(0, Math.min(top, root.scrollHeight - window.innerHeight))
  const distance = to - window.scrollY
  if (Math.abs(distance) < 2) return
  const go = () => window.scrollTo({ top: to, behavior: 'instant' })
  if (!document.startViewTransition || document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return go()

  const id = ++latest
  root.dataset.leap = distance > 0 ? 'down' : 'up'
  // Um respiro para as seções se desenharem na posição nova antes de a tela entrar.
  const change = document.startViewTransition(() => { go(); return new Promise<void>(done => setTimeout(done, 40)) })
  await change.finished.catch(() => {})
  if (id === latest) delete root.dataset.leap
}

export function leapTo(id: string) {
  const el = document.getElementById(id)
  return el ? leap(documentTop(el)) : Promise.resolve()
}
