import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/*
  An air pointer (`createAirPointer`, gesture-os) lights neither `:hover` nor `:active`: it writes `data-gos-air` on the
  hovered element and its ancestors (`over`), and `down` on the pressed ones. So every style that answers to the mouse
  needs a twin: `[data-gos-air]` for `:hover`, `[data-gos-air="down"]` for `:active`, with the same declarations, and
  never inside `@media (hover: hover)` (a touch wall says `hover: none` and still has a gesture cursor).
*/

/** Selectors that must not answer to a gesture cursor, each with the reason. */
const EXCEPTIONS: { file: string; selector: string; why: string }[] = []

interface Rule { selector: string; decls: string; at: string[] }

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.vue') ? [join(dir, e.name)] : []))

const squash = (s: string): string => s.replace(/\s+/g, ' ').trim()

/** Splits at the commas that are not inside `()` or `[]`. */
function selectorList(s: string): string[] {
  const out: string[] = []
  let depth = 0
  let from = 0
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(' || s[i] === '[') depth++
    else if (s[i] === ')' || s[i] === ']') depth--
    else if (s[i] === ',' && depth === 0) { out.push(s.slice(from, i)); from = i + 1 }
  }
  out.push(s.slice(from))
  return out.map(squash).filter(Boolean)
}

/** One entry per selector of every style rule, with the at-rules around it. Keyframes are walked like the rest. */
function rules(css: string): Rule[] {
  const out: Rule[] = []
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const walk = (from: number, at: string[]): number => {
    let start = from
    for (let i = from; i < src.length; i++) {
      const c = src[i]
      if (c === ';') start = i + 1
      else if (c === '}') return i
      else if (c === '{') {
        const head = squash(src.slice(start, i))
        if (head.startsWith('@')) {
          i = walk(i + 1, [...at, head])
        } else {
          const end = src.indexOf('}', i)
          const decls = squash(src.slice(i + 1, end))
          for (const selector of selectorList(head)) out.push({ selector, decls, at })
          i = end
        }
        start = i + 1
      }
    }
    return src.length
  }
  walk(0, [])
  return out
}

/** Replaces a pseudo-class everywhere but inside `:not(…)`. */
function twinOf(selector: string, pseudo: ':hover' | ':active', attr: string): string {
  return selector
    .split(/(:not\([^()]*(?:\([^()]*\))?[^()]*\))/)
    .map((part) => (part.startsWith(':not(') ? part : part.replaceAll(pseudo, attr)))
    .join('')
}

const HOVER_MEDIA = /^@media\b.*\(\s*hover\s*:\s*hover\s*\)/

/** What is wrong with the style sheets of one component. */
function problems(file: string, css: string, exceptions = EXCEPTIONS): string[] {
  const all = rules(css)
  const found: string[] = []
  for (const r of all) {
    if (/\[data-gos-air/.test(r.selector) && r.at.some((a) => HOVER_MEDIA.test(a))) found.push(`${file}: "${r.selector}" is inside @media (hover: hover)`)
    if (/:not\(\s*:hover\s*\)/.test(r.selector) && !r.selector.includes(':not([data-gos-air])')) found.push(`${file}: "${r.selector}" needs :not([data-gos-air]) next to :not(:hover)`)
    if (/:not\(\s*:active\s*\)/.test(r.selector) && !r.selector.includes(':not([data-gos-air="down"])')) found.push(`${file}: "${r.selector}" needs :not([data-gos-air="down"]) next to :not(:active)`)
    if (exceptions.some((e) => e.file === file && e.selector === r.selector)) continue
    let twin = twinOf(r.selector, ':hover', '[data-gos-air]')
    twin = twinOf(twin, ':active', '[data-gos-air="down"]')
    if (twin === r.selector) continue
    // The same at-rules, without the `hover` one; the same declarations.
    const at = r.at.filter((a) => !HOVER_MEDIA.test(a)).join(' | ')
    if (!all.some((o) => o.selector === twin && o.decls === r.decls && o.at.join(' | ') === at)) found.push(`${file}: "${r.selector}" has no twin "${twin}"${at ? ` in ${at}` : ''}`)
  }
  return found
}

const styleOf = (sfc: string): string => [...sfc.matchAll(/^<style[^>]*>\n([\s\S]*?)^<\/style>/gm)].map((m) => m[1]).join('\n')

describe('the air pointer twins of :hover and :active', () => {
  it('reports what is missing or misplaced', () => {
    const p = (css: string) => problems('x.vue', css, [])
    expect(p('.a:hover, .a[data-gos-air] { c: d }')).toEqual([])
    expect(p('@media (hover: hover) { .a:hover { c: d } } .a[data-gos-air] { c: d }')).toEqual([])
    expect(p('@media (hover: hover) { .a:hover, .a[data-gos-air] { c: d } }')).not.toEqual([])
    expect(p('.a:hover { c: d }')).toHaveLength(1)
    expect(p('.a:hover { c: d } .a[data-gos-air] { c: e }')).toHaveLength(1)
    expect(p('.a:active { c: d } .a[data-gos-air] { c: d }')).toHaveLength(1)
    expect(p('.a:active, .a[data-gos-air="down"] { c: d }')).toEqual([])
    expect(p('@media (prefers-reduced-motion: reduce) { .a:hover { c: d } } .a[data-gos-air] { c: d }')).toHaveLength(1)
    expect(p('.a:not(:hover) { c: d }')).toHaveLength(1)
    expect(p('.a:not(:hover):not([data-gos-air]) { c: d }')).toEqual([])
    expect(p('.a:not(:disabled):hover, .a:not(:disabled)[data-gos-air] { c: d }')).toEqual([])
  })

  it('has one for every component in src', () => {
    const list = files('src')
    expect(list.length).toBeGreaterThan(30)
    expect(list.flatMap((f) => problems(f, styleOf(readFileSync(f, 'utf8'))))).toEqual([])
  })
})
