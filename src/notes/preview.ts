/*
 * A small picture of a note, for `createNotes({ preview: notePreview })`: what the other screen shows on the incoming card
 * while the note is dragged to it (`MHandoffEdges`, a 4:3 card that covers its picture, hence the 4:3 shape).
 */
import type { NoteLike } from './types'

export interface NotePreviewOptions {
  /** Ground of the picture (a CSS colour). Default: `--mnote-tint` as the page shows it. */
  tint?: string
  /** Colour of the text and strokes. Default: `--foreground`. */
  ink?: string
}

const MAX_CHARS = 64_000
const W = 200
const H = 150
const LINES = 5
const LINE_CHARS = 26

/** The colour a CSS value resolves to on this page (the picture cannot read the page's variables), else the fallback. */
function resolved(css: string, fallback: string): string {
  if (typeof document === 'undefined' || !document.body) return fallback
  const probe = document.createElement('span')
  probe.style.color = css
  document.body.appendChild(probe)
  const value = probe.style.color ? getComputedStyle(probe).color : ''
  probe.remove()
  return value && !value.includes('var(') ? value : fallback
}

/** Escaped for XML, without what XML or `encodeURIComponent` refuse (control characters, lone surrogates). */
const xml = (s: string) =>
  [...s]
    .filter((ch) => { const c = ch.codePointAt(0)!; return (c >= 0x20 && c < 0xd800) || (c > 0xdfff && c !== 0xfffe && c !== 0xffff) })
    .join('')
    .replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch]!)

/** The first lines of the text, long ones wrapped by characters. */
function lines(text: string): string[] {
  const out: string[] = []
  for (const raw of text.split('\n')) {
    const chars = [...raw.replaceAll('\t', ' ')]
    do out.push(chars.splice(0, LINE_CHARS).join(''))
    while (chars.length > 0 && out.length < LINES)
    if (out.length >= LINES) break
  }
  return out.slice(0, LINES)
}

export function notePreview(note: Pick<NoteLike, 'text' | 'strokes'>, opts: NotePreviewOptions = {}): string {
  const tint = xml(opts.tint ?? resolved('var(--mnote-tint, color-mix(in srgb, var(--chart-4, #d97706) 28%, var(--card, #fff)))', 'khaki'))
  const ink = xml(opts.ink ?? resolved('var(--foreground, #18181b)', 'black'))
  const text = lines(note.text)
    .map((line, i) => `<text x="12" y="${24 + i * 20}">${xml(line)}</text>`)
    .join('')
  // too many points for the size allowed: one in two, until it fits
  for (let step = 1; ; step *= 2) {
    const paths = note.strokes
      .map((s) => {
        let d = ''
        const points = s.length / 2
        for (let p = 0; p < points; p++) {
          if (p % step !== 0 && p !== points - 1) continue
          d += `${d ? ' ' : 'M'}${Math.round(s[p * 2]! * W)} ${Math.round(s[p * 2 + 1]! * H)}`
        }
        // a single point still shows as a dot
        return `<path d="${points > 1 ? d : `${d}h0`}"/>`
      })
      .join('')
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
      `<rect width="${W}" height="${H}" fill="${tint}"/>` +
      `<g fill="${ink}" font-family="sans-serif" font-size="14">${text}</g>` +
      `<g fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`
    const url = `data:image/svg+xml,${encodeURIComponent(svg)}`
    // the strokes are thinned down to their ends; past that, they are left out
    if (url.length <= MAX_CHARS) return url
    if (step > 4096) return notePreview({ text: note.text, strokes: [] }, opts)
  }
}
