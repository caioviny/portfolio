/** Decodifica uma folha fora da linha principal e devolve cada quadro separado: desenhar um quadro pequeno é imediato. */
interface Order { id: number; src: string; width: number; height: number }
const port = self as unknown as { onmessage: (e: MessageEvent<Order>) => void; postMessage(data: unknown, transfer?: Transferable[]): void }

port.onmessage = async ({ data: { id, src, width, height } }) => {
  try {
    const whole = await createImageBitmap(await (await fetch(src)).blob())
    const w = width || whole.width, h = height || whole.height
    const cols = Math.floor(whole.width / w), rows = Math.floor(whole.height / h)
    const frames: ImageBitmap[] = []
    for (let n = 0; n < cols * rows; n++) frames.push(await createImageBitmap(whole, (n % cols) * w, Math.floor(n / cols) * h, w, h))
    whole.close()
    port.postMessage({ id, frames }, frames)
  } catch {
    port.postMessage({ id, frames: null })
  }
}
