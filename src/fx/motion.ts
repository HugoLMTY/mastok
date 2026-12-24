/* Effects of plain motion: the sober fade, a bounce, slats, a swirl, the genie. */
import { inCubic, inOut, inQuad, lerp, outCubic, seg } from './math'
import { reverse, type FxSetup, type FxVariant } from './stage'

// ---- Plain: what the notes do today, kept for comparison. ----
export const plain: FxVariant = {
  in: [240, (st) => (p) => { const e = outCubic(p); st.set({ transform: `scale(${lerp(0.92, 1, e)})`, opacity: e }) }],
  out: [200, (st) => (p) => { const e = inQuad(p); st.set({ transform: `scale(${lerp(1, 0.94, e)})`, opacity: 1 - e }) }],
}

// ---- Bounce: drops in, squashes and settles; going out, it crouches and jumps away. ----
export const bounce: FxVariant = {
  in: [720, (st) => {
    const y0 = -(st.top + st.h + 30)
    st.set({ transformOrigin: '50% 100%' })
    return (p) => {
      let y = 0, sx = 1, sy = 1
      if (p < 0.4) { y = y0 * (1 - inQuad(p / 0.4)); sy = 1.08; sx = 0.94 }
      else if (p < 0.54) { const k = Math.sin(seg(p, 0.4, 0.54) * Math.PI); sy = 1 - 0.26 * k; sx = 1 + 0.2 * k }
      else if (p < 0.82) { const k = seg(p, 0.54, 0.82), a = Math.sin(k * Math.PI); y = -36 * 4 * k * (1 - k); sy = 1 + 0.05 * a; sx = 1 - 0.03 * a }
      else { const k = Math.sin(seg(p, 0.82, 1) * Math.PI); sy = 1 - 0.1 * k; sx = 1 + 0.08 * k }
      st.set({ transform: `translateY(${y.toFixed(1)}px) scale(${sx.toFixed(3)},${sy.toFixed(3)})` })
    }
  }],
  out: [620, (st) => {
    const y1 = -(st.top + st.h + 30)
    st.set({ transformOrigin: '50% 100%' })
    return (p) => {
      const crouch = Math.sin(seg(p, 0, 0.36) * Math.PI), go = inQuad(seg(p, 0.32, 1))
      st.set({ transform: `translateY(${(y1 * go).toFixed(1)}px) scale(${(1 + 0.18 * crouch - 0.08 * go).toFixed(3)},${(1 - 0.24 * crouch + 0.16 * go).toFixed(3)})` })
    }
  }],
}

// ---- Blinds: six vertical slats turn one after the other. ----
const blindsOut: FxSetup = (st) => {
  const { w } = st, N = 6, sw = w / N
  const ov = st.overlay(800)
  const slats = Array.from({ length: N }, (_, i) => {
    const c = st.clone()
    c.style.clipPath = `inset(0 ${Math.max(0, w - (i + 1) * sw - 0.4).toFixed(1)}px 0 ${Math.max(0, i * sw - 0.4).toFixed(1)}px)`
    c.style.transformOrigin = `${((i + 0.5) * sw).toFixed(1)}px 50%`
    return c
  })
  ov.append(...slats)
  st.hide()
  return (p) => slats.forEach((c, i) => {
    const k = inOut(seg(p, i * 0.09, i * 0.09 + 0.5))
    c.style.transform = `rotateY(${(90 * k).toFixed(1)}deg)`
    c.style.opacity = String(k >= 1 ? 0 : 1)
    c.style.filter = `brightness(${(1 - 0.4 * k).toFixed(2)})`
  })
}
export const blinds: FxVariant = { in: [700, reverse(blindsOut)], out: [700, blindsOut] }

// ---- Swirl: spun down a drain; coming in, it spins out of a point. ----
const swirlOut: FxSetup = (st) => (p) => {
  const e = inCubic(p)
  st.set({
    transform: `rotate(${(540 * e).toFixed(1)}deg) scale(${(1 - e).toFixed(3)})`,
    clipPath: p > 0 ? `circle(${lerp(110, 50, seg(p, 0, 0.5)).toFixed(1)}% at 50% 50%)` : '',
    filter: p > 0 && p < 1 ? `blur(${(1.5 * e).toFixed(2)}px)` : '',
  })
}
export const swirl: FxVariant = { in: [650, reverse(swirlOut)], out: [700, swirlOut] }

// ---- Genie: sucked into a point at the bottom of the wall, like a window going to the Dock. ----
const genieOut: FxSetup = (st) => {
  const { w, h } = st, N = 16, bh = h / N
  const ov = st.overlay()
  const tx = st.hostW / 2 - (st.left + w / 2), ty = st.hostH - st.top + 4
  const rows = Array.from({ length: N }, (_, i) => {
    const c = st.clone()
    c.style.clipPath = `inset(${Math.max(0, i * bh - 0.5).toFixed(1)}px 0 ${Math.max(0, h - (i + 1) * bh - 0.5).toFixed(1)}px 0)`
    c.style.transformOrigin = `50% ${((i + 0.5) * bh).toFixed(1)}px`
    return c
  })
  ov.append(...rows)
  st.hide()
  return (p) => {
    const n = inOut(seg(p, 0, 0.5))
    const at = (i: number): [number, number, number] => {
      const y = (i + 0.5) * bh, s = Math.min(1, y / h)
      const m = inOut(seg(p, 0.22 * (1 - s) + 0.12, 0.62 + 0.38 * (1 - s)))
      return [y, m, y + (ty - y) * m]
    }
    rows.forEach((c, i) => {
      const [y, m, Y] = at(i)
      const near = (Y / ty) ** 2 * n
      // each row is stretched to reach the next one, so the sheet stays in one piece
      const sy = Math.max(0.05, (at(i + 1)[2] - Y) / bh) + 0.06
      c.style.transform = `translate(${(tx * near).toFixed(1)}px,${(Y - y).toFixed(1)}px) scale(${(1 - 0.96 * near).toFixed(3)},${sy.toFixed(3)})`
      c.style.display = m >= 1 ? 'none' : ''
    })
  }
}
export const genie: FxVariant = { in: [750, reverse(genieOut)], out: [750, genieOut] }
