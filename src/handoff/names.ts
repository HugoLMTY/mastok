/**
 * Names shown side by side are often the same for a long time and differ by their end ("Browser on Machine · 12" and
 * "Browser on Machine · 34"): a CSS ellipsis cuts both at the same place and nothing tells them apart. `splitNames` says,
 * for each name of a group shown together, where the distinguishing end starts, so the head can be truncated and the tail
 * kept. Pure; counts code points (an emoji, or a letter outside the basic plane, is never cut in two).
 */

/** A name in two parts: `head + tail` is the name. `tail` is '' when the name is told apart by its start. */
export interface NameSplit {
  head: string
  tail: string
}

export interface SplitNamesOptions {
  /** The most code points a tail takes (default 12). A longer differing end keeps its last `tail` code points. */
  tail?: number
  /** A name that differs from every other within its first `start` code points stays whole (default 4). */
  start?: number
}

const ZWJ = 0x200d
/** What cannot start a part: a joiner, a variation selector, a combining mark, a skin tone. */
const glue = (cp: string) => /^[\p{M}‍️\u{1f3fb}-\u{1f3ff}\u{e0020}-\u{e007f}]$/u.test(cp)
const blank = (cp: string) => /^\s$/u.test(cp)

/**
 * Splits each of `names` (in the same order). A name that shares a start of `start` code points or more with another one
 * of the group is cut where it stops resembling it, moved back to the start of the word it falls in, and never so that
 * the tail is longer than `tail`; the rest is the head. A name that is a copy of another, a prefix of another, or told
 * apart early, is returned whole as the head; a short name that is all differing end is returned whole as the tail.
 */
export function splitNames(names: readonly string[], opts: SplitNamesOptions = {}): NameSplit[] {
  const max = Math.max(1, Math.floor(opts.tail ?? 12))
  const keep = Math.max(1, Math.floor(opts.start ?? 4))
  const all = names.map((n) => Array.from(n ?? ''))
  return all.map((cps, i) => {
    const whole = { head: cps.join(''), tail: '' }
    let share = 0
    for (let j = 0; j < all.length; j++) {
      if (j === i) continue
      const other = all[j]!
      let k = 0
      while (k < cps.length && k < other.length && cps[k] === other[k]) k++
      // a copy, or a name that is the start of the other one, has no end of its own to keep
      if (k === cps.length) continue
      if (k > share) share = k
    }
    if (share < keep) return whole
    let at = share
    // back to the start of the word the difference falls in, while the tail stays within its bound
    if (!blank(cps[at]!)) while (at > 0 && !blank(cps[at - 1]!) && cps.length - (at - 1) <= max) at--
    // never in the middle of a cluster
    while (at > 0 && (glue(cps[at]!) || cps[at - 1]!.codePointAt(0) === ZWJ)) at--
    // a differing end longer than the bound keeps its last code points
    if (cps.length - at > max) {
      at = cps.length - max
      while (at < cps.length && glue(cps[at]!)) at++
    }
    // the whole name is the differing end: all of it stays (it is short, the bound holds)
    if (at <= 0) return { head: '', tail: whole.head }
    return { head: cps.slice(0, at).join(''), tail: cps.slice(at).join('') }
  })
}

/** The split of one `name` among the `names` shown with it. */
export function splitName(name: string, names: readonly string[], opts?: SplitNamesOptions): NameSplit {
  const at = names.indexOf(name)
  return splitNames(at < 0 ? [...names, name] : names, opts)[at < 0 ? names.length : at]!
}

/**
 * A name as plain text that fits `room` code points and keeps its tail: "Browser on M…· 12". For a place that cannot do a
 * CSS ellipsis (the text of an SVG). When even the tail does not fit, it is the end of the name that stays ("…n · 12").
 */
export function clipName(split: NameSplit, room: number): string {
  const head = Array.from(split.head)
  const tail = Array.from(split.tail)
  const total = head.length + tail.length
  if (total <= room) return split.head + split.tail
  if (room < 2) return ''
  if (!tail.length) return `${head.slice(0, room - 1).join('')}…`
  if (room >= tail.length + 2) return `${head.slice(0, room - tail.length - 1).join('')}…${split.tail}`
  return `…${[...head, ...tail].slice(total - (room - 1)).join('')}`
}
