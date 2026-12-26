/**
 * Folhas de quadros prontas na memória. Uma imagem grande só é decodificada na hora de desenhar, e isso travava o passo
 * no celular: aqui a decodificação acontece antes, em outra linha de execução, e só para as fases vizinhas.
 */
export interface Sheet { src: string; width: number; height: number }
type Draw = (ctx: CanvasRenderingContext2D, n: number, x: number, y: number, w: number, h: number) => void
interface Entry { draw?: Draw; close?: () => void; ready: Promise<void> }

export class Sheets {
  private kept = new Map<string, Entry>()
  private worker: Worker | null = null
  private waiting = new Map<number, (frames: ImageBitmap[] | null) => void>()
  private orders = 0
  private round = 0

  constructor() {
    if (typeof Worker !== 'function' || typeof createImageBitmap !== 'function') return
    try {
      this.worker = new Worker(new URL('./sheets.worker.ts', import.meta.url), { type: 'module' })
      this.worker.onmessage = ({ data }) => { this.waiting.get(data.id)?.(data.frames); this.waiting.delete(data.id) }
      this.worker.onerror = () => {
        this.worker = null
        this.waiting.forEach(answer => answer(null))
        this.waiting.clear()
      }
    } catch { this.worker = null }
  }

  private async open(sheet: Sheet, entry: Entry) {
    const { worker } = this
    const frames = worker && await new Promise<ImageBitmap[] | null>(done => {
      const id = ++this.orders
      this.waiting.set(id, done)
      worker.postMessage({ ...sheet, id, src: new URL(sheet.src, location.href).href })
    })
    if (frames) {
      entry.draw = (ctx, n, x, y, w, h) => ctx.drawImage(frames[n], x, y, w, h)
      entry.close = () => frames.forEach(frame => frame.close())
      return
    }
    // navegador antigo: usa a folha inteira
    const image = new Image()
    image.src = sheet.src
    await image.decode()
    const fw = sheet.width || image.naturalWidth, fh = sheet.height || image.naturalHeight
    const cols = Math.floor(image.naturalWidth / fw)
    entry.draw = (ctx, n, x, y, w, h) => ctx.drawImage(image, (n % cols) * fw, Math.floor(n / cols) * fh, fw, fh, x, y, w, h)
  }

  get(sheet: Sheet | undefined) { return sheet && this.kept.get(sheet.src)?.draw }
  has(sheets: Sheet[]) { return sheets.every(sheet => this.get(sheet)) }

  /** Carrega em ordem de importância, uma de cada vez, e solta o que não está na lista. */
  async keep(sheets: (Sheet | undefined)[]) {
    const round = ++this.round
    const wanted = new Map(sheets.flatMap(sheet => (sheet ? [[sheet.src, sheet] as const] : [])))
    for (const [src, entry] of this.kept) if (!wanted.has(src)) {
      this.kept.delete(src)
      entry.ready.then(() => entry.close?.())
    }
    for (const [src, sheet] of wanted) {
      if (round !== this.round) return
      let entry = this.kept.get(src)
      if (!entry) {
        entry = { ready: Promise.resolve() }
        entry.ready = this.open(sheet, entry).catch(() => { this.kept.delete(src) })
        this.kept.set(src, entry)
      }
      await entry.ready
    }
  }

  dispose() { this.keep([]); this.worker?.terminate(); this.worker = null }
}
