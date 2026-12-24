/* The small maths of the effects: clamps, segments of the timeline, easings and colour mixes. */
export const rnd = Math.random
export const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
/** The share of the stretch from `a` to `b` that `p` has covered, 0 before and 1 after. */
export const seg = (p: number, a: number, b: number) => cl((p - a) / (b - a))
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
export const outCubic = (x: number) => 1 - (1 - x) ** 3
export const inCubic = (x: number) => x ** 3
export const inQuad = (x: number) => x * x
export const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
export const outBack = (x: number) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2
/** A damped swing: 1 at the start, then `turns` turns that die out. */
export const swing = (p: number, turns: number, damp: number) => Math.exp(-damp * p) * Math.cos(p * turns * 2 * Math.PI)
export const shade = (c: string, k: number) => `color-mix(in srgb, ${c} ${Math.round((1 - k) * 100)}%, #000)`
export const tintUp = (c: string, k: number) => `color-mix(in srgb, ${c} ${Math.round((1 - k) * 100)}%, #fff)`
