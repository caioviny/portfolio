/**
 * Dedo e cursor na capa. Com o mouse, segura na hora. No celular, rolar a página continua funcionando: só segura quem
 * para o dedo um instante, ou arrasta de lado, em cima de algo que se mexe; um toque rápido vale como clique.
 */
import { SOFT, type Play, type Zone } from './play'

const HOLD = 110 // ms parado para o dedo segurar em vez de rolar
const RIM = 20 // folga do mouse em volta da camisa, em pixels da arte
const FINGER = 17 // raio da ponta do dedo, em pixels da tela
export interface Desk { readonly touch: Play | null; busy(zone: Zone): boolean }
type Spot = { x: number; y: number }

export function fingers(section: HTMLElement, spot: (e: { clientX: number; clientY: number }) => Spot, desk: Desk, touched: (zone: Zone, at: { clientX: number; clientY: number }) => void) {
  let active: number | null = null
  let waiting: { id: number; zone: Zone; at: Spot; x: number; y: number; since: number; timer: number } | null = null
  let last = 0
  let cursor = ''

  /** `size`: folga para pegar a beirada da camisa, em pixels da arte. */
  const find = (at: Spot, size: number, quick = false): Zone => {
    const zone = desk.touch?.zone(at.x, at.y, size, quick) ?? 'nada'
    return desk.busy(zone) ? 'nada' : zone
  }
  const style = (name: string) => { if (cursor !== name) { section.style.cursor = cursor = name; section.classList.toggle('is-touching', !!name) } }
  /** `tip` é o raio da ponta do dedo na tela: ela cobre bem mais que a ponta do mouse. */
  const begin = (id: number, zone: Zone, at: Spot, e: { clientX: number; clientY: number }, tip = 0) => {
    active = id
    last = performance.now()
    desk.touch?.press(zone, at.x, at.y, tip && spot({ clientX: e.clientX + tip, clientY: e.clientY }).x - at.x)
    touched(zone, e)
  }
  const forget = () => { if (waiting) clearTimeout(waiting.timer); waiting = null }
  const end = () => {
    if (active === null) return
    active = null
    desk.touch?.release()
  }

  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest('button, a')) return
    const at = spot(e), zone = find(at, e.pointerType === 'mouse' ? RIM : spot({ clientX: e.clientX + FINGER, clientY: e.clientY }).x - at.x)
    if (zone === 'nada') return
    section.classList.add('is-touching')
    if (e.pointerType === 'mouse') {
      e.preventDefault()
      begin(e.pointerId, zone, at, e)
      if (SOFT.includes(zone)) style('grabbing')
      return
    }
    forget()
    const { clientX, clientY, pointerId: id } = e
    waiting = { id, zone, at, x: clientX, y: clientY, since: performance.now(), timer: window.setTimeout(() => { waiting = null; begin(id, zone, at, { clientX, clientY }, FINGER) }, HOLD) }
  }
  const move = (e: PointerEvent) => {
    if (!e.isPrimary) return
    const at = spot(e), { touch } = desk
    if (active === e.pointerId) {
      const now = performance.now()
      touch?.drag(at.x, at.y, (now - last) / 1000)
      last = now
      touched('nada', e)
    } else if (e.pointerType === 'mouse') {
      const blocked = (e.target as Element).closest('button, a'), zone = blocked ? 'nada' : find(at, RIM, true)
      style(zone === 'nada' ? '' : zone === 'tela' ? 'none' : SOFT.includes(zone) ? 'grab' : 'pointer')
    }
    if (touch) touch.cursor = (active === null || touch.holding === 'tela') && (e.pointerType === 'mouse' || active === e.pointerId) && touch.zone(at.x, at.y) === 'tela' ? at : null
  }
  const up = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') section.classList.remove('is-touching')
    if (waiting?.id === e.pointerId) {
      const { zone, at, id } = waiting
      forget()
      if (e.type === 'pointerup') { begin(id, zone, at, e, FINGER); window.setTimeout(end, 130) }
      return
    }
    if (active === e.pointerId) { end(); if (e.pointerType === 'mouse') move(e) }
    if (e.pointerType !== 'mouse' && desk.touch) desk.touch.cursor = null
  }
  const leave = () => { if (desk.touch) desk.touch.cursor = null; style('') }
  const swipe = (e: TouchEvent) => {
    const finger = e.touches[0]
    if (waiting) {
      const dx = Math.abs(finger.clientX - waiting.x), dy = Math.abs(finger.clientY - waiting.y)
      if (dx > dy * 1.3 && dx > 3 && SOFT.includes(waiting.zone)) {
        const { id, zone, at } = waiting
        forget()
        begin(id, zone, at, finger, FINGER)
      } else if (Math.max(dx, dy) > 7) forget() // está rolando a página
    }
    if (active !== null && e.cancelable) e.preventDefault()
  }

  section.addEventListener('pointerdown', down)
  section.addEventListener('touchmove', swipe, { passive: false })
  section.addEventListener('pointerleave', leave)
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
  return () => {
    forget()
    end()
    section.removeEventListener('pointerdown', down)
    section.removeEventListener('touchmove', swipe)
    section.removeEventListener('pointerleave', leave)
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
  }
}
