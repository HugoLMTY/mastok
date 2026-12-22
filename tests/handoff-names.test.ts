import { describe, expect, it } from 'vitest'
import { clipName, splitName, splitNames } from '../src/handoff'

const joined = (names: string[]) => splitNames(names).map((s) => s.head + s.tail)

describe('splitNames', () => {
  it('keeps the end of two names that only differ by it', () => {
    const r = splitNames(['Chrome sur Mac · a3f9', 'Chrome sur Mac · 7c21'])
    expect(r).toEqual([
      { head: 'Chrome sur Mac · ', tail: 'a3f9' },
      { head: 'Chrome sur Mac · ', tail: '7c21' },
    ])
  })

  it('always gives back the name when head and tail are put together, in the same order', () => {
    const names = ['Browser on Machine · 12', 'Browser on Machine · 34', 'Phone', 'Browser on Machine · 3', '']
    expect(joined(names)).toEqual(names)
  })

  it('goes back to the start of the word the difference falls in', () => {
    // a short name that is all differing end is all tail
    expect(splitNames(['Salon-12', 'Salon-34'])).toEqual([{ head: '', tail: 'Salon-12' }, { head: '', tail: 'Salon-34' }])
    const w = splitNames(['Mur du salon bleu', 'Mur du salon rouge'])
    expect(w.map((s) => s.tail)).toEqual(['bleu', 'rouge'])
    expect(w.map((s) => s.head)).toEqual(['Mur du salon ', 'Mur du salon '])
  })

  it('leaves names that differ early, and names with nothing in common, whole', () => {
    expect(splitNames(['Pixel 7', 'Galaxy S21', 'Mac'])).toEqual([
      { head: 'Pixel 7', tail: '' },
      { head: 'Galaxy S21', tail: '' },
      { head: 'Mac', tail: '' },
    ])
    // the first letters tell them apart: nothing to rescue
    expect(splitNames(['Chrome sur un très long nom de machine', 'Safari sur un très long nom de machine'])[0]!.tail).toBe('')
  })

  it('only splits the names that resemble another one', () => {
    const r = splitNames(['Browser on Machine · 12', 'Browser on Machine · 34', 'Tablet of the living room'])
    expect(r[0]!.tail).toBe('12')
    expect(r[2]).toEqual({ head: 'Tablet of the living room', tail: '' })
  })

  it('leaves identical names alone, there is no end to tell them by', () => {
    expect(splitNames(['Écran du salon', 'Écran du salon'])).toEqual([
      { head: 'Écran du salon', tail: '' },
      { head: 'Écran du salon', tail: '' },
    ])
  })

  it('leaves a name that is the start of another whole, and tails the longer one', () => {
    const r = splitNames(['Chrome sur Mac', 'Chrome sur Mac Pro'])
    expect(r[0]).toEqual({ head: 'Chrome sur Mac', tail: '' })
    expect(r[1]).toEqual({ head: 'Chrome sur Mac', tail: ' Pro' })
  })

  it('bounds the tail, keeping the last code points of a long differing end', () => {
    const a = `Machine · ${'x'.repeat(40)}A`
    const b = `Machine · ${'x'.repeat(40)}B`
    const [sa] = splitNames([a, b])
    expect(Array.from(sa!.tail).length).toBeLessThanOrEqual(12)
    expect(sa!.tail.endsWith('xA')).toBe(true)
    expect(sa!.head + sa!.tail).toBe(a)
    const long = splitNames(['Machine · aaaaaaaaaaaaaaaaaaaaaaaa', 'Machine · bbbbbbbbbbbbbbbbbbbbbbbb'])
    expect(long.map((s) => s.tail)).toEqual(['a'.repeat(12), 'b'.repeat(12)])
    expect(splitNames([a, b], { tail: 4 })[0]!.tail).toBe('xxxA')
  })

  it('gives a single name, an empty list and empty names back untouched', () => {
    expect(splitNames(['Seul écran'])).toEqual([{ head: 'Seul écran', tail: '' }])
    expect(splitNames([])).toEqual([])
    expect(splitNames(['', ''])).toEqual([{ head: '', tail: '' }, { head: '', tail: '' }])
    expect(splitNames(['', 'Écran'])).toEqual([{ head: '', tail: '' }, { head: 'Écran', tail: '' }])
  })

  it('counts code points: an emoji or an astral letter is never cut in two', () => {
    const r = splitNames(['Salon 🖥️🖥️ 😀', 'Salon 🖥️🖥️ 😎'])
    expect(r[0]).toEqual({ head: 'Salon 🖥️🖥️ ', tail: '😀' })
    expect(r[1]!.tail).toBe('😎')
    const astral = splitNames(['Bureau 𝔘𝔫', 'Bureau 𝔘𝔪'])
    expect(astral.map((s) => s.head + s.tail)).toEqual(['Bureau 𝔘𝔫', 'Bureau 𝔘𝔪'])
    // no lone surrogate in any part
    for (const s of [...r, ...astral]) for (const part of [s.head, s.tail]) expect(() => encodeURIComponent(part)).not.toThrow()   // throws on a lone surrogate
  })

  it('does not cut a joined sequence or a combining mark from its base', () => {
    const family = '👨‍👩‍👧'
    const r = splitNames([`Home du salon ${family}1`, `Home du salon ${family}2`])
    for (const s of r) expect(s.tail.startsWith('‍')).toBe(false)
    expect(r.map((s) => s.head + s.tail)).toEqual([`Home du salon ${family}1`, `Home du salon ${family}2`])
    const marks = splitNames(['Café du salon éa', 'Café du salon éb'])
    for (const s of marks) expect(/^\p{M}/u.test(s.tail)).toBe(false)
  })

  it('splits one name among the names shown with it', () => {
    const all = ['Chrome sur Mac · 12', 'Chrome sur Mac · 34']
    expect(splitName('Chrome sur Mac · 34', all)).toEqual({ head: 'Chrome sur Mac · ', tail: '34' })
    expect(splitName('Unknown', all)).toEqual({ head: 'Unknown', tail: '' })
    expect(splitName('Seul', ['Seul'])).toEqual({ head: 'Seul', tail: '' })
  })
})

describe('clipName', () => {
  const s = { head: 'Chrome sur Mac · ', tail: '12' }
  it('returns what fits as it is', () => {
    expect(clipName(s, 40)).toBe('Chrome sur Mac · 12')
  })
  it('cuts the head and keeps the tail', () => {
    const out = clipName(s, 10)
    expect(Array.from(out).length).toBe(10)
    expect(out.endsWith('…12')).toBe(true)
  })
  it('cuts a name with no tail at its end', () => {
    expect(clipName({ head: 'Un écran très long', tail: '' }, 6)).toBe('Un éc…')
  })
  it('keeps the end of the name when not even the tail fits with an ellipsis, and says nothing in no room', () => {
    expect(clipName({ head: 'Machine · ', tail: 'abcdefgh' }, 5)).toBe('…efgh')
    expect(clipName(s, 1)).toBe('')
  })
})
