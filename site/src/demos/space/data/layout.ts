import type { SpacePage } from 'gesture-os/space'

const GAP = 14
/** Room for the page's controls under the windows. */
const BAND = 62
/** Three columns: their width, then the windows of each with their share of the height. */
const COLUMNS: [width: number, windows: [app: string, height: number][]][] = [
  [0.29, [['weather', 0.47], ['tasks', 0.53]]],
  [0.44, [['energy', 0.56], ['gallery', 0.44]]],
  [0.27, [['music', 0.62], ['timer', 0.38]]],
]

/**
 * The page for a view of this size, in px. A phone shows one window at a time (the last one, here the weather) and has its
 * drawer, so it gets no controls and the rectangles do not matter there.
 */
export function startPage(width: number, height: number, phone = false): SpacePage {
  const elements: object[] = []
  const inner = width - GAP * 4
  const tall = height - BAND - GAP * 2
  let x = GAP
  for (const [share, windows] of COLUMNS) {
    let y = GAP
    for (const [app, part] of windows) {
      const h = Math.round(part * tall)
      elements.push({ id: app, kind: 'window', app, width: Math.round(share * inner), height: h, at: { to: 'page', corner: 'top-left', x: Math.round(x), y } })
      y += h + GAP
    }
    x += share * inner + GAP
  }
  if (phone) return { v: 1, elements: [...elements.slice(1), elements[0]] } as unknown as SpacePage
  const control = (name: string, corner: string, dx: number) => ({ id: name, kind: 'control', control: name, width: null, height: null, at: { to: 'view', corner, x: dx, y: 8 } })
  elements.push(control('windows', 'bottom-left', GAP), control('add', 'bottom-left', GAP + 200), control('layout', 'bottom-right', GAP))
  return { v: 1, elements } as unknown as SpacePage
}
