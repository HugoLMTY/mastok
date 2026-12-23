/*
 * A drawn hand for `?air=hands`: 21 points like MediaPipe's, in the L of the viewfinder (thumb and index out), the index
 * lowered (`Ldown`) or two fingers out (`L2`). `teardownHand` and `aiming` are ported from gesture-os's
 * test/hands-fixtures.ts.
 */
export interface Pt { x: number; y: number; z?: number }
export type HandPose = 'L' | 'L2' | 'Ldown'

/** A right hand, palm to the camera: the wrist below, the palm 0.1 high, centred on (cx, cy) in image shares. */
export function teardownHand(cx: number, cy: number, pose: HandPose): Pt[] {
  const P: Pt[] = Array.from({ length: 21 }, () => ({ x: cx, y: cy }))
  P[0] = { x: cx, y: cy + 0.1 }
  const cols = [cx - 0.03, cx, cx + 0.03, cx + 0.06]
  cols.forEach((x, f) => {
    const base = 5 + f * 4
    P[base] = { x, y: cy }
    const out = (pose === 'L' && f === 0) || (pose === 'L2' && f < 2)
    P[base + 1] = { x, y: out ? cy - 0.04 : cy - 0.03 }
    P[base + 2] = { x, y: out ? cy - 0.07 : cy - 0.01 }
    P[base + 3] = { x, y: out ? cy - 0.09 : cy + 0.02 }
  })
  for (const i of [1, 2, 3]) P[i] = { x: cx - 0.05, y: cy + 0.05 }
  // the thumb out to the side
  P[4] = { x: cx - 0.12, y: cy + 0.02 }
  return P
}

/** The hand tipped towards the camera (the screen) about its wrist, then `yaw` degrees to the image's right and `pitch` down. */
export function aiming(P: Pt[], yaw = 0, pitch = 0): Pt[] {
  const w = P[0]!
  const a = ((90 + pitch) * Math.PI) / 180
  const b = (yaw * Math.PI) / 180
  return P.map((q) => {
    const x = q.x - w.x
    const y = q.y - w.y
    const z = q.z ?? 0
    const y1 = y * Math.cos(a) - z * Math.sin(a)
    const z1 = y * Math.sin(a) + z * Math.cos(a)
    return { x: w.x + x * Math.cos(b) - z1 * Math.sin(b), y: w.y + y1, z: x * Math.sin(b) + z1 * Math.cos(b) }
  })
}
