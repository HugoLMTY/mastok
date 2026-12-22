/** Parses a CSS colour (`#rgb`, `#rrggbb`, `rgb()`, `hsl()`) into 0..255 channels, or null when it cannot. */
export function parseColor(input: string): [number, number, number] | null {
  const s = input.trim().toLowerCase()
  let m = /^#([0-9a-f]{3,4})$/.exec(s)
  if (m) {
    const h = m[1]!
    return [0, 1, 2].map((i) => parseInt(h[i]! + h[i]!, 16)) as [number, number, number]
  }
  m = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/.exec(s)
  if (m) {
    const h = m[1]!
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
  }
  m = /^rgba?\(\s*([\d.]+)(%?)[\s,]+([\d.]+)(%?)[\s,]+([\d.]+)(%?)/.exec(s)
  if (m) {
    const ch = (v: string, pct: string) => Math.max(0, Math.min(255, pct ? (Number(v) * 255) / 100 : Number(v)))
    return [ch(m[1]!, m[2]!), ch(m[3]!, m[4]!), ch(m[5]!, m[6]!)]
  }
  m = /^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/.exec(s)
  if (m) {
    const h = (((Number(m[1]) % 360) + 360) % 360) / 360
    const sat = Number(m[2]) / 100
    const l = Number(m[3]) / 100
    const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat
    const p = 2 * l - q
    const f = (t: number) => {
      const u = (t + 1) % 1
      const v = u < 1 / 6 ? p + (q - p) * 6 * u : u < 1 / 2 ? q : u < 2 / 3 ? p + (q - p) * (2 / 3 - u) * 6 : p
      return Math.round(v * 255)
    }
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)]
  }
  return null
}

/** WCAG relative luminance, 0..1. */
export function luminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/**
 * Black or white, whichever reads better on `color` (the one with the higher WCAG contrast ratio). A colour that cannot be
 * parsed (a name, a variable) gives white.
 */
export function readableInk(color: string): '#000' | '#fff' {
  const rgb = parseColor(color)
  if (!rgb) return '#fff'
  return luminance(rgb) > 0.179 ? '#000' : '#fff'
}

/** Up to two initials of a name, upper-cased (`?` for an empty one). */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return '?'
  const first = (w: string) => Array.from(w)[0] ?? ''
  const letters = words.length === 1 ? Array.from(words[0]!).slice(0, 2).join('') : first(words[0]!) + first(words[words.length - 1]!)
  return letters.toLocaleUpperCase()
}
