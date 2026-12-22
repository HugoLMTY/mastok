/** A made-up garden studio as boxes, and the few lines needed to draw it in 3D with SVG polygons. */
export type Part = 'floor' | 'furniture' | 'walls' | 'roof'
export interface Box { part: Part; x: number; y: number; z: number; w: number; d: number; h: number; tone: string }

const tone = (colour: string, share: number) => `color-mix(in srgb, ${colour} ${share}%, var(--card))`
const WALL = tone('var(--foreground)', 16)
const WOOD = tone('var(--chart-4)', 75)
const SOFT = tone('var(--chart-3)', 62)
const ROOF = 'var(--primary)'
const GLASS = tone('var(--ring)', 70)

const box = (part: Part, x: number, y: number, z: number, w: number, d: number, h: number, t: string): Box => ({ part, x, y, z, w, d, h, tone: t })
// Walls are cut in short pieces so that the painter's sort stays right.
const run = (x: number, y: number, z: number, length: number, axis: 'x' | 'y', h: number, t = WALL) =>
  Array.from({ length: Math.round(length) }, (_, i) =>
    axis === 'x' ? box('walls', x + i, y, z, 1, 0.2, h, t) : box('walls', x, y + i, z, 0.2, 1, h, t))

export const boxes: Box[] = [
  box('floor', -4.4, -3.4, -0.35, 8.8, 6.8, 0.35, tone('var(--foreground)', 8)),
  box('floor', -3.6, -2.6, 0, 3.2, 2.4, 0.04, tone('var(--chart-3)', 30)),
  ...run(-4, 2.8, 0, 8, 'x', 2.2),
  ...run(-4, -3, 0, 6, 'y', 2.2),
  ...run(3.8, -3, 0, 6, 'y', 0.7),
  ...run(-4, -3, 0, 3, 'x', 0.7),
  ...run(1, -3, 0, 3, 'x', 0.7),
  // desk, stool, shelves, sofa, plant
  box('furniture', 0.6, 1.5, 0.8, 2.6, 1.1, 0.12, WOOD),
  box('furniture', 0.7, 1.6, 0, 0.12, 0.9, 0.8, WOOD),
  box('furniture', 2.98, 1.6, 0, 0.12, 0.9, 0.8, WOOD),
  box('furniture', 1.3, 2.1, 0.92, 1, 0.08, 0.7, tone('var(--foreground)', 70)),
  box('furniture', 1.5, 0.5, 0, 0.7, 0.7, 0.55, SOFT),
  box('furniture', -3.7, 2.2, 0, 2.4, 0.5, 1.6, WOOD),
  box('furniture', -3.6, -2.3, 0, 1, 2.2, 0.5, SOFT),
  box('furniture', -3.6, -2.3, 0.5, 0.3, 2.2, 0.6, SOFT),
  box('furniture', -2, -1.6, 0, 1.1, 1.1, 0.45, WOOD),
  box('furniture', 2.6, -2.4, 0, 0.6, 0.6, 0.6, WOOD),
  box('furniture', 2.45, -2.55, 0.6, 0.9, 0.9, 0.9, tone('var(--chart-3)', 85)),
  box('roof', -4.3, -3.3, 2.2, 8.6, 6.6, 0.25, ROOF),
  box('roof', -2.6, -1.4, 2.45, 2, 1.6, 0.16, GLASS),
  box('roof', 1.2, 0.2, 2.45, 1.4, 1.4, 0.16, GLASS),
]

/** How far each part lifts when fully exploded. */
export const LIFT: Record<Part, number> = { floor: 0, furniture: 0.5, walls: 0, roof: 2.4 }
