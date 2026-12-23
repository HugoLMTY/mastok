import { test } from 'vitest'
import assert from 'node:assert/strict'
import { cornerArcPath, cornerArcPoints, cornerExponent } from '../src/corner-arc'

test('cornerExponent reads a computed corner-shape', () => {
  assert.equal(cornerExponent('squircle'), 4)
  assert.equal(cornerExponent('round'), 2)
  assert.equal(cornerExponent(''), 2)
  assert.equal(cornerExponent(null), 2)
  assert.equal(cornerExponent(undefined), 2)
  assert.equal(cornerExponent('superellipse(2)'), 4)
  assert.equal(cornerExponent('superellipse(1)'), 2)
  assert.equal(cornerExponent('superellipse(3)'), 8)
  assert.equal(cornerExponent('superellipse(0.5)'), 2)
  assert.equal(cornerExponent('superellipse(10)'), 16)
  for (const s of ['bevel', 'scoop', 'notch', 'square', 'infinity', 'superellipse(x)', 'foo']) assert.equal(cornerExponent(s), 2)
})

test('exponent 2 is the circle of radius R - inset', () => {
  const pts = cornerArcPoints({ radius: 40, inset: 7, exponent: 2 })
  assert.ok(pts.length > 10)
  for (const p of pts) assert.ok(Math.abs(Math.hypot(p.x, p.y) - 33) < 1e-9)
})

const at = <T>(a: T[], i: number): T => {
  const v = a[i]
  assert.ok(v !== undefined)
  return v
}

const border = (R: number, n: number, samples = 2000) =>
  Array.from({ length: samples + 1 }, (_, i) => {
    const t = (i / samples) * (Math.PI / 2)
    return { x: R * Math.cos(t) ** (2 / n), y: R * Math.sin(t) ** (2 / n) }
  })

test('squircle: the arc stays at the inset from the border', () => {
  const R = 64
  const inset = 9
  const pts = cornerArcPoints({ radius: R, inset, exponent: 4, steps: 64 })
  const b = border(R, 4)
  const dist = (p: { x: number; y: number }) => Math.min(...b.map((q) => Math.hypot(p.x - q.x, p.y - q.y)))
  for (const i of [0, pts.length >> 1, pts.length - 1]) assert.ok(Math.abs(dist(at(pts, i)) - inset) < 0.05, `at ${i}`)
  for (const p of pts) assert.ok(Math.abs(dist(p) - inset) < 0.1)
  assert.deepEqual([at(pts, 0).x, at(pts, 0).y], [R - inset, 0])
  const last = at(pts, pts.length - 1)
  assert.ok(Math.abs(last.x) < 1e-9 && Math.abs(last.y - (R - inset)) < 1e-9)
  for (let i = 1; i < pts.length; i++) {
    assert.ok(at(pts, i).x <= at(pts, i - 1).x + 1e-9)
    assert.ok(at(pts, i).y >= at(pts, i - 1).y - 1e-9)
  }
})

test('degenerate input draws nothing and never throws', () => {
  for (const o of [
    { radius: 0, inset: 1, exponent: 4 },
    { radius: -5, inset: 1, exponent: 4 },
    { radius: Number.NaN, inset: 1, exponent: 4 },
    { radius: 20, inset: -1, exponent: 4 },
    { radius: 20, inset: Number.POSITIVE_INFINITY, exponent: 4 },
    { radius: 20, inset: 1, exponent: Number.NaN },
  ]) {
    assert.deepEqual(cornerArcPoints(o), [])
    assert.equal(cornerArcPath(o), '')
  }
  // an inset that is too big is clamped to a third of the radius
  const pts = cornerArcPoints({ radius: 30, inset: 100, exponent: 4 })
  assert.ok(Math.abs(at(pts, 0).x - 20) < 1e-9)
})

test('the path parses back to the same points', () => {
  const o = { radius: 38.68, inset: 6.65, exponent: 4, steps: 32 }
  const path = cornerArcPath(o)
  assert.match(path, /^M [-\d.]+ [-\d.]+( L [-\d.]+ [-\d.]+)+$/)
  assert.equal(path.split(/(?=[ML])/).length, cornerArcPoints(o).length)
})

const length = (pts: { x: number; y: number }[]) => pts.reduce((a, p, i) => (i ? a + Math.hypot(p.x - at(pts, i - 1).x, p.y - at(pts, i - 1).y) : 0), 0)

test('share keeps the middle of the curve by arc length', () => {
  for (const exponent of [2, 4]) {
    const o = { radius: 64, inset: 9, exponent, steps: 128 }
    const full = cornerArcPoints(o)
    const half = cornerArcPoints({ ...o, share: 0.5 })
    assert.ok(Math.abs(length(half) / length(full) - 0.5) < 0.01)
    const first = at(half, 0)
    const last = at(half, half.length - 1)
    assert.ok(Math.abs(first.x - last.y) < 1e-6 && Math.abs(first.y - last.x) < 1e-6)
    const dist = (p: { x: number; y: number }) => {
      let best = Infinity
      for (let i = 1; i < full.length; i++) {
        const a = at(full, i - 1)
        const b = at(full, i)
        const dx = b.x - a.x
        const dy = b.y - a.y
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)))
        best = Math.min(best, Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy))
      }
      return best
    }
    for (const p of half) assert.ok(dist(p) < 0.05)
  }
})

test('share 1, omitted, invalid or above 1 is the whole curve', () => {
  const o = { radius: 40, inset: 6, exponent: 4 }
  const full = cornerArcPoints(o)
  assert.deepEqual(cornerArcPoints({ ...o, share: 1 }), full)
  for (const share of [Number.NaN, 0, -1, 2, Number.POSITIVE_INFINITY]) assert.deepEqual(cornerArcPoints({ ...o, share }), full)
})

test('scale puts the arc in a viewBox', () => {
  const o = { radius: 64, inset: 9, exponent: 4 }
  const px = cornerArcPoints(o)
  const box = 55
  const units = cornerArcPoints({ ...o, scale: 100 / box })
  // back in px, the curve is the same
  units.forEach((p, i) => assert.ok(Math.abs((p.x * box) / 100 - at(px, i).x) < 1e-9 && Math.abs((p.y * box) / 100 - at(px, i).y) < 1e-9))
  assert.deepEqual(cornerArcPoints({ ...o, scale: 0 }), px)
})

test('MResizeHandle reads the radius, border and shape of its parent', async () => {
  const { mount } = await import('@vue/test-utils')
  const { nextTick, h } = await import('vue')
  const { MResizeHandle } = await import('../src')
  const real = globalThis.getComputedStyle
  const card = { borderBottomRightRadius: '24px', borderRightWidth: '2px', getPropertyValue: (n: string) => (n === 'corner-shape' ? 'squircle' : '') }
  globalThis.getComputedStyle = ((el: Element) => {
    if (el.classList.contains('card')) return card
    if (el.classList.contains('m-resize__arc')) return { width: '19px' }
    return real(el)
  }) as typeof getComputedStyle
  try {
    const w = mount({ render: () => h('div', { class: 'card' }, [h(MResizeHandle)]) }, { attachTo: document.body })
    await nextTick()
    await nextTick()
    await nextTick()
    const grip = w.find('.m-resize')
    // outer radius 24, border 2: the CSS box is (24 − 2 + 1) − 5 = 18 px, 4 px inside the padding edge
    assert.match(grip.attributes('style') ?? '', /--m-resize-seen: 23px/)
    const d = grip.find('path').attributes('d') ?? ''
    assert.ok(d.startsWith('M 100 0 L '), d.slice(0, 40))
    assert.ok(d.endsWith('L 0 100'), d.slice(-20))
    w.unmount()
    // a parent with no corner of its own: the circle, and the CSS variables decide
    card.borderBottomRightRadius = '0px'
    card.getPropertyValue = () => ''
    const plain = mount({ render: () => h('div', { class: 'card' }, [h(MResizeHandle)]) }, { attachTo: document.body })
    await nextTick()
    await nextTick()
    assert.equal(plain.find('.m-resize').attributes('style'), undefined)
    assert.equal(plain.find('path').attributes('d'), 'M 100 0 A 100 100 0 0 1 0 100')
    plain.unmount()
  } finally {
    globalThis.getComputedStyle = real
  }
})
