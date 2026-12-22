/** The 21 landmarks of a made-up hand around (cx, cy), `curl` from 0 (open) to 1 (fist). */
export function handPoints(cx: number, cy: number, s: number, curl: number) {
  const pts = [{ x: cx, y: cy }]
  for (let i = 1; i <= 4; i++) pts.push({ x: cx - s * (0.2 + i * 0.13), y: cy - s * (0.1 + i * 0.14) })
  ;[-0.18, -0.05, 0.08, 0.2].forEach((base, k) => {
    for (let j = 0; j < 4; j++) {
      pts.push({ x: cx + s * base * (1.6 + j * 0.25), y: cy - s * (0.6 + j * 0.24 * [0.95, 1.05, 0.98, 0.8][k]!) + s * curl * j * j * 0.1 })
    }
  })
  return pts
}
