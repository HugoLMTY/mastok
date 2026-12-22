/*
 * The layout of the cards of MHomeOverview. Framework-free: numbers only, so it is tested without a DOM.
 *
 * Every card is the page at the shape of the view (`aspect` = width / height), with a bar for its name under it. The cards sit on a
 * grid that is centred and kept whole in the view when it fits; when it does not (more pages than room for cards of at least
 * `minCard` px), the columns are the most that keep that width and the sheet is taller than the view, which scrolls.
 */

export interface OverviewLayoutInput {
  /** The box of the view, in px. */
  width: number
  height: number
  /** How many cards, the one that adds a page included. */
  count: number
  /** Width / height of the view the cards show. */
  aspect: number
  /** Room kept at the top for the toolbar. */
  top: number
  /** The bar under each card (its name, its buttons). */
  bar: number
  gap: number
  pad: number
  /** The narrowest a card may be before the sheet scrolls. Default 160. */
  minCard?: number
  /**
   * The bar when a card is narrow (under `stackBelow` px): two rows, the name on its own line and the buttons under it. Absent = the
   * bar is always `bar` (nothing to stack: a view that is not editable).
   */
  stackedBar?: number
  /** The width under which a card is narrow. Default `STACK_BELOW`. */
  stackBelow?: number
}

export interface OverviewLayout {
  cols: number
  rows: number
  /** The page's picture: width and height, in px. */
  cardW: number
  cardH: number
  /** The bar under the card: `bar`, or `stackedBar` when `stacked`. */
  bar: number
  /** The card is narrow: its bar has two rows (the CSS asks the same of the card's width, `@container`). */
  stacked: boolean
  gap: number
  /** Whole card: picture and bar. */
  itemH: number
  /** Where the grid starts, inside the sheet. */
  left: number
  offset: number
  /** The height of the sheet (the scrolled content). */
  sheetH: number
  /** The grid does not fit the room under the toolbar: the view scrolls. */
  scrolls: boolean
  /** The place (top left of the whole card) of rank `i`. */
  slot(i: number): { x: number; y: number }
}

export const MIN_CARD = 160

/** A card narrower than this (px) puts its name on its own line. The card's CSS repeats it (`@container (max-width: 239px)`). */
export const STACK_BELOW = 240

/** A phone held upright: the shape that has two columns whatever the number of pages. */
export const isPhonePortrait = (width: number, height: number): boolean => width < 600 && height > width

export function overviewLayout(input: OverviewLayoutInput): OverviewLayout {
  const first = layoutWith(input, input.bar)
  const stack = input.stackedBar
  if (stack === undefined || stack <= input.bar || first.cardW >= (input.stackBelow ?? STACK_BELOW)) return { ...first, stacked: false }
  // Narrow cards: the taller bar takes room from the picture, which only makes the card narrower, so it stays stacked.
  return { ...layoutWith(input, stack), stacked: true }
}

function layoutWith(input: OverviewLayoutInput, bar: number): Omit<OverviewLayout, 'stacked'> {
  const n = Math.max(1, Math.floor(input.count))
  const { width, height, gap, pad } = input
  const aspect = input.aspect > 0 && Number.isFinite(input.aspect) ? input.aspect : 1
  const minCard = input.minCard ?? MIN_CARD
  const availW = Math.max(1, width - 2 * pad)
  const availH = Math.max(1, height - input.top - pad)
  const widthFor = (cols: number): number => (availW - (cols - 1) * gap) / cols
  const heightFor = (cols: number): number => {
    const rows = Math.ceil(n / cols)
    return (((availH - (rows - 1) * gap) / rows) - bar) * aspect
  }
  const fitting = (cols: number): number => Math.min(widthFor(cols), heightFor(cols))

  let cols: number
  let cardW: number
  if (n <= 2) {
    cols = n
    cardW = fitting(cols)
  } else if (isPhonePortrait(width, height)) {
    cols = 2
    cardW = fitting(cols)
  } else {
    cols = 1
    cardW = -Infinity
    for (let c = 1; c <= n; c++) {
      const w = fitting(c)
      if (w > cardW + 0.5) {
        cols = c
        cardW = w
      }
    }
  }
  let scrolls = false
  if (cardW < minCard) {
    // It does not fit at a size worth looking at: the width of the columns is kept and the sheet scrolls.
    scrolls = true
    if (n > 2 && !isPhonePortrait(width, height)) cols = Math.min(n, Math.max(1, Math.floor((availW + gap) / (minCard + gap))))
    cardW = Math.max(widthFor(cols), 1)
    if (cardW < minCard && widthFor(cols) >= minCard) cardW = widthFor(cols)
  } else if (n > 2 && isPhonePortrait(width, height) && heightFor(cols) < widthFor(cols)) {
    // Two columns at the width of the screen: what does not fit under scrolls.
    scrolls = true
    cardW = widthFor(cols)
  }
  cardW = Math.floor(Math.max(1, cardW))
  const cardH = Math.round(cardW / aspect)
  const itemH = cardH + bar
  const rows = Math.ceil(n / cols)
  const gridW = cols * cardW + (cols - 1) * gap
  const gridH = rows * itemH + (rows - 1) * gap
  if (!scrolls && gridH > availH + 0.5) scrolls = true
  const left = Math.max(pad, Math.round((width - gridW) / 2))
  const offset = scrolls ? 0 : Math.max(0, Math.round((availH - gridH) / 2))
  const sheetH = scrolls ? gridH + pad : Math.max(availH + pad, gridH + pad)
  return {
    cols,
    rows,
    cardW,
    cardH,
    bar,
    gap,
    itemH,
    left,
    offset,
    sheetH,
    scrolls,
    slot: (i) => ({ x: left + (i % cols) * (cardW + gap), y: offset + Math.floor(i / cols) * (itemH + gap) }),
  }
}

/** The rank (among the first `count` slots) whose centre is nearest to a point of the sheet. */
export function nearestSlot(layout: OverviewLayout, count: number, x: number, y: number): number {
  let best = 0
  let bestD = Infinity
  for (let i = 0; i < count; i++) {
    const s = layout.slot(i)
    const dx = x - (s.x + layout.cardW / 2)
    const dy = y - (s.y + layout.cardH / 2)
    const d = dx * dx + dy * dy
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  return best
}

/** `ids` with `id` moved to rank `to` (clamped). */
export function reordered<T>(ids: readonly T[], id: T, to: number): T[] {
  const from = ids.indexOf(id)
  if (from < 0) return [...ids]
  const out = ids.filter((x) => x !== id)
  out.splice(Math.max(0, Math.min(out.length, to)), 0, id)
  return out
}

/** A page id of the form `page-<n>` that no page of `taken` has. */
export function freePageId(taken: Iterable<string>): string {
  const used = new Set(taken)
  for (let n = used.size + 1; ; n++) {
    const id = `page-${n}`
    if (!used.has(id)) return id
  }
}
