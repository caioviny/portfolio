/**
 * Caio à mesa: uma imagem nítida que respira e balança de leve, com as mãos em camadas próprias, que andam pelo
 * teclado, e as pálpebras fechando em três passos para piscar. Tudo composto na placa de vídeo.
 */
import { Typist, type Pose } from './typing'
import { MouseHand } from './mouse'
import { MAP, SHIRT, SLOPE, type Patch } from './fabric'
import { Play, SCREEN_MAP, type Zone } from './play'
import { GRID, Hair, HairPass, type Strands } from './hair'
import { Mouth } from './mouth'
import { feelEdge, FEEL, TUG, type Felt } from './tug'
import { arrived, build, discard, forget, pause, picture, settle, sizeOf, type Picture } from './gpu'

export const ART = { width: 2400, height: 1350, hair: 308, desk: 1066 }
// Recortes dentro da arte, em pixels: x, y, largura, altura.
const BOARD = [940, 1060, 480, 216] // teclado e mãos em descanso, com 2,5 vezes mais pontos que o resto da arte
const LEFT = [1224, 1062, 184, 162] // mão esquerda dele (à direita de quem vê)
const RIGHT = [988, 1062, 184, 162]
const FRONT = [872, 872, 680, 404] // onde os antebraços se mexem: o fundo sem eles e o recorte das mangas
/** Cotovelo e punho de cada braço: do cotovelo, parado, ao punho, que acompanha a mão. */
const LEFT_ARM = [1479.2, 1034.3, 1344.4, 1133]
const RIGHT_ARM = [923.8, 1038.2, 1056.2, 1136.6]
const EYES = [1032, 405, 336, 180]
const MOUTH = [1080, 480, 244, 180]
const LIPS = [4, 3] // colunas e linhas da folha
/** Olhar: 13 direções na horizontal por 7 na vertical, em passos finos, para a pupila nunca aparecer duas vezes. */
const LOOK = [1092, 446, 220, 68]
const YAW = 15, UP = 6, DOWN = 14
const SIGHT = [13, 7]
const TILES = [8, 6]
/** Folha com o que se solta da mesa: o recorte de cada peça e a mesa sem ela. Caixa na arte e lugar na folha. */
const LOOSE = [1050, 1220]
/** O mouse em 2,5 vezes mais pontos, embaixo na folha: solto, botão de cima e botão de baixo apertados. */
const RODENT = [800, 1080, 140, 150]
const SHEET_BOX = [40, 1150, 700, 160], CUP_BOX = [1650, 1050, 210, 195], POT_BOX = [20, 830, 270, 330]
/** Malhas do tecido, do cabelo e do mapa, empilhadas em uma textura só. */
const FIELD = [64, 110]
const ROWS = { shirt: 0, map: 57, hair: 75 }
/** Pontos por pixel da arte no desenho dos cachos soltos. */
const CURL = 1.6

/**
 * Ações que ele faz de tempos em tempos. Cada uma tem uma folha de quadros (só do que se mexe) e uma máscara
 * que diz onde ela vale; no resto continua a imagem nítida da mesa. `play` é a lista de [quadro, duração em ms].
 */
export interface Action { sheet: string; gate: string; box: number[]; cols: number; rows: number; play: [number, number][]; head?: HeadPath; /** onde a mão está no cabelo em cada quadro em que penteia, na arte */ comb?: Record<number, [number, number]>; /** o rosto não muda de lugar: olhar, piscada e boca continuam vivos */ alive?: boolean; /** quanto a cabeça inclina, em radianos */ tilt?: number; /** como ele sorri durante o gesto */ grin?: 'smile' | 'side' }

const range = (from: number, to: number) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from + i * Math.sign(to - from || 1))
const beat = (frames: number[], ms: number) => frames.map((frame): [number, number] => [frame, ms])

export const PLAY = {
  wave: [...beat(range(0, 7), 62), ...beat([...range(8, 15), ...range(14, 8), ...range(9, 15), ...range(14, 8)], 58), ...beat(range(7, 0), 66)],
  /** No mouse quem escolhe os quadros é lib/mouse.ts. */
  mouse: [] as [number, number][],
  coffee: [...beat(range(0, 8), 78), [8, 160] as [number, number], ...beat(range(9, 18), 76), ...beat(range(19, 23), 110), [23, 900] as [number, number], ...beat(range(22, 19), 110), ...beat(range(18, 8), 76), [8, 140] as [number, number], ...beat(range(7, 0), 78)],
  tap: [...beat(range(0, 6), 46), [7, 150] as [number, number], ...beat(range(6, 0), 58)],
  /** Joinha com a mão esquerda. */
  thumb: [...beat(range(0, 8), 58), ...beat([9, 10, 11, 12, 11, 10, 9, 10, 11, 12], 74), [12, 260] as [number, number], ...beat(range(8, 0), 62)],
  /** Sobe a mão, penteia para trás duas vezes e volta. */
  groom: [...beat(range(0, 7), 60), ...beat(range(8, 17), 64), [17, 90] as [number, number], ...beat(range(15, 9), 40), ...beat(range(8, 17), 58), [17, 130] as [number, number], ...beat(range(16, 8), 34), ...beat(range(7, 0), 62)],
  think: [...beat(range(0, 9), 88), ...beat([...range(10, 17), ...range(16, 10), ...range(11, 17)], 150), ...beat(range(9, 0), 84)],
}

const VERTEX = 'attribute vec2 a; varying vec2 v; void main() { v = vec2(a.x * 0.5 + 0.5, 0.5 - a.y * 0.5); gl_Position = vec4(a, 0.0, 1.0); }'
const vec4 = (r: number[]) => `vec4(${r.map(n => n.toFixed(1)).join(', ')})`
const mesh = (at: Patch, row: number) => `knit(p, ${vec4([at.x, at.y, at.step, row])}, vec2(${at.cols}.0, ${at.rows}.0))`
const FRAGMENT = `
precision highp float;
varying vec2 v;
uniform sampler2D plate, board, eyes, action, gate, mouth, look, left, right, bare, sleeves, field, loose, mess;
uniform vec2 gaze, sway;
uniform vec3 crown;
uniform vec3 mood; // boca: dois quadros vizinhos (-1 é o descanso) e a passagem entre eles
uniform float nod; // inclinação da cabeça
uniform vec4 box, cell;
uniform float acting;
uniform vec4 view;
uniform vec2 grain;
uniform vec3 leftHand, rightHand; // quadro da folha e deslocamento
uniform float time, fade, fine, layers;
uniform vec2 lids;
uniform vec3 stir; // camisa (quanto, de 0 a 1), cabelo e mapa: 1 quando estão se mexendo
uniform vec3 slide; // mapa inteiro: deslocamento e giro
uniform vec4 cup; // inclinação, borda de apoio, café e ondas
uniform float cupTime;
uniform vec4 pot; // inclinação, borda de apoio, folhas e velocidade delas
uniform vec4 keyBox;
uniform float keyPress;
uniform vec2 click; // botão do mouse e quanto está apertado
uniform mat3 flat_; // da arte para a tela dele, de 0 a 1
uniform vec3 arrow;
uniform float curly; // 1 quando há cachos fora do lugar
uniform vec4 locks; // caixa deles na arte
uniform vec3 crest; // a cabeça parada
uniform float veiled; // 1 quando a mão passa na frente do cabelo
uniform float peeled; // 1 quando a folha de peças já chegou
const vec2 ART = vec2(${ART.width}.0, ${ART.height}.0);
const vec4 B = ${vec4(BOARD)};
const vec4 HL = ${vec4(LEFT)};
const vec4 HR = ${vec4(RIGHT)};
const vec4 FR = ${vec4(FRONT)};
const vec4 AL = ${vec4(LEFT_ARM)};
const vec4 AR = ${vec4(RIGHT_ARM)};
const vec2 T = vec2(${TILES[0]}.0, ${TILES[1]}.0);
const vec4 E = ${vec4(EYES)};
const vec4 M = ${vec4(MOUTH)};
const vec4 L = ${vec4(LOOK)};

vec4 glance(vec2 cell, vec2 m) {
  cell = clamp(cell, vec2(0.0), vec2(${SIGHT[0] - 1}.0, ${SIGHT[1] - 1}.0));
  return texture2D(look, (cell + clamp(m, 0.012, 0.988)) / vec2(${SIGHT[0]}.0, ${SIGHT[1]}.0));
}
/** Cabelo solto: só a parte de fora da cabeça ondula, e a raiz fica presa. O centro acompanha a cabeça em cada quadro. */
vec2 hair(vec2 p) {
  float c = cos(crown.z), s = sin(crown.z);
  vec2 q = p - crown.xy;
  q = vec2(c * q.x + s * q.y, c * q.y - s * q.x);
  float r = length((q - vec2(0.0, -44.0)) / vec2(106.0, 124.0));
  float w = smoothstep(0.66, 1.06, r) * (1.0 - smoothstep(1.3, 1.65, r)) * (1.0 - smoothstep(-34.0, 6.0, q.y));
  float lock = exp(-pow((q.x + 41.0) / 13.0, 2.0)) * smoothstep(-92.0, -52.0, q.y) * (1.0 - smoothstep(-46.0, -36.0, q.y));
  if (w + lock < 0.004) return vec2(0.0);
  float gust = 0.62 + 0.38 * sin(time * 0.47) * sin(time * 0.81 + 1.3);
  vec2 d = vec2(
    0.62 * sin(time * 1.55 + q.y * 0.036 + q.x * 0.014) + 0.38 * sin(time * 2.7 + q.x * 0.075 - q.y * 0.055),
    0.55 * sin(time * 1.9 + q.x * 0.052 + 0.8)) * 2.6 * gust * w;
  d += sway * w;
  d.x += lock * (1.9 * gust * sin(time * 1.25 + 0.6) + sway.x * 0.6);
  return vec2(c * d.x - s * d.y, s * d.x + c * d.y);
}

// Catmull-Rom em 9 leituras: quando a tela tem mais pontos que a arte, o detalhe amplia sem borrar.
vec4 crisp(sampler2D from, vec2 p, vec2 size) {
  if (fine < 0.5) return texture2D(from, p);
  vec2 q = p * size, c = floor(q - 0.5) + 0.5, f = q - c;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w = w1 + w2;
  vec2 a = (c - 1.0) / size, m = (c + w2 / w) / size, z = (c + 2.0) / size;
  vec4 o = texture2D(from, m) * w.x * w.y
    + texture2D(from, vec2(a.x, m.y)) * w0.x * w.y + texture2D(from, vec2(z.x, m.y)) * w3.x * w.y
    + texture2D(from, vec2(m.x, a.y)) * w.x * w0.y + texture2D(from, vec2(m.x, z.y)) * w.x * w3.y
    + texture2D(from, a) * w0.x * w0.y + texture2D(from, vec2(z.x, a.y)) * w3.x * w0.y
    + texture2D(from, vec2(a.x, z.y)) * w0.x * w3.y + texture2D(from, z) * w3.x * w3.y;
  o = clamp(o, 0.0, 1.0);
  return vec4(min(o.rgb, o.a), o.a);
}
bool inside(vec2 k) { return k.x > 0.0 && k.y > 0.0 && k.x < 1.0 && k.y < 1.0; }
/** Malha suave (B-spline): deslocamento em x e y e inclinação em z e w. */
vec4 knit(vec2 p, vec4 g, vec2 size) {
  vec2 q = (p - g.xy) / g.z;
  if (q.x < 1.0 || q.y < 1.0 || q.x > size.x - 2.0 || q.y > size.y - 2.0) return vec4(0.0);
  vec2 i = floor(q), f = q - i, k = 1.0 - f;
  vec2 w0 = k * k * k / 6.0, w3 = f * f * f / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 a = w0 + w1, b = w2 + w3, s = vec2(${FIELD[0]}.0, ${FIELD[1]}.0);
  vec2 low = (i - 0.5 + w1 / a + vec2(0.0, g.w)) / s, high = (i + 1.5 + w3 / b + vec2(0.0, g.w)) / s;
  vec4 v = (texture2D(field, low) * a.x + texture2D(field, vec2(high.x, low.y)) * b.x) * a.y
    + (texture2D(field, vec2(low.x, high.y)) * a.x + texture2D(field, high) * b.x) * b.y;
  return (v * 255.0 - 128.0) / 127.0;
}
/** Luz da dobra: vem de cima e da esquerda, como na cena. */
float crease(vec2 slope) {
  vec3 l = normalize(vec3(-0.42, -0.62, 0.78));
  return dot(normalize(vec3(-slope, 1.0)), l) / l.z;
}
/** Folha das peças soltas: \`from\` é o canto dela na folha. */
vec4 cut(vec2 p, vec4 box, vec2 from) {
  vec2 k = p - box.xy;
  if (k.x < 1.0 || k.y < 1.0 || k.x > box.z - 1.0 || k.y > box.w - 1.0) return vec4(0.0);
  return texture2D(loose, (from + k) / vec2(${LOOSE[0]}.0, ${LOOSE[1]}.0));
}
vec2 spin(vec2 p, vec2 pivot, float angle) {
  float c = cos(angle), s = sin(angle);
  p -= pivot;
  return pivot + vec2(c * p.x + s * p.y, c * p.y - s * p.x);
}
/** Mapa: por baixo, a mesa sem ele; por cima, o papel deslocado, que só sobe da mesa. */
vec4 paper(vec4 c, vec2 q0) {
  const vec4 box = ${vec4(SHEET_BOX)};
  if (stir.z < 0.5 || q0.x > 790.0 || q0.y < 1105.0) return c;
  c = mix(c, cut(q0, box, vec2(0.0)), cut(q0, box, vec2(0.0, 160.0)).r);
  vec2 p = spin(q0 - slide.xy, vec2(390.0, 1230.0), slide.z);
  float lift = ${mesh(MAP, ROWS.map)}.y * ${MAP.reach}.0;
  p.y += lift;
  vec4 f = ${mesh(MAP, ROWS.map)};
  p.y += f.y * ${MAP.reach}.0 - lift;
  lift = f.y * ${MAP.reach}.0;
  c.rgb *= 1.0 - 0.3 * smoothstep(0.0, 14.0, lift + length(slide.xy) * 0.3) * cut(p - vec2(-3.0, 4.0 + lift * 0.7), box, vec2(0.0, 160.0)).r;
  float m = cut(p, box, vec2(0.0, 160.0)).r;
  vec4 sheet = crisp(plate, p / ART, ART);
  sheet.rgb = min(sheet.rgb * clamp(crease(vec2(f.z, f.w * 0.5) * ${SLOPE.toFixed(1)}), 0.62, 1.25), vec3(sheet.a));
  return mix(c, sheet, m);
}
/** Caneca: tomba apoiada na borda, com o café mexendo por dentro. */
vec4 mug(vec4 c, vec2 p) {
  const vec4 box = ${vec4(CUP_BOX)};
  if (cup.w < 0.001 || p.x < box.x - 30.0 || p.x > box.x + box.z + 30.0 || p.y < box.y - 20.0) return c;
  c = mix(c, cut(p, box, vec2(0.0, 320.0)), cut(p, box, vec2(210.0, 320.0)).r);
  vec2 q = spin(p, vec2(1746.0 + cup.y * 54.0, 1222.0), cup.x);
  float m = cut(q, box, vec2(210.0, 320.0)).r, drink = cut(q, box, vec2(420.0, 320.0)).r;
  vec4 body = crisp(plate, q / ART, ART);
  if (drink > 0.004) {
    vec2 e = (q - vec2(1746.0, 1087.0)) / vec2(63.5, 15.2);
    float d = max(0.0, 1.0 - dot(e, e)), r = length(e - vec2(cup.z * 0.6, 0.0));
    float wave = sin(r * 11.0 - cupTime * 15.0) * cup.w * sqrt(d);
    vec2 o = vec2(cup.z * 40.0 * d + wave * 5.0, cup.z * e.x * 7.0 * d + wave * 1.6);
    vec4 coffee = texture2D(plate, (q + o) / ART);
    coffee.rgb = clamp(coffee.rgb * (1.0 + 0.35 * wave) + vec3(0.16, 0.12, 0.10) * max(0.0, wave) * d, 0.0, 1.0);
    // o café sobe de um lado e mostra a parede do outro
    float wall = smoothstep(0.80, 0.95, length(e) + e.x * cup.z * 0.9);
    coffee.rgb = mix(coffee.rgb, vec3(0.62, 0.58, 0.56), wall * clamp(abs(cup.z) * 1.6, 0.0, 0.75) * step(0.0, e.x * cup.z));
    body = mix(body, coffee, drink);
  }
  return mix(c, body, m);
}
/** Vaso: a planta inteira tomba junto, e as folhas vergam mais na ponta, cada uma no seu tempo. */
vec4 plant(vec4 c, vec2 p) {
  const vec4 box = ${vec4(POT_BOX)};
  if (abs(pot.x) + abs(pot.z) + abs(pot.w) < 0.001 || p.x > box.x + box.z + 50.0 || p.y < box.y - 30.0) return c;
  c = mix(c, cut(p, box, vec2(0.0, 515.0)), cut(p, box, vec2(270.0, 515.0)).r);
  vec2 q = spin(p, vec2(148.0 + pot.y * 58.0, 1137.0), pot.x);
  float s = clamp((1014.0 - q.y) / 165.0, 0.0, 1.1), side = (q.x - 148.0) / 110.0;
  float bend = pot.z - pot.w * 0.018 * sin(side * 4.2 + 1.0);
  q -= vec2(bend * 52.0 * pow(s, 1.45), abs(bend) * 9.0 * s * s + bend * side * 14.0 * s);
  return mix(c, crisp(plate, q / ART, ART), cut(q, box, vec2(270.0, 515.0)).r);
}
/** Tecla apertada: desce e some um pouco atrás da fileira da frente; no vão aparece a lateral da tecla de trás, em sombra. */
vec2 sunk(vec2 p, out float dark) {
  dark = 1.0;
  if (keyPress < 0.01 || p.x < keyBox.x || p.x > keyBox.z || p.y < keyBox.y || p.y > keyBox.w) return p;
  float down = 3.6 * keyPress, gap = keyBox.y + down + 0.7 - p.y, edge = min(p.x - keyBox.x, keyBox.z - p.x);
  edge = smoothstep(-0.4, 0.4, edge - mix(3.2, 0.8, clamp((p.y - keyBox.y) / 16.0, 0.0, 1.0)));
  if (gap > 0.0 && edge < 0.5) return p;
  dark = mix(1.0, mix(1.0 - 0.13 * keyPress, 1.0 - 0.42 * keyPress * smoothstep(3.6, 0.0, gap), smoothstep(-0.25, 0.25, gap)), edge);
  return vec2(p.x, gap > 0.0 ? keyBox.y - 0.6 : p.y - down);
}
/** O cursor de quem visita, dentro da tela dele, deitado na mesma perspectiva. */
float pointer(vec2 d, float grow) {
  float o = 1e4, s = 1.0;
  vec2 a = vec2(5.0, 24.0);
  for (int i = 0; i < 7; i++) {
    vec2 b = i == 0 ? vec2(0.0) : i == 1 ? vec2(0.0, 17.0) : i == 2 ? vec2(3.9, 13.4) : i == 3 ? vec2(6.6, 19.6) : i == 4 ? vec2(9.3, 18.4) : i == 5 ? vec2(6.7, 12.4) : vec2(12.2, 12.2);
    if (i > 0) {
      vec2 e = a - b, w = d - b, n = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
      o = min(o, dot(n, n));
      bvec3 k = bvec3(d.y >= b.y, d.y < a.y, e.x * w.y > e.y * w.x);
      if (all(k) || all(not(k))) s = -s;
    }
    a = b;
  }
  vec2 b = vec2(0.0), e = a - b, w = d - b, n = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
  o = min(o, dot(n, n));
  bvec3 k = bvec3(d.y >= b.y, d.y < a.y, e.x * w.y > e.y * w.x);
  if (all(k) || all(not(k))) s = -s;
  return s * sqrt(o) - grow;
}
vec4 visitor(vec4 c, vec2 p) {
  if (arrow.z < 0.01 || p.x < 1800.0 || p.x > 2280.0 || p.y < 880.0 || p.y > 1180.0) return c;
  vec3 h = flat_ * vec3(p, 1.0), g = flat_ * vec3(arrow.xy, 1.0);
  vec2 uv = h.xy / h.z;
  if (!inside(uv)) return c;
  vec2 d = (uv - g.xy / g.z) * vec2(450.0, 252.0) / 1.5;
  float soft = 0.55, line = pointer(d, 1.0), fill = pointer(d, 0.0), below = pointer(d - vec2(1.6, 2.2), 1.6);
  c.rgb *= 1.0 - 0.35 * arrow.z * (1.0 - smoothstep(-2.4, 1.6, below));
  c.rgb = mix(c.rgb, vec3(0.04), arrow.z * (1.0 - smoothstep(-soft, soft, line)));
  c.rgb = mix(c.rgb, vec3(1.0), arrow.z * (1.0 - smoothstep(-soft, soft, fill)));
  return c;
}
/** O mouse dele, nítido, com o botão afundando. */
vec4 rodent(vec4 c, vec2 p) {
  vec2 k = (p - vec2(${RODENT[0]}.0, ${RODENT[1]}.0)) / vec2(${RODENT[2]}.0, ${RODENT[3]}.0);
  if (peeled < 0.5 || !inside(k)) return c;
  const vec2 size = vec2(${LOOSE[0]}.0, ${LOOSE[1]}.0), cell = vec2(350.0, 375.0);
  vec2 at = vec2(0.0, 845.0) + clamp(k * cell, vec2(0.6), cell - 0.6);
  vec4 l = texture2D(loose, at / size);
  if (click.y > 0.01) l = mix(l, texture2D(loose, (at + vec2(click.x * 350.0, 0.0)) / size), click.y);
  return c * (1.0 - l.a) + l;
}
/** A imagem parada, com o teclado e as mãos em descanso mais nítidos. */
vec4 still0(vec2 p) {
  vec4 c = crisp(plate, p / ART, ART);
  vec2 k = (p - B.xy) / B.zw;
  if (inside(k)) { vec4 l = texture2D(board, k); c = c * (1.0 - l.a) + l; }
  return rodent(c, p);
}
/** Braço em camadas: a manga estica do cotovelo ao punho, e a mão (com a sombra dela) entra por cima. */
vec4 arm(vec4 c, vec2 p, vec4 bones, vec3 hand, vec4 box, sampler2D sheet) {
  vec2 axis = bones.zw - bones.xy;
  vec2 q = p - hand.yz * smoothstep(0.0, 1.0, dot(p - bones.xy, axis) / dot(axis, axis));
  float m = texture2D(sleeves, (q - FR.xy) / FR.zw).r;
  if (m > 0.004 && (q.x > 1200.0) == (bones.x > 1200.0)) c = c * (1.0 - m) + still0(q) * m;
  vec2 k = (p - hand.yz - box.xy) / box.zw;
  if (inside(k)) {
    vec4 l = texture2D(sheet, (vec2(mod(hand.x, T.x), floor(hand.x / T.x)) + clamp(k, 0.003, 0.997)) / T);
    c = c * (1.0 - l.a) + l;
  }
  return c;
}

/** Um quadro da boca por cima do rosto. */
vec4 lips(vec4 c, vec2 m, float n) {
  if (n < -0.5) return c;
  vec4 l = texture2D(mouth, (vec2(mod(n, ${LIPS[0]}.0), floor(n / ${LIPS[0]}.0)) + clamp(m, 0.004, 0.996)) / vec2(${LIPS[0]}.0, ${LIPS[1]}.0));
  return c * (1.0 - l.a) + l;
}
vec4 still(vec2 p) {
  vec2 k = (p - FR.xy) / FR.zw;
  if (layers > 0.5 && inside(k)) {
    float dark;
    vec4 l = texture2D(bare, (sunk(p, dark) - FR.xy) / FR.zw);
    l.rgb *= pow(vec3(dark), vec3(1.0, 0.92, 0.5));
    return arm(arm(rodent(l, p), p, AR, rightHand, HR, right), p, AL, leftHand, HL, left);
  }
  vec4 c = still0(p);
  if (p.y > B.y) return c;
  vec2 m = (p - M.xy) / M.zw;
  if (max(mood.x, mood.y) > -0.5 && inside(m)) c = mix(lips(c, m, mood.x), lips(c, m, mood.y), mood.z);
  vec2 g = (p - L.xy) / L.zw;
  if (g.x > 0.0 && g.y > 0.0 && g.x < 1.0 && g.y < 1.0) {
    vec2 at = floor(gaze), f = gaze - at;
    vec4 l = mix(mix(glance(at, g), glance(at + vec2(1.0, 0.0), g), f.x), mix(glance(at + vec2(0.0, 1.0), g), glance(at + 1.0, g), f.x), f.y);
    c = c * (1.0 - l.a) + l;
  }
  vec2 e = (p - E.xy) / E.zw;
  float lid = e.x < 0.5 ? lids.x : lids.y;
  if (lid > 0.5 && e.x > 0.0 && e.y > 0.0 && e.x < 1.0 && e.y < 1.0) {
    vec4 l = texture2D(eyes, (vec2(mod(lid - 1.0, 2.0), floor((lid - 1.0) / 2.0)) + clamp(e, 0.004, 0.996)) / 2.0);
    c = c * (1.0 - l.a) + l;
  }
  return c;
}
/** O gesto em curso por cima da imagem parada; front é quanto a mão passa na frente do cabelo. */
vec4 gesture(vec4 c, vec2 p, inout float front) {
  if (acting < 0.5) return c;
  vec2 b = (p - box.xy) / box.zw;
  // a beirada da folha fica de fora: ali a leitura pega o quadro vizinho e risca uma linha
  if (b.x < 0.006 || b.y < 0.004 || b.x > 0.994 || b.y > 0.996) return c;
  vec2 at = (cell.xy + b) * cell.zw;
  vec4 reach = clamp((texture2D(gate, at) - 0.03) / 0.94, 0.0, 1.0);
  front = veiled * reach.g;
  return mix(c, crisp(action, at, grain), reach.r);
}
/** Ele como está agora, com o braço onde o gesto o levou. */
vec4 posed(vec2 p) { float front; return gesture(still(p), p, front); }
${TUG}/** Cabelo mexido: só onde os cachos saíram do lugar, a imagem parada dá lugar a eles, por baixo da mão. */
vec4 tousled(vec4 c, vec2 p, float front) {
  if (curly < 0.5) return c;
  float a = crown.z - crest.z, co = cos(a), si = sin(a);
  vec2 q = p - crown.xy;
  q = crest.xy + vec2(co * q.x + si * q.y, co * q.y - si * q.x);
  vec2 m = (q - locks.xy) / locks.zw;
  if (!inside(m)) return c;
  const vec2 grid = vec2(${GRID[0]}.0, ${GRID[1]}.0);
  float k = smoothstep(0.02, 0.55, texture2D(field, (clamp(m * grid, vec2(0.5), grid - 0.5) + vec2(0.0, ${ROWS.hair}.0)) / vec2(${FIELD[0]}.0, ${FIELD[1]}.0)).r);
  return k < 0.004 ? c : mix(c, texture2D(mess, m), k * (1.0 - front));
}
/** Quanto um gesto dele cobre este ponto (com uma folga em volta): ali a roupa não deforma, para o braço ficar inteiro. */
float cover(vec2 p, float wide) {
  if (acting < 0.5) return 0.0;
  float most = 0.0;
  for (int i = 0; i < 9; i++) {
    float a = float(i) * 0.7854;
    vec2 b = (p + (i == 8 ? vec2(0.0) : vec2(cos(a), sin(a)) * wide) - box.xy) / box.zw;
    if (inside(b)) most += texture2D(gate, (cell.xy + clamp(b, 0.003, 0.997)) * cell.zw).r;
  }
  return smoothstep(0.0, 0.75, most / 9.0);
}
vec4 art(vec2 u) {
  if (u.y < 0.0 || u.y > 1.0 || ((u.x < 0.0 || u.x > 1.0) && u.y < 0.8)) return vec4(0.0);
  u.x = clamp(u.x, 0.001, 0.999);
  vec2 p = u * ART;
  float X = (p.x - 1200.0) / 1057.0, Z = 0.752 + (1066.0 - p.y) / 1057.0;
  float body = (1.0 - smoothstep(0.36, 0.46, abs(X))) * smoothstep(0.86, 1.0, Z);
  float breath = sin(time * 1.7);
  vec2 d = vec2(0.0055 * sin(time * 0.9) * smoothstep(0.9, 1.2, Z), 0.0034 * breath * smoothstep(0.88, 1.15, Z)) * body;
  d.x += X * 0.010 * breath * exp(-pow((Z - 1.05) / 0.10, 2.0)) * body;
  float head = smoothstep(1.135, 1.20, Z) * (1.0 - smoothstep(0.14, 0.2, abs(X)));
  float turn = 0.028 * sin(time * 0.6) + 0.010 * sin(time * 1.31) + nod;
  d += head * turn * vec2(Z - 1.15, -X);
  u -= vec2(d.x * 1057.0, -d.y * 1057.0) / ART;
  p = u * ART;
  p -= hair(p);
  float light = 1.0;
  if (stir.x > 0.004) {
    vec4 f = ${mesh(SHIRT, ROWS.shirt)} * stir.x;
    f *= 1.0 - cover(p, 15.0);
    f *= 1.0 - cover(p - f.xy * ${SHIRT.reach}.0, 5.0);
    p -= f.xy * ${SHIRT.reach}.0;
    light *= clamp(crease(f.zw * ${SLOPE.toFixed(1)}), 0.45, 1.5);
  }

  float front = 0.0;
  vec4 c = pulled(gesture(visitor(plant(mug(paper(still(p), p), p), p), p), p, front), p);
  c = tousled(c, p, front);
  return vec4(min(c.rgb * light, vec3(c.a)), c.a);
}
// No celular a mesa segue até o fim da tela: a borda de baixo da imagem se dissolve na cor da mesa.
vec4 take(vec2 u) { return art(u) * (1.0 - fade * smoothstep(0.940, 0.997, u.y)); }

void main() {
  gl_FragColor = take(view.xy + v * view.zw);
}`

const FIELD_UNIT = 11, MESS_UNIT = 13, SHEET_UNIT = 14
const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image()
  image.onload = () => resolve(image)
  image.onerror = reject
  image.src = src
})
const frameOver = () => new Promise<void>(done => requestAnimationFrame(() => done()))

export interface DeskView { x: number; y: number; width: number; height: number; /** pontos do desenho por ponto da tela, em cada lado: com 2, o navegador reduz e as bordas ficam lisas */ over: number }

/** Pisca a cada 4,7 s, às vezes duas vezes: 0 aberto, 4 fechado. */
const LIDS = [[0.022, 1], [0.045, 2], [0.07, 3], [0.13, 4], [0.165, 3], [0.2, 2], [0.24, 1]]
function lidAt(time: number) {
  const since = time % 4.7
  const again = time % 9.4 > 4.7 ? since - 0.33 : -1
  const at = again >= 0 ? again : since
  return LIDS.find(([end]) => at < end)?.[1] ?? 0
}

/** Para onde ele olha enquanto trabalha: [horizontal, vertical, segundos]. Quase sempre para quem está na página. */
const GLANCES: [number, number, number][] = [
  [0, 0, 2.6], [1, -13, 1], [0, 0, 1.9], [13, -8, 1.2], [0, 0, 2.3], [-4, -12, 0.8], [-13, -8, 1], [0, 0, 2.8], [5, 4, 0.7], [0, 0, 1.5], [2, -13, 1.1],
]
/** Usando o mouse, os olhos ficam na tela ao lado e voltam de vez em quando. */
const SCREEN: typeof GLANCES = [[14, -7, 2.2], [11, -10, 0.9], [15, -5, 1.6], [0, 0, 1.2], [14, -9, 1.9], [4, -13, 0.7]]
function glanceAt(time: number, list = GLANCES) {
  let at = time % list.reduce((sum, [, , s]) => sum + s, 0)
  const [yaw, pitch] = list.find(([, , s]) => (at -= s) < 0) ?? list[0]
  // o olho nunca fica totalmente parado: pequenos ajustes a cada meio segundo, mais ou menos
  const step = Math.floor(time * 1.7)
  return [yaw + 1.1 * Math.sin(step * 12.9), pitch + 0.7 * Math.sin(step * 7.3)]
}

/** Posição da cabeça (x, y, inclinação) na capa parada e em cada quadro das ações. */
export type HeadPath = number[][]

interface Media { action: Action; sheet: Picture; gate: Picture; grain: number[] }
const LOOKS = [0, 0.4, 1, 2, 3, 4.5, 6, 8, 11, 15]
const CHEST = [1200, 880]

interface Run { play: Action['play']; since: number; speed: number; cue: number; onCue?: () => void; done: () => void }

export interface Desk {
  /** Falso quando não há placa de vídeo: fica só a imagem parada. */
  live: boolean
  /** Todas as imagens dele estão na placa de vídeo. Enquanto não estiverem, quem aparece é a imagem parada. */
  readonly whole: boolean
  /** Voltaram à página: confere se a placa de vídeo ainda tem as imagens e, se não tiver, manda de novo. */
  check(): void
  render(view: DeskView, time: number, tall?: boolean, watch?: { x: number; y: number } | null): void
  perform(action: Action, ready: Promise<unknown>): Promise<void>
  browse(action: Action, ready: Promise<unknown>, mix?: number, alone?: number): Promise<void>
  prepare(action: Action): void
  tap(action: Action, onTouch: () => void, patience?: number): Promise<void>
  readonly touch: Play | null
  busy(zone: Zone): boolean
}

export async function createDesk(
  canvas: HTMLCanvasElement,
  sources: { zones: string; loose: string; curls: string; strands: () => Promise<Strands>; groom?: Action; plate: string; board: string; left: string; right: string; bare: string; sleeves: string; eyes: string; mouth: string; look: string; head: number[] },
  cancelled = () => false,
): Promise<Desk | null> {
  // primeiro a página mostra a imagem parada; só depois a placa de vídeo entra em cena
  await frameOver()
  await pause(0)
  if (cancelled()) return null
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
  /** Sem placa de vídeo fica só a imagem parada. */
  const flat: Desk = {
    live: false,
    whole: false,
    check() {},
    render() {},
    perform: () => new Promise<void>(() => {}),
    browse: () => new Promise<void>(() => {}),
    prepare() {},
    tap: async (...[, onTouch]: [Action, () => void, number?]) => onTouch(),
    touch: null,
    busy: () => true,
  }
  if (!gl) return flat
  const basics = [[0, sources.plate], [1, sources.board], [2, sources.eyes], [5, sources.mouth], [6, sources.look]] as const
  let main = build(gl, VERTEX, FRAGMENT, ['a'])
  const [first, fits] = await Promise.all([Promise.all(basics.map(([, src]) => picture(src))), settle(gl, main)])
  if (cancelled()) return null
  if (!fits) return flat

  const uniforms: Record<string, WebGLUniformLocation | null> = {}
  const textures: WebGLTexture[] = []
  // Ação carregada na placa de vídeo (uma por vez, para não pesar no celular) e o quadro atual dela.
  let staged: Media | null = null
  let frame = -1
  // As camadas das mãos (duas folhas, fundo e mangas) chegam depois da primeira imagem; até lá elas descansam no teclado.
  const arms = [sources.left, sources.right, sources.bare, sources.sleeves]
  let hands = false
  // O que se mexe com o toque também chega depois.
  let play: Play | null = null
  let pieces = false
  let curls: Picture | null = null
  let pass: HairPass | null = null

  /** Tamanho do que já chegou em cada lugar da placa. */
  const filled = new Map<number, number[]>()
  const intact = (unit: number) => { const [w, h] = filled.get(unit)!; return arrived(gl, textures[unit], w, h) }
  /** Manda a imagem para a placa e confere se chegou; se não, tenta por uma cópia já desenhada. */
  const upload = (unit: number, image: Picture) => {
    const [width, height] = sizeOf(image)
    filled.set(unit, [width, height])
    if (send(unit, image)) return true
    const copy = document.createElement('canvas')
    copy.width = width
    copy.height = height
    copy.getContext('2d')?.drawImage(image, 0, 0)
    const done = send(unit, copy)
    copy.width = copy.height = 0
    if (!done) filled.delete(unit)
    return done
  }
  const send = (unit: number, image: Picture | HTMLCanvasElement) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, textures[unit])
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    return intact(unit)
  }
  /** Volta ao desenho principal depois de desenhar os cachos. */
  let home = () => {}
  /** Prepara o desenho dos cachos soltos, quando a folha deles já chegou. */
  const comb = () => {
    if (!curls || !play?.hair) return
    if (!upload(SHEET_UNIT, curls)) return
    pass = new HairPass(gl, play.hair, { unit: MESS_UNIT, texture: textures[MESS_UNIT] }, CURL)
    home()
  }
  const setup = () => {
    const program = main
    gl.useProgram(program)
    const triangle = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, triangle)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    for (const name of ['view', 'time', 'lids', 'leftHand', 'rightHand', 'layers', 'grain', 'fine', 'fade', 'box', 'cell', 'acting', 'mood', 'gaze', 'sway', 'crown', 'stir', 'slide', 'cup', 'cupTime', 'pot', 'keyBox', 'keyPress', 'flat_', 'arrow', 'curly', 'locks', 'nod', 'crest', 'veiled', 'peeled', 'click', 'tug', 'tugAt', 'tugIn', 'tugTie', 'tugCuff']) uniforms[name] = gl.getUniformLocation(program, name)
    ;['plate', 'board', 'eyes', 'action', 'gate', 'mouth', 'look', 'left', 'right', 'bare', 'sleeves', 'field', 'loose', 'mess'].forEach((name, unit) => {
      textures[unit] = gl.createTexture()!
      gl.uniform1i(gl.getUniformLocation(program, name), unit)
    })
    gl.activeTexture(gl.TEXTURE0 + FIELD_UNIT)
    gl.bindTexture(gl.TEXTURE_2D, textures[FIELD_UNIT])
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, FIELD[0], FIELD[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(FIELD[0] * FIELD[1] * 4).fill(128))
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    textures[SHEET_UNIT] = gl.createTexture()!
    home = () => {
      gl.useProgram(program)
      gl.bindBuffer(gl.ARRAY_BUFFER, triangle)
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    }
    gl.uniformMatrix3fv(uniforms.flat_, false, SCREEN_MAP)
  }
  /**
   * Uma imagem por quadro da tela, para a animação não engasgar; depois de entregue, a cópia da memória é solta. A que
   * não chega é aberta de novo e reenviada; falso se nem assim.
   */
  const deliver = async (list: (readonly [number, string])[], opened?: Picture[]) => {
    const images = opened ?? await Promise.all(list.map(([, src]) => picture(src)))
    let all = true
    for (let i = 0; i < images.length; i++) {
      if (cancelled()) return false
      let done = upload(list[i][0], images[i])
      discard(images[i])
      for (let wait = 150; !done && wait < 2000 && !gl.isContextLost(); wait *= 3) {
        await pause(wait)
        const again = await picture(list[i][1])
        if (cancelled()) return false
        done = upload(list[i][0], again)
        discard(again)
      }
      all &&= done
      if (!opened) await frameOver()
    }
    return all
  }
  const fetchHands = async () => { hands = await deliver(arms.map((src, i) => [7 + i, src])) }
  const fetchPieces = async () => { pieces = await deliver([[FIELD_UNIT + 1, sources.loose]]) }
  const fetchCurls = async () => {
    curls = await picture(sources.curls)
    if (!cancelled()) comb()
    discard(curls)
    curls = null
  }
  setup()
  // sem a imagem principal na placa ele apareceria preto: melhor ficar com a imagem parada
  if (!await deliver([...basics], first)) return cancelled() ? null : flat
  let whole = true
  const knit = (at: Patch, row: number, bytes: Uint8Array) => {
    gl.activeTexture(gl.TEXTURE0 + FIELD_UNIT)
    gl.bindTexture(gl.TEXTURE_2D, textures[FIELD_UNIT])
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, at.cols, at.rows, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
  }
  /** Com o braço fora do lugar, olha o que está desenhado em volta do dedo; nulo onde vale o contorno de sempre. */
  let scope: { target: WebGLFramebuffer; bytes: Uint8Array } | null = null
  let felt: { when: number; found: Felt | null } = { when: 0, found: null }
  const feel = (x: number, y: number, quick: boolean) => {
    if (frame < 0 || !staged || gl.isContextLost()) return null
    const [x0, y0, w, h] = staged.action.box
    if (x < x0 - 50 || y < y0 - 50 || x > x0 + w + 50 || y > y0 + h + 50) return null
    if (quick && performance.now() - felt.when < 90) return felt.found
    const { size, span } = FEEL
    gl.activeTexture(gl.TEXTURE0 + SHEET_UNIT + 1)
    if (!scope) {
      const texture = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      scope = { target: gl.createFramebuffer()!, bytes: new Uint8Array(size * size * 4) }
      gl.bindFramebuffer(gl.FRAMEBUFFER, scope.target)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, scope.target)
    gl.viewport(0, 0, size, size)
    gl.uniform4f(uniforms.view, (x - span / 2) / ART.width, (y - span / 2) / ART.height, span / ART.width, span / ART.height)
    gl.uniform1f(uniforms.time, 0)
    gl.uniform1f(uniforms.nod, 0)
    gl.uniform4f(uniforms.tug, 0, 0, 0, 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, scope.bytes)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    felt = { when: performance.now(), found: feelEdge(scope.bytes, x, y) }
    return felt.found
  }

  // o resto chega em ordem de uso, com ele já na tela: mãos, peças soltas e cachos
  ;(async () => {
    await fetchHands()
    const [zones] = await Promise.all([load(sources.zones), fetchPieces()])
    if (cancelled()) return
    play = new Play(zones)
    play.feel = feel
    const [strands] = await Promise.all([sources.strands(), pause(400)])
    play.hair = new Hair(strands)
    await fetchCurls()
  })().catch(() => {})
  /** Refaz tudo na placa. Até a parte principal chegar, quem aparece é a imagem parada; depois de três falhas, fica nela. */
  let reviving = 0, failures = 0
  const revive = async () => {
    const turn = ++reviving
    const old = () => cancelled() || turn !== reviving
    const again = staged
    whole = hands = pieces = false
    pass = null
    scope = null
    staged = null
    filled.clear()
    textures.forEach(texture => gl.deleteTexture(texture))
    main = build(gl, VERTEX, FRAGMENT, ['a'])
    if (!await settle(gl, main) || old()) return
    setup()
    if (!await deliver([...basics]) || old()) return
    if (again && await deliver([[3, again.action.sheet], [4, again.action.gate]]) && !old()) staged ??= again
    if (old()) return
    whole = true
    since = clock
    looked = 0
    await fetchHands()
    await fetchPieces()
    if (play?.hair && !old()) await fetchCurls()
  }
  const failed = () => { whole = false; if (++failures <= 3) revive().catch(() => {}) }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); reviving++; whole = hands = pieces = false; pass = null; scope = null })
  canvas.addEventListener('webglcontextrestored', () => { forget(gl); revive().catch(() => {}) })
  /** Quando conferir o que saiu na tela, em segundos: no primeiro quadro e enquanto o resto da página se prepara. */
  let since = 0, looked = 0, look = false
  /** O peito da camisa está sempre à vista; vazio ou preto ali, a placa falhou. */
  const shown = (view: DeskView) => {
    const x = (CHEST[0] / ART.width - view.x) / view.width, y = (CHEST[1] / ART.height - view.y) / view.height
    const dot = new Uint8Array(4)
    gl.readPixels(Math.round(x * canvas.width), Math.round((1 - y) * canvas.height), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot)
    return dot[3] > 200 && Math.max(dot[0], dot[1], dot[2]) > 12
  }

  const media = new Map<Action, Promise<Media>>()
  const fetchMedia = async (action: Action): Promise<Media> => {
    const [sheet, gate] = await Promise.all([picture(action.sheet), picture(action.gate)])
    return { action, sheet, gate, grain: sizeOf(sheet) }
  }
  const prepare = (action: Action) => { if (!media.has(action)) media.set(action, fetchMedia(action)) }
  /** Ação da rotina terminada: já está na placa, e a cópia da memória pode ir embora. */
  const drop = (done: Media) => {
    if (media.has(done.action)) return
    discard(done.sheet)
    discard(done.gate)
  }
  /** Falso quando as imagens da ação não chegam à placa: aí ele não faz o gesto. */
  const stage = (next: Media) => {
    if (staged === next) return true
    staged = upload(3, next.sheet) && upload(4, next.gate) ? next : null
    look = true
    return !!staged
  }

  // Quem sorteia as teclas: descansa antes e durante uma ação e recomeça quando ela devolve as mãos.
  const typist = new Typist()
  const mouse = new MouseHand()
  let poses: Pose[] = []
  let clock = 0
  /** Tempo que o braço passou parado no mouse porque alguém segurava a camisa. */
  let halted = 0
  let run: Run | null = null
  /** Usando o mouse: até `solo` a outra mão digita; depois descansa, e em `end` ele volta ao teclado. */
  let errand: { solo: number; end: number; done: () => void } | null = null
  /** Próxima ação da rotina, já na placa, esperando as mãos voltarem ao descanso (para o mouse, só a direita). */
  let next: { media: Media; mouse: boolean; begin: () => void } | null = null
  let tapping = false
  /** Avisa o clique de que os dedos já soltaram as teclas. */
  let settled: (() => void) | undefined
  const mouthing = new Mouth()
  let nod = 0
  let supple = 1
  const gaze = { yaw: 0, pitch: 0 }
  // O cabelo chega um pouco depois da cabeça e volta como uma mola.
  const lag = { x: sources.head[0], y: sources.head[1], vx: 0, vy: 0 }

  const start = (action: Action, cue = -1, onCue?: () => void) => new Promise<void>(done => {
    if (action.grin) mouthing.cheer(clock, action.play.reduce((sum, [, ms]) => sum + ms, 0) / 1000 - 0.3, action.grin)
    run = { play: action.play, since: clock, speed: 1, cue, onCue, done }
  })
  /** Encurta a ação em curso: vai para o trecho de volta que passa pelo quadro atual, mais rápido. */
  const hurry = () => {
    if (!run) return
    let back = run.play.length - 1
    while (back > 0 && run.play[back][0] !== frame) back--
    run.speed = 3.2
    run.since = clock - run.play.slice(0, back).reduce((sum, [, ms]) => sum + ms, 0) / 1000 / run.speed
  }

  /** Desarrumaram o cabelo dele: larga o teclado e ajeita com a mão. */
  const groom = async (action: Action) => {
    prepare(action)
    const loaded = await media.get(action)!.catch(() => null)
    if (!loaded || tapping || run) return
    tapping = true
    await free()
    if (stage(loaded)) await start(action)
    else sources.groom = undefined // ajeita sozinho, sem a mão
    if (next) stage(next.media)
    tapping = false
  }
  /** Larga o que estiver fazendo e volta com as mãos ao descanso. */
  const free = async () => {
    if (run) {
      const { done } = run
      const over = new Promise<void>(resolve => { run!.done = () => { done(); resolve() } })
      hurry()
      await over
    }
    typist.rest(true)
    if (errand) {
      const { done } = errand
      const over = new Promise<void>(resolve => { errand!.done = () => { done(); resolve() } })
      mouse.leave(clock - halted, 2.6)
      await over
    }
    if (!typist.idle) await new Promise<void>(over => { settled = over })
  }

  return {
    live: true,
    get whole() { return whole && !gl.isContextLost() },
    check() { if (whole && !gl.isContextLost() && ![...filled.keys()].every(intact)) failed() },
    /** `watch`: ponto da arte que ele acompanha com os olhos (o cursor), quando houver. */
    render(view: DeskView, time: number, tall = false, watch: { x: number; y: number } | null = null) {
      const dt = Math.min(0.1, Math.max(0, time - clock))
      clock = time
      if (!run) {
        frame = -1
        if (errand) {
          if (play?.tug.hold) halted += dt // seguraram a camisa: o braço espera soltar
          const now = time - halted
          if (now < errand.solo && !tapping) typist.solo()
          else typist.rest(tapping)
          if (now >= errand.end) mouse.leave(now)
          frame = mouse.at(now)
          if (frame < 0) { const { done } = errand; errand = null; done() }
        } else if (next && !tapping) {
          if (next.mouse) typist.solo()
          else typist.rest()
        } else if (!tapping) typist.resume(time)
        if (hands) poses = typist.at(time)
        // A ação parte das mãos em descanso: espera o último toque terminar.
        if (typist.idle && settled) { settled(); settled = undefined }
        if (next && !tapping && !errand && !play?.hair?.messy && !play?.tug.hold && (next.mouse ? typist.rightFree : typist.idle)) { const { begin } = next; next = null; begin() }
      }
      if (run) {
        let left = (time - run.since) * 1000 * run.speed
        const at = run.play.findIndex(([, ms]) => (left -= ms) < 0)
        frame = at < 0 ? -1 : run.play[at][0]
        if (run.onCue && (at < 0 || at >= run.cue)) { run.onCue(); run.onCue = undefined }
        if (at < 0) { const { done } = run; run = null; done() }
      }
      if (play) {
        play.update(time, dt)
        if (play.shirt.update(dt)) knit(SHIRT, ROWS.shirt, play.shirt.bytes)
        const { hair } = play, fingers = run && staged?.action.comb
        if (hair?.on) {
          if (fingers) { const at = fingers[frame]; if (at) hair.comb(dt, 9, at[0], at[1]); hair.comb(dt, at ? 0.9 : 0.2) }
          else if (run) hair.comb(dt, 12) // precisou largar tudo: não dá tempo de se pentear
          else if (hair.messy && time - play.ruffled > 1.2 && !tapping) {
            if (sources.groom && hair.mess > 0.02) groom(sources.groom)
            else hair.comb(dt, 1.1)
          }
          if (hair.update(dt)) knit({ ...SHIRT, cols: GRID[0], rows: GRID[1] }, ROWS.hair, hair.mask)
          if (hair.on && pass?.ready) pass.draw(hair, SHEET_UNIT, home)
        }
        if (play.paper.update(dt)) knit(MAP, ROWS.map, play.paper.bytes)
      }
      if (play?.winked) mouthing.cheer(time, 0.4, 'side')
      const lips = mouthing.update(time, dt)
      // nos gestos em que o rosto não sai do lugar, ele continua olhando, piscando e sorrindo
      const alive = !run || !!staged?.action.alive
      nod += ((run ? staged?.action.tilt ?? 0 : 0) - nod) * Math.min(1, dt * 3.2)

      const still = sources.head
      const pose = frame >= 0 ? staged?.action.head?.[frame] ?? still : still
      const angle = (px: number, reach: number) => Math.atan2(px / 1057, reach) * 57.3
      const [yaw, pitch] = run || tapping ? [0, 0] : watch ? [angle(watch.x - still[0], 0.75), -angle(watch.y - still[1], 0.75)] : glanceAt(time, errand ? SCREEN : undefined)
      const jump = 1 - Math.exp(-dt * (watch ? 16 : 42)) // olhada rápida, como a de verdade
      gaze.yaw += (Math.max(-YAW, Math.min(YAW, yaw)) - gaze.yaw) * jump
      gaze.pitch += (Math.max(-DOWN, Math.min(UP, pitch)) - gaze.pitch) * jump
      for (let left = dt; left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        lag.vx += ((pose[0] - lag.x) * 210 - lag.vx * 13) * h
        lag.vy += ((pose[1] - lag.y) * 210 - lag.vy * 13) * h
        lag.x += lag.vx * h
        lag.y += lag.vy * h
      }
      const swing = (v: number) => 6 * Math.tanh(v / 12)

      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform4f(uniforms.view, view.x, view.y, view.width, view.height)
      gl.uniform1f(uniforms.time, time)
      gl.uniform1f(uniforms.layers, hands && poses.length ? 1 : 0)
      if (poses.length) {
        const [l, r] = poses
        gl.uniform3f(uniforms.leftHand, l.frame, l.x, l.y)
        gl.uniform3f(uniforms.rightHand, r.frame, r.x, r.y)
      }
      gl.uniform1f(uniforms.fine, (view.width / canvas.width) * ART.width * view.over < 0.85 ? 1 : 0)
      gl.uniform1f(uniforms.fade, tall ? 1 : 0)
      gl.uniform3f(uniforms.mood, lips[0], lips[1], lips[2])
      gl.uniform1f(uniforms.nod, nod)
      gl.uniform2f(uniforms.gaze, (gaze.yaw + YAW) / 2.5, gaze.pitch >= 0 ? 2 - gaze.pitch / 3 : 2 - gaze.pitch / 3.5)
      gl.uniform2f(uniforms.sway, swing(lag.x - pose[0]), swing(lag.y - pose[1]))
      gl.uniform3f(uniforms.crown, pose[0], pose[1], pose[2])
      gl.uniform1f(uniforms.acting, frame >= 0 && staged ? 1 : 0)
      if (frame >= 0 && staged) {
        const { box, cols, rows } = staged.action
        gl.uniform4f(uniforms.box, box[0], box[1], box[2], box[3])
        gl.uniform4f(uniforms.cell, frame % cols, Math.floor(frame / cols), 1 / cols, 1 / rows)
        gl.uniform2f(uniforms.grain, staged.grain[0], staged.grain[1])
      }
      const lid = alive && time > 1 ? lidAt(time) : 0
      const [one, other] = play && alive ? play.lids() : [0, 0]
      gl.uniform2f(uniforms.lids, Math.max(lid, one), Math.max(lid, other))
      // com o braço na frente do corpo, a camisa desamassa e espera o gesto acabar
      supple += ((run ? 0 : 1) - supple) * Math.min(1, dt * (run ? 14 : 5))
      gl.uniform3f(uniforms.stir, play?.shirt.awake ? supple : 0, 0, play?.paper.awake ? 1 : 0)
      const hair = play?.hair
      gl.uniform1f(uniforms.curly, hair?.on && pass?.ready ? 1 : 0)
      if (hair) gl.uniform4f(uniforms.locks, hair.box[0], hair.box[1], hair.box[2], hair.box[3])
      gl.uniform3f(uniforms.crest, still[0], still[1], still[2])
      gl.uniform1f(uniforms.peeled, pieces ? 1 : 0)
      gl.uniform1f(uniforms.veiled, run && staged?.action.comb ? 1 : 0)
      const hold = play?.tug.hold, [dx, dy] = play?.tug.shown ?? [0, 0]
      gl.uniform4f(uniforms.tug, hold?.x ?? 0, hold?.y ?? 0, hold ? dx * supple : 0, hold ? dy * supple : 0)
      if (hold) {
        const { tie, cuff } = play!.tug
        gl.uniform1f(uniforms.tugTie, tie)
        gl.uniform4f(uniforms.tugCuff, cuff[0], cuff[1], cuff[2], cuff[3])
        gl.uniform4f(uniforms.tugAt, hold.nx, hold.ny, hold.wide, hold.deep)
        gl.uniform4f(uniforms.tugIn, hold.into[0], hold.into[1], hold.into[2], hold.into[3])
      }
      if (play) {
        const { paper: { slide }, mug, pot, leaf, key, cursor } = play
        gl.uniform3f(uniforms.slide, slide.x, slide.y, slide.turn)
        gl.uniform4f(uniforms.cup, mug.tilt, mug.side, mug.slosh, mug.awake ? Math.max(0.002, mug.wave) : 0)
        gl.uniform1f(uniforms.cupTime, mug.time)
        gl.uniform4f(uniforms.pot, pot.tilt, pot.side, leaf.bend, leaf.speed)
        gl.uniform1f(uniforms.keyPress, key.press)
        gl.uniform2f(uniforms.click, play.click.side, play.click.press)
        if (key.at >= 0) { const [x0, y0, x1, y1] = Play.keyBox(key.at); gl.uniform4f(uniforms.keyBox, x0, y0, x1, y1) }
        gl.uniform3f(uniforms.arrow, cursor?.x ?? 0, cursor?.y ?? 0, cursor ? 1 : 0)
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      if (whole && (look || time - since >= LOOKS[looked]) && !gl.isContextLost()) {
        while (time - since >= LOOKS[looked]) looked++
        look = false
        if (!shown(view)) failed()
      }
    },
    /** Tudo que responde ao dedo ou ao cursor; nulo até as peças chegarem. `busy`: a peça está na mão dele. */
    get touch() { return play },
    busy(zone: Zone) {
      const box = run && staged?.action.box
      if (zone === 'mouse') return !!errand || !!box
      if (zone === 'caneca' || zone.startsWith('mao') || zone.startsWith('olho') || zone === 'cabelo' || zone === 'camisa') return !!box
      return false
    },
    /** Carrega a ação, espera a hora de `ready` e a executa na próxima passagem da digitação pela pose inicial. */
    async perform(action: Action, ready: Promise<unknown>) {
      const loaded = await fetchMedia(action)
      if (!run && !tapping) stage(loaded)
      await ready
      await new Promise<void>(begin => { next = { media: loaded, mouse: false, begin } })
      if (stage(loaded)) await start(action)
      drop(loaded)
    },
    /** Vai ao mouse: `mix` segundos com a outra mão digitando, depois `alone` segundos só no mouse. */
    async browse(action: Action, ready: Promise<unknown>, mix = 5.5, alone = 6) {
      const loaded = await fetchMedia(action)
      if (!run && !tapping) stage(loaded)
      await ready
      await new Promise<void>(begin => { next = { media: loaded, mouse: true, begin } })
      if (stage(loaded)) await new Promise<void>(done => {
        const now = clock - halted
        errand = { solo: now + mix, end: now + mix + alone, done }
        mouse.start(now)
      })
      drop(loaded)
    },
    /** Deixa a ação carregada para responder na hora. */
    prepare,
    /** Responde a um clique: larga o que estiver fazendo, estica o braço e chama `onTouch` quando o dedo encosta. `patience`: quanto esperar pela imagem, em ms. */
    async tap(action: Action, onTouch: () => void, patience = 250) {
      prepare(action)
      const loaded = await Promise.race([media.get(action)!.catch(() => null), new Promise<null>(late => setTimeout(late, patience, null))])
      if (!loaded || tapping) return onTouch()
      tapping = true
      await free()
      if (stage(loaded)) await start(action, action.play.findIndex(([n]) => n === 7), onTouch)
      else onTouch()
      if (next) stage(next.media)
      tapping = false
    },
  }
}
