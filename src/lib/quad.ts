type Point = [number, number]

/** Matriz que encaixa um retângulo de `w` por `h` nos quatro cantos dados (em cima à esquerda, sentido horário). */
export function fitQuad(w: number, h: number, corners: Point[]) {
  const from: Point[] = [[0, 0], [w, 0], [w, h], [0, h]]
  const rows: number[][] = []
  from.forEach(([x, y], i) => {
    const [u, v] = corners[i]
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v])
  })
  for (let c = 0; c < 8; c++) {
    let best = c
    for (let r = c + 1; r < 8; r++) if (Math.abs(rows[r][c]) > Math.abs(rows[best][c])) best = r
    ;[rows[c], rows[best]] = [rows[best], rows[c]]
    for (let r = 0; r < 8; r++) {
      if (r === c) continue
      const k = rows[r][c] / rows[c][c]
      for (let j = c; j < 9; j++) rows[r][j] -= k * rows[c][j]
    }
  }
  const [a, b, c, d, e, f, g, i] = rows.map((row, n) => row[8] / row[n])
  return {
    css: `matrix3d(${[a, d, 0, g, b, e, 0, i, 0, 0, 1, 0, c, f, 0, 1].map(n => +n.toFixed(8)).join(',')})`,
    at: (x: number, y: number): Point => { const k = g * x + i * y + 1; return [(a * x + b * y + c) / k, (d * x + e * y + f) / k] },
  }
}
