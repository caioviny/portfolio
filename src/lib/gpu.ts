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

/**
 * Baixa e abre uma imagem, pronta para ir para a placa de vídeo. A cópia é só dela: no iPhone, a que também aparece na
 * página podia chegar preta à placa.
 */
export async function picture(src: string): Promise<Picture> {
  const blob = await fetch(src).then(answer => (answer.ok ? answer.blob() : null)).catch(() => null)
  if (bitmaps && blob) {
    try {
      return await createImageBitmap(blob, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' })
    } catch { /* segue pelo caminho comum */ }
  }
  const image = new Image()
  const own = blob && URL.createObjectURL(blob)
  image.src = own ?? src
  await image.decode().catch(() => new Promise<void>((done, fail) => {
    if (image.complete && image.naturalWidth) return done()
    image.onload = () => done()
    image.onerror = () => fail(new Error(src))
  }))
  if (own) URL.revokeObjectURL(own)
  return image
}
export const discard = (p: Picture) => { if ('close' in p) p.close() }

const probes = new WeakMap<WebGLRenderingContext, WebGLFramebuffer>()
/** Alturas em que toda folha tem algum desenho. */
const ROWS = [0.5, 0.36, 0.68, 0.18, 0.86]
/** A imagem chegou mesmo à placa? Lê algumas linhas dela; quando falha, vêm todas pretas. */
export function arrived(gl: WebGLRenderingContext, texture: WebGLTexture, width: number, height: number) {
  if (gl.isContextLost()) return false
  if (!probes.has(gl)) probes.set(gl, gl.createFramebuffer()!)
  gl.bindFramebuffer(gl.FRAMEBUFFER, probes.get(gl)!)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
  const row = new Uint8Array(width * 4)
  const drawn = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && ROWS.some(at => {
    gl.readPixels(0, Math.floor(height * at), width, 1, gl.RGBA, gl.UNSIGNED_BYTE, row)
    return row.some((v, i) => i % 4 < 3 && v > 8)
  })
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return drawn
}
/** Esquece o que era da placa que se perdeu. */
export const forget = (gl: WebGLRenderingContext) => { probes.delete(gl); parallel.delete(gl) }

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
