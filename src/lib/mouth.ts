/**
 * Boca: em descanso os lábios ficam encostados, com um sorriso leve. De tempos em tempos ela muda um pouco, sempre
 * passando pelos quadros do caminho, então os lábios se mexem de verdade em vez de trocar de imagem.
 */
/** Quadros da folha em cada caminho, a partir do descanso (-1). */
const PATHS = { smile: [-1, 0, 1, 2, 3], soft: [-1, 4, 5], calm: [-1, 6, 7], side: [-1, 8, 9] }
type Path = keyof typeof PATHS
/** O que ele faz sozinho: caminho, até onde vai (0 a 1), por quantos segundos, e a pausa em descanso depois. */
const HABITS: [Path, number, number, number][] = [
  ['soft', 0.7, 2.2, 3.4], ['calm', 0.55, 1.3, 4.2], ['side', 0.75, 1.6, 3.6], ['smile', 0.78, 1.9, 4.6], ['calm', 0.9, 0.7, 3.1], ['soft', 1, 1.8, 4.0], ['side', 0.45, 1.1, 2.8],
]

export class Mouth {
  private path: Path = 'soft'
  /** Posição no caminho e velocidade. */
  private at = 0
  private speed = 0
  private step = 0
  private due = 2.5
  private leave = 0
  private glad = { path: 'smile' as Path, level: 0, until: -1 }

  /** Reação a algo que aconteceu: sorri por alguns segundos. */
  cheer(time: number, seconds: number, path: Path = 'smile', level = 1) { this.glad = { path, level, until: time + seconds } }

  /** Devolve os dois quadros vizinhos e quanto do segundo aparece. */
  update(time: number, dt: number): [number, number, number] {
    let path: Path = this.path, level = 0
    if (time < this.glad.until) { path = this.glad.path; level = this.glad.level }
    else {
      const [habit, reach, stay, rest] = HABITS[this.step % HABITS.length]
      if (time >= this.due && this.leave < this.due) this.leave = time + stay
      if (time >= this.due && time < this.leave) { path = habit; level = reach }
      else if (time >= this.due) { this.step++; this.due = time + rest * (0.8 + Math.random() * 0.5) }
    }
    // para trocar de expressão, antes volta ao descanso
    if (path !== this.path && this.at < 0.04) this.path = path
    const frames = PATHS[this.path], goal = path === this.path ? level * (frames.length - 1) : 0
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120)
      this.speed += ((goal - this.at) * 90 - this.speed * 19) * h
      this.at = Math.max(0, Math.min(frames.length - 1, this.at + this.speed * h))
    }
    const low = Math.min(frames.length - 2, Math.floor(this.at))
    return [frames[low], frames[low + 1], this.at - low]
  }
}
