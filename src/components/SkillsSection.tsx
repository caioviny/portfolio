import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { projects } from '../data/projects'
import { qualities, skillGroups, type Skill, type SkillGroup } from '../data/skills'
import { setTone } from '../lib/tone'
import './skills.css'

interface Key extends Skill { group: SkillGroup }
type Pick = { kind: 'skill'; key: Key } | { kind: 'group'; group: SkillGroup } | { kind: 'space' }

const KEYS: Key[] = skillGroups.flatMap(group => group.skills.map(skill => ({ ...skill, group })))
const HOME: Pick = { kind: 'skill', key: KEYS.find(k => k.name === 'QGIS')! }
/** Enquanto ninguém mexe, o teclado mostra estas teclas sozinho. */
const DEMO = ['QGIS', 'Python', 'Power Apps', 'PostGIS', 'React', 'QFieldCloud', 'Power BI', 'Docker']
const SPACE_COLOR = '#3B36A8'
const plain = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
const openProject = (id: string) => window.dispatchEvent(new CustomEvent('abrir-projeto', { detail: id }))

const colorOf = (pick: Pick) => (pick.kind === 'skill' ? pick.key.group.color : pick.kind === 'group' ? pick.group.color : SPACE_COLOR)
const nameOf = (pick: Pick) => (pick.kind === 'skill' ? pick.key.name : pick.kind === 'group' ? pick.group.title : 'Como eu trabalho')

/** Um teclado gigante: cada tecla é uma tecnologia, e a tela em cima explica para que ela serve. */
export default function SkillsSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const inView = useInView(sectionRef, { amount: 0.55 })
  const arrived = useInView(sectionRef, { amount: 0.3, once: true })
  const calm = useReducedMotion()
  const [pick, setPick] = useState<Pick>(HOME)
  const [down, setDown] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [touched, setTouched] = useState(false)
  const color = colorOf(pick)
  const group = pick.kind === 'group' ? pick.group : null

  useEffect(() => setTone('habilidades', color), [color])

  const choose = useCallback((next: Pick, byPerson = true) => {
    setPick(next)
    if (byPerson) setTouched(true)
  }, [])

  // Demonstração: uma tecla de cada vez, até a pessoa mexer.
  useEffect(() => {
    if (!inView || touched || calm) return
    let i = 0
    const timer = setInterval(() => {
      const name = DEMO[++i % DEMO.length]
      const key = KEYS.find(k => k.name === name)!
      setDown(key.name)
      choose({ kind: 'skill', key }, false)
      setTimeout(() => setDown(null), 190)
    }, 2600)
    return () => clearInterval(timer)
  }, [inView, touched, calm, choose])

  // Digitar no teclado de verdade também aperta as teclas daqui.
  useEffect(() => {
    if (!inView) return
    let text = '', timer = 0
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !/^[a-zA-Z0-9]$/.test(e.key)) return
      const next = text + e.key.toLowerCase()
      const found = KEYS.find(k => plain(k.name).startsWith(next)) ? next : e.key.toLowerCase()
      const key = KEYS.find(k => plain(k.name).startsWith(found))
      text = found
      setTyped(found)
      clearTimeout(timer)
      timer = window.setTimeout(() => { text = ''; setTyped('') }, 1300)
      if (!key) return
      setDown(key.name)
      setTimeout(() => setDown(null), 150)
      choose({ kind: 'skill', key })
    }
    window.addEventListener('keydown', onKey)
    return () => { clearTimeout(timer); window.removeEventListener('keydown', onKey) }
  }, [inView, choose])

  // O teclado inclina de leve com o mouse.
  const px = useSpring(0, { stiffness: 90, damping: 18 }), py = useSpring(0, { stiffness: 90, damping: 18 })
  const turn = useTransform([px, py], ([x, y]: number[]) => `rotateX(${34 - y * 7}deg) rotateY(${x * 9}deg) rotateZ(${x * -1.5}deg)`)
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || calm) return
    px.set(e.clientX / window.innerWidth - 0.5)
    py.set(e.clientY / window.innerHeight - 0.5)
  }

  const uses = useMemo(() => {
    const ids = pick.kind === 'skill' ? pick.key.projects ?? [] : pick.kind === 'group' ? [...new Set(pick.group.skills.flatMap(s => s.projects ?? []))] : []
    return ids.map(id => projects.find(p => p.id === id)!).filter(Boolean)
  }, [pick])

  const name = nameOf(pick)
  const what = pick.kind === 'skill' ? pick.key.what : pick.kind === 'group' ? pick.group.what : 'O que levo para a equipe, além do código.'

  return (
    <section
      id="habilidades"
      ref={sectionRef}
      className="kb"
      data-arrived={arrived || undefined}
      style={{ '--tone': color } as CSSProperties}
      onPointerMove={onMove}
      aria-label="Habilidades"
    >
      <div className="kb-screen" aria-live="polite">
        <h2 className="kb-heading">Habilidades</h2>
        <p className="kb-hint" data-typing={typed || undefined}>{typed ? <>{typed}<i /></> : 'Aponte, toque ou digite o nome de uma tecnologia no seu teclado'}</p>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={name}
            className="kb-show"
            initial={calm ? { opacity: 0 } : { opacity: 0, y: 46, rotateX: -50 }}
            animate={{ opacity: 1, y: 0, rotateX: 0, transition: { type: 'spring', stiffness: 260, damping: 24 } }}
            exit={calm ? { opacity: 0 } : { opacity: 0, y: -36, rotateX: 45, transition: { duration: 0.14 } }}
          >
            <h3 className="kb-name" data-long={name.length > 15 || undefined}>{name}</h3>
            <p className="kb-what">{what}</p>
            {pick.kind === 'space' && <ul className="kb-qualities">{qualities.map(q => <li key={q}>{q}</li>)}</ul>}
            {uses.length > 0 && (
              <p className="kb-uses">
                <span>Usei em</span>
                {uses.map(p => <button key={p.id} onClick={() => openProject(p.id)}>{p.name}<ChevronRight size={14} aria-hidden="true" /></button>)}
              </p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="kb-scene">
        <motion.div className="kb-board" style={{ transform: calm ? undefined : turn }}>
          <span className="kb-case" aria-hidden="true" />
          <div className="kb-row is-groups" role="group" aria-label="Áreas">
            {skillGroups.map((g, i) => (
              <button
                key={g.id}
                className="kb-key is-group"
                style={{ '--key': g.color, '--i': i } as CSSProperties}
                aria-pressed={group?.id === g.id}
                onClick={() => choose({ kind: 'group', group: g })}
              >
                <span>{g.short}</span>
              </button>
            ))}
          </div>
          <div className="kb-row is-skills" role="group" aria-label="Tecnologias">
            {KEYS.map((key, i) => {
              const on = pick.kind === 'skill' && pick.key.name === key.name
              return (
                <button
                  key={key.name}
                  className="kb-key"
                  style={{ '--key': key.group.color, '--i': 5 + (i % 10) + Math.floor(i / 10) * 2 } as CSSProperties}
                  data-long={key.name.split(' ').some(word => word.length > 9) || undefined}
                  data-on={on || undefined}
                  data-lit={group?.id === key.group.id || undefined}
                  data-dim={(group && group.id !== key.group.id) || undefined}
                  data-down={down === key.name || undefined}
                  aria-pressed={on}
                  onPointerEnter={e => { if (e.pointerType === 'mouse') choose({ kind: 'skill', key }) }}
                  onFocus={() => choose({ kind: 'skill', key })}
                  onClick={() => choose({ kind: 'skill', key })}
                >
                  <span>{key.name}</span>
                </button>
              )
            })}
          </div>
          <div className="kb-row is-space">
            <button className="kb-key is-bar" style={{ '--key': SPACE_COLOR, '--i': 18 } as CSSProperties} aria-pressed={pick.kind === 'space'} data-on={pick.kind === 'space' || undefined} onClick={() => choose({ kind: 'space' })}>
              <span>Como eu trabalho</span>
            </button>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
