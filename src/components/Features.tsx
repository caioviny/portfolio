import { features } from '../data/features'
import './features.css'

/** Inclina o cartão para onde o cursor está. */
const tilt = (e: React.PointerEvent<HTMLElement>) => {
  if (e.pointerType !== 'mouse') return
  const el = e.currentTarget, box = el.getBoundingClientRect()
  el.style.setProperty('--px', String((e.clientX - box.left) / box.width - 0.5))
  el.style.setProperty('--py', String((e.clientY - box.top) / box.height - 0.5))
}
const settle = (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.setProperty('--px', '0'); e.currentTarget.style.setProperty('--py', '0') }

/** Funcionalidades de um projeto: cartões 3D com ícone, título curto e uma frase. */
export default function Features({ id }: { id: string }) {
  return (
    <ul className="ft-cards">
      {features[id].map(({ icon: Icon, title, text }, i) => (
        <li key={title} style={{ '--i': i } as React.CSSProperties} onPointerMove={tilt} onPointerLeave={settle}>
          <div className="ft-card">
            <i aria-hidden="true"><Icon size={20} strokeWidth={2.1} /></i>
            <div><h5>{title}</h5><p>{text}</p></div>
          </div>
        </li>
      ))}
    </ul>
  )
}
