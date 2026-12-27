/**
 * Placa de vídeo sem travar a página: os desenhos são montados em segundo plano, as imagens são abertas fora da linha
 * principal, e quem não é a capa espera a capa aparecer.
 */
interface Parallel { COMPLETION_STATUS_KHR: number }
const parallel = new WeakMap<WebGLRenderingContext, Parallel | null>()

/** Começa a montar um desenho e devolve na hora. Só perguntar por ele depois de `built`: perguntar antes trava tudo. */
export function build(gl: WebGLRenderingContext, vertex: string, fragment: string, places: string[] = []) {
  if (!parallel.has(gl)) parallel.set(gl, gl.getExtension('KHR_parallel_shader_compile') as Parallel | null)
  const program = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  places.forEach((name, i) => gl.bindAttribLocation(program, i, name))
  gl.linkProgram(program)
  return program
}

/** O desenho já está montado (onde o navegador não sabe dizer, vale como sim). */
export function built(gl: WebGLRenderingContext, program: WebGLProgram) {
  const ext = parallel.get(gl)
  return !ext || gl.isContextLost() || !!gl.getProgramParameter(program, ext.COMPLETION_STATUS_KHR)
}
export const pause = (ms: number) => new Promise<void>(done => setTimeout(done, ms))
/** Espera a montagem e diz se deu certo. */
export async function settle(gl: WebGLRenderingContext, program: WebGLProgram) {
  while (!built(gl, program)) await pause(24)
  return !!gl.getProgramParameter(program, gl.LINK_STATUS)
}

export type Picture = ImageBitmap | HTMLImageElement
export const sizeOf = (p: Picture) => ('naturalWidth' in p ? [p.naturalWidth, p.naturalHeight] : [p.width, p.height])
/** O Safari erra a transparência de imagens abertas assim; nele, a imagem comum já é aberta antes de usar. */
const bitmaps = typeof createImageBitmap === 'function' && !/^((?!chrome|android|crios|fxios).)*safari|iphone|ipad/i.test(navigator.userAgent)

/** Baixa e abre uma imagem, pronta para ir para a placa de vídeo. */
export async function picture(src: string): Promise<Picture> {
  if (bitmaps) {
    try {
      const answer = await fetch(src)
      if (answer.ok) return await createImageBitmap(await answer.blob(), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' })
    } catch { /* segue pelo caminho comum */ }
  }
  const image = new Image()
  image.src = src
  await image.decode().catch(() => new Promise<void>((done, fail) => {
    if (image.complete && image.naturalWidth) return done()
    image.onload = () => done()
    image.onerror = () => fail(new Error(src))
  }))
  return image
}
export const discard = (p: Picture) => { if ('close' in p) p.close() }

let open = () => {}
const opened = new Promise<void>(done => { open = done })
/** A capa já está viva na tela. */
export const coverReady = () => open()
let queue: Promise<unknown> = Promise.race([opened, pause(7000)]).then(() => pause(700))
/** Vez de cada seção se preparar: depois da capa, uma por vez, com a página folgada. */
export const quiet = () => {
  const turn = queue.then(() => new Promise<void>(done => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => done(), { timeout: 1500 })
    else setTimeout(done, 60)
  }))
  queue = turn.then(() => pause(250))
  return turn
}
