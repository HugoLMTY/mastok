/* Effects made of paper: a pushpin, folds, a roll, a dart, a gust, a ball, confetti. */
import { inCubic, inOut, inQuad, lerp, outBack, outCubic, rnd as R, seg, shade, swing, tintUp } from './math'
import { div, reverse, type FxSetup, type FxStage, type FxVariant } from './stage'

// ---- Pin: the note hangs from a pushpin and swings to rest; going out, the pin is pulled and it drops. ----
const pinHead = () => div('position:absolute;left:50%;top:11px;width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff9a8f,#d63a2f 55%,#8e1d16);box-shadow:0 3px 5px rgb(0 0 0 / .35)')
export const pin: FxVariant = {
  in: [950, (st) => {
    const ov = st.overlay(), head = pinHead()
    ov.append(head)
    st.set({ transformOrigin: '50% 11px' })
    return (p) => {
      st.set({ transform: `rotate(${(26 * swing(p, 2.5, 3.6) * (1 - p)).toFixed(2)}deg)`, opacity: seg(p, 0, 0.1) })
      head.style.transform = `translate(-50%,-50%) scale(${lerp(2.4, 1, outBack(seg(p, 0, 0.2)))})`
      head.style.opacity = String(seg(p, 0, 0.08) * (1 - seg(p, 0.86, 1)))
    }
  }],
  out: [800, (st) => {
    const ov = st.overlay(), head = pinHead()
    ov.append(head)
    const dist = st.hostH - st.top + 40
    st.set({ transformOrigin: '10% 5%' })
    return (p) => {
      const pull = seg(p, 0.12, 0.3), hang = outBack(seg(p, 0.26, 0.52)), fall = inQuad(seg(p, 0.46, 1))
      head.style.transform = `translate(-50%,-50%) translateY(${-16 * pull}px) scale(${1 + 0.7 * pull})`
      head.style.opacity = String(seg(p, 0, 0.08) * (1 - pull))
      st.set({ transform: `translateY(${dist * fall}px) rotate(${10 * hang + 26 * fall}deg)`, opacity: 1 - seg(p, 0.9, 1) })
    }
  }],
}

// ---- Fold: folded in two, then in four, then put away; coming in, it unfolds. ----
const foldOut: FxSetup = (st) => {
  const { w, h, radius: r } = st
  const ov = st.overlay(1000)
  const top = st.clone()
  top.style.clipPath = 'inset(0 0 50% 0)'
  const flap = div('position:absolute;inset:0;transform-style:preserve-3d;transform-origin:50% 50%')
  const front = st.clone()
  front.style.clipPath = 'inset(50% 0 0 0)'
  front.style.backfaceVisibility = 'hidden'
  const back = st.sheet(0.07, `left:0;top:${h / 2}px;width:${w}px;height:${h / 2}px;border-radius:0 0 ${r}px ${r}px;transform:rotateX(180deg);backface-visibility:hidden`)
  flap.append(front, back)
  const half = div('position:absolute;inset:0;transform-style:preserve-3d')
  const left = st.sheet(0.07, `left:0;top:0;width:${w / 2}px;height:${h / 2}px;border-radius:${r}px 0 0 0`)
  const flap2 = div(`position:absolute;inset:0;transform-style:preserve-3d;transform-origin:50% 25%`)
  const q = `left:${w / 2}px;top:0;width:${w / 2}px;height:${h / 2}px;backface-visibility:hidden;`
  flap2.append(st.sheet(0.07, q + `border-radius:0 ${r}px 0 0`), st.sheet(0.15, q + `border-radius:${r}px 0 0 0;transform:rotateY(180deg)`))
  half.append(left, flap2)
  ov.append(top, flap, half)
  ov.style.transformOrigin = `${w / 4}px ${h / 4}px`
  st.hide()
  return (p) => {
    const a = inOut(seg(p, 0, 0.42)), b = inOut(seg(p, 0.46, 0.84)), c = inQuad(seg(p, 0.84, 1))
    const second = p > 0.46
    top.style.display = flap.style.display = second ? 'none' : ''
    half.style.display = second ? '' : 'none'
    flap.style.transform = `rotateX(${180 * a}deg)`
    front.style.filter = `brightness(${(1 - 0.3 * Math.sin(a * Math.PI)).toFixed(3)})`
    flap2.style.transform = `rotateY(${-180 * b}deg)`
    ov.style.transform = `scale(${1 - 0.5 * c}) rotate(${-14 * c}deg)`
    ov.style.opacity = String(1 - c)
  }
}
export const fold: FxVariant = { in: [800, reverse(foldOut)], out: [850, foldOut] }

// ---- Roll: unrolled from the top like a blind; going out, rolled back up. ----
const rollTo = (st: FxStage) => {
  const { w, h, radius: r } = st
  const ov = st.overlay()
  const bar = div(`position:absolute;left:-3px;width:${w + 6}px;border-radius:999px;background:linear-gradient(180deg,${shade(st.tint, 0.12)},${tintUp(st.tint, 0.25)} 32%,${shade(st.tint, 0.3)});box-shadow:0 6px 10px rgb(0 0 0 / .28)`)
  ov.append(bar)
  return (k: number, show: number) => {
    const y = k * h, rh = lerp(26, 9, k)
    st.set({ clipPath: k >= 1 ? '' : `inset(0 0 ${(h - y).toFixed(1)}px 0 round ${r}px ${r}px 0 0)` })
    bar.style.top = `${(y - rh * 0.4).toFixed(1)}px`
    bar.style.height = `${rh.toFixed(1)}px`
    bar.style.opacity = String(show * (1 - seg(k, 0.9, 1)))
    bar.style.transform = `scaleX(${lerp(0.4, 1, show)})`
  }
}
export const roll: FxVariant = {
  in: [620, (st) => { const f = rollTo(st); return (p) => f(outCubic(seg(p, 0.08, 1)), seg(p, 0, 0.12)) }],
  out: [620, (st) => { const f = rollTo(st); return (p) => f(1 - inOut(seg(p, 0, 0.86)), 1 - seg(p, 0.84, 1)) }],
}

// ---- Wind: flutters in from the left and settles; going out, a gust carries it off to the right. ----
export const wind: FxVariant = {
  out: [850, (st) => {
    const dist = st.hostW - st.left + 60
    return (p) => {
      const go = inCubic(seg(p, 0.2, 1))
      const shiver = Math.sin(p * 60) * 2.4 * Math.sin(seg(p, 0, 0.3) * Math.PI)
      const y = -Math.sin(go * Math.PI * 0.9) * 50 - go * 30
      st.set({ transform: `perspective(800px) translate(${(go * dist).toFixed(1)}px,${y.toFixed(1)}px) rotate(${(shiver + go * 38).toFixed(2)}deg) rotateY(${(go * 420).toFixed(1)}deg) rotateX(${(go * 40).toFixed(1)}deg)`, opacity: 1 - seg(p, 0.9, 1) })
    }
  }],
}

// ---- Paper plane: folded into a dart that flies off; coming in, the dart lands and unfolds. ----
type Pt = readonly [number, number]
const SQUARE: readonly Pt[] = [[0, 0], [100, 0], [100, 100], [0, 100], [0, 50]]
const DART: readonly Pt[] = [[0, 14], [100, 50], [100, 50], [0, 86], [24, 50]]
const dart = (st: FxStage) => {
  const ov = st.overlay()
  const body = div('position:absolute;inset:0;transform-origin:50% 50%')
  const copy = st.clone()
  const sheet = div(`position:absolute;inset:0;background:linear-gradient(180deg,${tintUp(st.tint, 0.12)} 0 49%,${shade(st.tint, 0.35)} 49% 51%,${shade(st.tint, 0.14)} 51%)`)
  body.append(copy, sheet)
  ov.append(body)
  st.hide()
  const draw = (m: number, x: number, y: number, rot: number) => {
    const e = inOut(m)
    sheet.style.clipPath = `polygon(${SQUARE.map((a, i) => { const b = DART[i] as Pt; return `${lerp(a[0], b[0], e).toFixed(2)}% ${lerp(a[1], b[1], e).toFixed(2)}%` }).join(',')})`
    sheet.style.opacity = String(seg(m, 0, 0.14))
    copy.style.display = m > 0.14 ? 'none' : ''
    body.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${lerp(1, 0.62, e).toFixed(3)},${lerp(1, 0.43, e).toFixed(3)})`
    body.style.filter = e > 0 ? `drop-shadow(0 ${(10 * e).toFixed(1)}px 6px rgb(0 0 0 / ${(0.28 * e).toFixed(2)}))` : ''
  }
  return [draw, ov] as const
}
export const plane: FxVariant = {
  in: [1150, (st) => {
    const [f] = dart(st), x0 = -(st.left + st.w + 30)
    return (p) => {
      const k = outCubic(seg(p, 0, 0.6)), r = 1 - k
      f(1 - seg(p, 0.52, 1), x0 * r, r * r * st.h * 0.8 - Math.sin(k * Math.PI) * 30, lerp(-20, 0, k) + Math.sin(k * Math.PI) * 8)
    }
  }],
  out: [1150, (st) => {
    const [f, ov] = dart(st), dist = st.hostW - st.left + st.w
    const pos = (k: number): Pt => [k * dist, -k * k * st.h * 0.9 + Math.sin(k * Math.PI) * 26]
    return (p) => {
      const k = inQuad(seg(p, 0.38, 1))
      const [x, y] = pos(k), [x2, y2] = pos(k + 0.01)
      f(seg(p, 0, 0.42), x, y, k > 0 ? (Math.atan2(y2 - y, x2 - x) * 180 / Math.PI) * seg(p, 0.38, 0.5) : 0)
      ov.style.opacity = String(1 - seg(p, 0.93, 1))
    }
  }],
}

// ---- Crumple: screwed up into a ball and thrown away; coming in, the ball lands and smooths out. ----
let uid = 0
const crumpleOut: FxSetup = (st) => {
  const id = 'mfx-crumple-' + ++uid
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('width', '0')
  svg.setAttribute('height', '0')
  svg.setAttribute('aria-hidden', 'true')
  svg.style.cssText = 'position:absolute;pointer-events:none'
  svg.innerHTML = `<filter id="${id}" x="-35%" y="-35%" width="170%" height="170%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.026" numOctaves="2" seed="${Math.floor(R() * 999)}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G" result="d"/><feDiffuseLighting in="n" surfaceScale="0" diffuseConstant="1" lighting-color="#fff" result="l"><feDistantLight azimuth="225" elevation="90"/></feDiffuseLighting><feComposite in="l" in2="d" operator="in" result="lc"/><feBlend in="d" in2="lc" mode="multiply"/></filter>`
  document.body.append(svg)
  st.extra(svg)
  const disp = svg.querySelector('feDisplacementMap') as Element, light = svg.querySelector('feDiffuseLighting') as Element
  const dist = st.hostH - st.top + 60
  st.set({ filter: `url(#${id})` })
  return (p) => {
    const a = outCubic(seg(p, 0, 0.55)), t = seg(p, 0.5, 1)
    disp.setAttribute('scale', (95 * a).toFixed(1))
    light.setAttribute('surfaceScale', (6 * a).toFixed(2))
    st.set({
      transform: `translate(${(t * st.w * 0.9).toFixed(1)}px,${(-150 * t + (dist + 150) * t * t).toFixed(1)}px) rotate(${(50 * a + 300 * t).toFixed(1)}deg) scale(${lerp(1, 0.36, a).toFixed(3)})`,
      clipPath: a > 0 ? `circle(${lerp(110, 46, a).toFixed(1)}% at 50% 50%)` : '',
      opacity: 1 - seg(p, 0.93, 1),
    })
  }
}
export const crumple: FxVariant = { out: [950, crumpleOut] }

// ---- Confetti: bursts into squares of paper that fall; coming in, the squares fly up and assemble. ----
const confettiOut: FxSetup = (st) => {
  const { w, h } = st, n = 5
  const ov = st.overlay(900)
  const dist = st.hostH - st.top + 40
  const bits: { box: HTMLElement; vx: number; up: number; rot: number; ax: string; ay: string; wait: number }[] = []
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const box = div(`position:absolute;left:${(c * w) / n}px;top:${(r * h) / n}px;width:${w / n + 0.5}px;height:${h / n + 0.5}px;overflow:hidden`)
      const copy = st.clone()
      copy.style.left = `${(-c * w) / n}px`
      copy.style.top = `${(-r * h) / n}px`
      box.append(copy)
      ov.append(box)
      bits.push({ box, vx: (R() - 0.5) * 150 + (c - (n - 1) / 2) * 34, up: 30 + R() * 80, rot: (R() - 0.5) * 540, ax: R().toFixed(2), ay: R().toFixed(2), wait: R() * 0.22 + (n - 1 - r) * 0.025 })
    }
  }
  st.hide()
  return (p) => {
    for (const o of bits) {
      const k = seg(p, o.wait, Math.min(1, o.wait + 0.72))
      o.box.style.transform = k > 0 ? `translate(${(o.vx * k).toFixed(1)}px,${(-o.up * 2 * k + (dist + o.up * 2) * k * k).toFixed(1)}px) rotate(${(o.rot * k).toFixed(1)}deg) rotate3d(${o.ax},${o.ay},0,${(360 * k).toFixed(1)}deg)` : ''
      o.box.style.opacity = String(1 - seg(k, 0.85, 1))
    }
  }
}
export const confetti: FxVariant = { out: [900, confettiOut] }
