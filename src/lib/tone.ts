import { useSyncExternalStore } from 'react'

/** Cor de destaque de cada seção. Experiência e Projetos trocam a sua conforme a fase ou o projeto na tela. */
const tones: Record<string, string> = {
  inicio: '#0066FF',
  experiencia: '#8E3B1C',
  projetos: '#0F766E',
  certificacoes: '#0066FF',
  habilidades: '#0066FF',
  contato: '#1F6BFF',
}
const listeners = new Set<() => void>()

export function setTone(section: string, color: string) {
  if (tones[section] === color) return
  tones[section] = color
  listeners.forEach(notify => notify())
}

const subscribe = (notify: () => void) => { listeners.add(notify); return () => { listeners.delete(notify) } }
export const toneOf = (section: string) => tones[section] ?? tones.inicio
export const useTone = (section: string) => useSyncExternalStore(subscribe, () => toneOf(section))
