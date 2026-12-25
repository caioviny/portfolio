import { skillGroups } from '../data/skills'
import './skills.css'

/** Habilidades: uma lista simples, separada por área. */
export default function SkillsSection() {
  return (
    <section id="habilidades" className="sk" aria-labelledby="sk-title">
      <div className="sk-inner">
        <h2 id="sk-title">Habilidades</h2>
        {skillGroups.map(({ title, what, skills }) => (
          <div className="sk-row" key={title}>
            <h3>{title}</h3>
            <div>
              <ul>{skills.map(name => <li key={name}>{name}</li>)}</ul>
              <p>{what}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
