/* Effects that nod to films, cartoons and games, by their gesture alone: no character, name or picture is taken. */
import { inCubic, inOut, inQuad, lerp, outBack, outCubic, rnd as R, seg } from './math'
import { div, reverse, type FxSetup, type FxStage, type FxVariant } from './stage'

// ---- Iris: the circle that closes a cartoon, with its pause before the end. ----
const irisOut: FxSetup = (st) => {
  const { w, h } = st, R0 = Math.hypot(w, h) / 2 + 4
  const ov = st.overlay()
  const ring = div(`position:absolute;left:50%;top:50%;border:3px solid ${st.ink};border-radius:50%;box-sizing:border-box`)
  ov.append(ring)
  return (p) => {
    const r = p < 0.72 ? lerp(R0, 17 + 1.5 * Math.sin(p * 40) * seg(p, 0.5, 0.56), inOut(seg(p, 0, 0.5))) : 17 * (1 - inQuad(seg(p, 0.72, 1)))
    st.set({ clipPath: p > 0 ? `circle(${r.toFixed(1)}px at 50% 50%)` : '' })
    ring.style.width = ring.style.height = `${(2 * r).toFixed(1)}px`
    ring.style.transform = 'translate(-50%,-50%)'
    ring.style.opacity = String(seg(p, 0.02, 0.2) * (r > 1 ? 1 : 0))
  }
}
export const iris: FxVariant = { in: [650, (st) => { const f = irisOut(st); return (p) => f(0.5 * (1 - p)) }], out: [1000, irisOut] }

// ---- Old TV: switched off like a cathode-ray tube, a line then a dot. ----
const crtOut: FxSetup = (st) => (p) => {
  const a = inCubic(seg(p, 0, 0.5)), b = inOut(seg(p, 0.5, 0.86))
  st.set({
    transform: `scale(${lerp(1, 0.02, b).toFixed(3)},${lerp(1, 0.014, a).toFixed(3)})`,
    filter: p > 0 && p < 1 ? `brightness(${(1 + 2.4 * a).toFixed(2)})` : '',
    opacity: 1 - seg(p, 0.86, 1),
  })
}
export const crt: FxVariant = { in: [480, reverse(crtOut)], out: [520, crtOut] }

// ---- Light speed: stretched into a streak and gone; coming in, the streak snaps back into a note. ----
export const warp: FxVariant = {
  in: [520, (st) => {
    const x0 = -(st.left + st.w * 2)
    return (p) => {
      const a = outCubic(seg(p, 0, 0.6)), b = outBack(seg(p, 0.45, 1))
      st.set({ transform: `translateX(${(x0 * (1 - a)).toFixed(1)}px) scale(${lerp(5, 1, b).toFixed(3)},${lerp(0.05, 1, b).toFixed(3)})`, opacity: seg(p, 0, 0.15), filter: p < 1 ? `blur(${(2 * (1 - b)).toFixed(2)}px)` : '' })
    }
  }],
  out: [520, (st) => {
    const dist = st.hostW - st.left + st.w * 2
    return (p) => {
      const back = Math.sin(seg(p, 0, 0.4) * Math.PI), go = inCubic(seg(p, 0.34, 1))
      st.set({ transform: `translateX(${(-14 * back + dist * go).toFixed(1)}px) scale(${(1 - 0.08 * back + 5 * go).toFixed(3)},${(1 + 0.04 * back - 0.95 * go).toFixed(3)})`, filter: go > 0 ? `blur(${(2 * go).toFixed(2)}px)` : '' })
    }
  }],
}

// ---- Crawl: tilts back and scrolls away into the distance, like an opening text in space. ----
export const crawl: FxVariant = {
  out: [1200, (st) => {
    st.set({ transformOrigin: '50% 100%' })
    return (p) => {
      const tilt = inOut(seg(p, 0, 0.3)), go = inQuad(seg(p, 0.2, 1))
      st.set({ transform: `perspective(420px) rotateX(${(60 * tilt).toFixed(1)}deg) translateY(${(-st.h * 5 * go).toFixed(1)}px)`, opacity: 1 - seg(p, 0.6, 1) })
    }
  }],
}

// ---- Snap: turns to dust from one side, the dust drifts away. ----
export const snap: FxVariant = {
  out: [1300, (st) => {
    const { w, h } = st, pad = 150, cell = 5
    const ov = st.overlay()
    const [cv, g] = st.canvas(pad)
    ov.append(cv)
    const bits: { x: number; y: number; t: number; vx: number; vy: number; wob: number; s: number }[] = []
    for (let y = 0; y < h; y += cell) for (let x = 0; x < w; x += cell) bits.push({ x, y, t: (1 - x / w) * 0.55 + R() * 0.1, vx: 50 + R() * 90, vy: -(20 + R() * 80), wob: R() * 6.28, s: cell * (0.5 + R() * 0.6) })
    g.fillStyle = st.tint
    return (p) => {
      const edge = 100 - seg(p, 0, 0.6) * 112
      const mask = `linear-gradient(90deg,#000 ${edge.toFixed(1)}%,transparent ${(edge + 12).toFixed(1)}%)`
      st.set({ maskImage: mask, webkitMaskImage: mask })
      g.wipe()
      for (const o of bits) {
        const a = (p - o.t) / 0.4
        if (a <= 0 || a >= 1) continue
        g.globalAlpha = (1 - a) * 0.9
        const s = o.s * (1 - 0.5 * a)
        g.fillRect(o.x + o.vx * a * a + Math.sin(o.wob + a * 5) * 5, o.y + o.vy * a, s, s)
      }
    }
  }],
}

// ---- Code rain: the note turns into a dark panel of falling green characters, which runs out. ----
const GLYPHS = '0123456789ABCDEF<>+*=/$#'
const rainOut: FxSetup = (st) => {
  const { w, h, radius: r } = st, col = 11, row = 13
  const ov = st.overlay()
  ov.style.cssText += `;border-radius:${r}px;overflow:hidden`
  const [cv, g] = st.canvas(0)
  ov.append(cv)
  const cols = Array.from({ length: Math.ceil(w / col) }, () => ({ y0: -R() * h * 0.9, v: 1.3 + R() * 0.9, len: 5 + Math.floor(R() * 7) }))
  g.font = `600 ${row - 1}px ui-monospace,Menlo,monospace`
  g.textBaseline = 'top'
  return (p) => {
    st.set({ opacity: 1 - seg(p, 0.12, 0.45) })
    g.wipe()
    g.globalAlpha = seg(p, 0, 0.25)
    ov.style.clipPath = `inset(${(inOut(seg(p, 0.62, 1)) * h).toFixed(1)}px 0 0 0 round ${r}px)`
    g.fillStyle = '#04110a'
    g.fillRect(0, 0, w, h)
    const tick = Math.floor(p * 28)
    cols.forEach((c, i) => {
      const head = c.y0 + p * c.v * (h + c.len * row)
      for (let j = 0; j < c.len; j++) {
        const y = Math.floor((head - j * row) / row) * row
        if (y < -row || y > h) continue
        g.globalAlpha = (j ? 1 - j / c.len : 1) * (1 - seg(p, 0.82, 1))
        g.fillStyle = j ? '#27d267' : '#d6ffe3'
        g.fillText(GLYPHS.charAt((i * 7 + Math.floor(y / row) * 13 + tick) % GLYPHS.length), i * col + 1, y)
      }
    })
  }
}
export const rain: FxVariant = { in: [1000, reverse(rainOut)], out: [1100, rainOut] }

// ---- Beam: a shimmering column of light, the note fades in or out inside it. ----
const beamOut: FxSetup = (st) => {
  const { w, h } = st
  const ov = st.overlay()
  const [cv, g] = st.canvas(10)
  ov.append(cv)
  return (p) => {
    const env = Math.sin(p * Math.PI)
    st.set({ opacity: (1 - inOut(seg(p, 0.25, 0.8))) * (1 - 0.25 * env * R()), filter: p > 0 && p < 1 ? `brightness(${(1 + 0.8 * env).toFixed(2)})` : '' })
    g.wipe()
    g.globalAlpha = 0.16 * env
    g.fillStyle = '#bfe4ff'
    g.fillRect(0, -10, w, h + 20)
    g.fillStyle = '#ffffff'
    for (let i = 0; i < 90 * env; i++) {
      g.globalAlpha = 0.35 + R() * 0.65
      g.fillRect(R() * w, R() * (h + 10) - 8, 1.6, 5 + R() * 16)
    }
  }
}
export const beam: FxVariant = { in: [900, reverse(beamOut)], out: [900, beamOut] }

// ---- Pipe: a green pipe comes up under the note, which slides into it (or pops out of it). ----
const pipeOut: FxSetup = (st) => {
  const { w, h } = st, ph = 74
  const ov = st.overlay()
  const well = div(`position:absolute;left:-20px;top:${h + 6}px;width:${w + 40}px;height:${ph + 6}px;overflow:hidden`)
  const green = 'linear-gradient(90deg,#17782f,#63d874 28%,#2fa84a 62%,#0f5a22)'
  const pipe = div('position:absolute;inset:0')
  pipe.append(
    div(`position:absolute;left:14px;right:14px;top:22px;bottom:0;background:${green};border:2px solid #0b3a17;border-bottom:0`),
    div(`position:absolute;left:4px;right:4px;top:0;height:24px;background:${green};border:2px solid #0b3a17;border-radius:4px`),
  )
  well.append(pipe)
  ov.append(well)
  return (p) => {
    const up = outBack(seg(p, 0, 0.22)) * (1 - inQuad(seg(p, 0.84, 1)))
    const k = inOut(seg(p, 0.24, 0.8))
    const ty = k * (h + 12)
    pipe.style.transform = `translateY(${((1 - up) * (ph + 8)).toFixed(1)}px)`
    st.set({
      transform: `translateY(${ty.toFixed(1)}px) scaleX(${(1 - 0.1 * seg(p, 0.24, 0.4)).toFixed(3)})`,
      clipPath: k > 0 ? `inset(-60px -60px ${Math.max(0, ty - 8).toFixed(1)}px -60px)` : '',
    })
  }
}
export const pipe: FxVariant = { in: [950, reverse(pipeOut)], out: [950, pipeOut] }

// ---- Blade: a glowing line cuts the note slantwise, the top slides off, the rest drops. ----
export const blade: FxVariant = {
  out: [900, (st) => {
    const { w, h } = st
    const ov = st.overlay()
    const a = st.clone(), b = st.clone()
    a.style.clipPath = 'polygon(0 0,100% 0,100% 38%,0 62%)'
    b.style.clipPath = 'polygon(0 62%,100% 38%,100% 100%,0 100%)'
    const len = Math.hypot(w, h * 0.24) + 30, ang = (Math.atan2(-h * 0.24, w) * 180) / Math.PI
    const beam = div(`position:absolute;left:-15px;top:${h * 0.62 + 3}px;width:${len}px;height:4px;margin-top:-2px;border-radius:4px;background:#fff;box-shadow:0 0 6px 2px #9fe8ff,0 0 18px 6px #2bb8ff;transform-origin:0 50%`)
    ov.append(a, b, beam)
    st.hide()
    const dist = st.hostH - st.top + 40
    return (p) => {
      const cut = outCubic(seg(p, 0, 0.22)), slide = inQuad(seg(p, 0.26, 0.9)), drop = inQuad(seg(p, 0.5, 1))
      beam.style.transform = `rotate(${ang.toFixed(2)}deg) scaleX(${cut.toFixed(3)})`
      beam.style.opacity = String(1 - seg(p, 0.22, 0.4))
      a.style.transform = `translate(${(-w * 1.1 * slide).toFixed(1)}px,${(h * 0.264 * slide + dist * 0.5 * slide * slide).toFixed(1)}px) rotate(${(-8 * slide).toFixed(1)}deg)`
      b.style.transform = `translateY(${(dist * drop).toFixed(1)}px) rotate(${(6 * drop).toFixed(1)}deg)`
      ov.style.opacity = String(1 - seg(p, 0.92, 1))
    }
  }],
}

// ---- Lines: built from falling rows, in steps; going out, the rows flash and clear from the bottom. ----
const rowsOf = (st: FxStage, N: number): [HTMLElement[], number] => {
  const { h } = st, bh = h / N
  const ov = st.overlay()
  const rows = Array.from({ length: N }, (_, i) => {
    const c = st.clone()
    c.style.clipPath = `inset(${Math.max(0, i * bh - 0.5).toFixed(1)}px 0 ${Math.max(0, h - (i + 1) * bh - 0.5).toFixed(1)}px 0)`
    return c
  })
  ov.append(...rows)
  st.hide()
  return [rows, bh]
}
export const lines: FxVariant = {
  in: [1000, (st) => {
    const N = 5, [rows] = rowsOf(st, N), y0 = -(st.top + st.h)
    return (p) => rows.forEach((c, i) => {
      const j = N - 1 - i, k = seg(p, j * 0.17, j * 0.17 + 0.3)
      c.style.transform = `translateY(${(y0 * (1 - Math.floor(k * 7) / 7)).toFixed(1)}px)`
      c.style.display = k > 0 ? '' : 'none'
      c.style.filter = k >= 1 ? `brightness(${(1 + 1.2 * (1 - seg(p, j * 0.17 + 0.3, j * 0.17 + 0.4))).toFixed(2)})` : ''
    })
  }],
  out: [1000, (st) => {
    const N = 5, [rows, bh] = rowsOf(st, N), step = 0.19
    return (p) => rows.forEach((c, i) => {
      const j = N - 1 - i, t = j * step
      const flash = seg(p, t, t + step * 0.7)
      let fallen = 0
      for (let q = 0; q < j; q++) fallen += outCubic(seg(p, q * step + step * 0.7, (q + 1) * step))
      c.style.transform = `translateY(${(fallen * bh).toFixed(1)}px)`
      c.style.filter = flash > 0 && flash < 1 ? `brightness(${Math.floor(flash * 4) % 2 ? 1 : 2.4})` : ''
      c.style.display = flash >= 1 ? 'none' : ''
    })
  }],
}

// ---- Burn: this note will self-destruct, it burns away from a corner with a glowing edge. ----
export const burn: FxVariant = {
  out: [1200, (st) => {
    const { w, h, radius: r } = st, R1 = Math.hypot(w, h) * 1.06
    const ov = st.overlay()
    ov.style.cssText += `;border-radius:${r}px;overflow:hidden`
    const edge = div('position:absolute;inset:0')
    ov.append(edge)
    return (p) => {
      const x = inOut(seg(p, 0, 0.92)) * R1
      const mask = `radial-gradient(circle at 100% 100%,transparent ${x.toFixed(1)}px,#000 ${(x + 2).toFixed(1)}px)`
      st.set({ maskImage: mask, webkitMaskImage: mask })
      const fl = 1 + 2 * Math.sin(p * 90)
      edge.style.background = `radial-gradient(circle at 100% 100%,transparent ${(x - 3).toFixed(1)}px,#ffd27a ${x.toFixed(1)}px,#f0541e ${(x + 4 + fl).toFixed(1)}px,rgb(40 18 6 / .85) ${(x + 10 + fl).toFixed(1)}px,transparent ${(x + 26).toFixed(1)}px)`
      edge.style.opacity = String(seg(p, 0, 0.06) * (1 - seg(p, 0.9, 1)))
    }
  }],
}

// ---- Comic: pops in behind a "POP !" burst; going out, it is knocked off the wall with a "PAF !". ----
const burst = (st: FxStage, word: string, fill: string) => {
  const s = st.w * 0.85, pts: string[] = []
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * 2 * Math.PI, rad = i % 2 ? 31 + R() * 5 : 47 + R() * 3
    pts.push(`${(50 + Math.cos(a) * rad).toFixed(1)},${(50 + Math.sin(a) * rad).toFixed(1)}`)
  }
  const d = div(`position:absolute;left:50%;top:50%;width:${s}px;height:${s}px;margin:${-s / 2}px 0 0 ${-s / 2}px`)
  d.innerHTML = `<svg viewBox="0 0 100 100" width="100%" height="100%"><polygon points="${pts.join(' ')}" fill="${fill}" stroke="#111" stroke-width="2.2" stroke-linejoin="round"/><text x="50" y="58" text-anchor="middle" font-family="Impact,'Arial Black',sans-serif" font-size="24" font-style="italic" fill="#fff" stroke="#111" stroke-width="1.4" paint-order="stroke" transform="rotate(-8 50 50)">${word}</text></svg>`
  return d
}
export const comic: FxVariant = {
  in: [650, (st) => {
    const ov = st.overlay(), star = burst(st, 'POP !', '#ffd400')
    ov.append(star)
    return (p) => {
      st.set({ transform: `scale(${outBack(seg(p, 0.2, 0.75)).toFixed(3)}) rotate(${(-8 * (1 - seg(p, 0.2, 0.75))).toFixed(1)}deg)`, opacity: seg(p, 0.2, 0.3) })
      star.style.transform = `scale(${(outBack(seg(p, 0, 0.3)) * (1 + 0.25 * seg(p, 0.45, 1))).toFixed(3)}) rotate(${(10 * p).toFixed(1)}deg)`
      star.style.opacity = String(1 - seg(p, 0.5, 0.95))
    }
  }],
  out: [700, (st) => {
    const ov = st.overlay(), star = burst(st, 'PAF !', '#ff4b3a')
    ov.append(star)
    const dist = st.hostW - st.left + st.w
    return (p) => {
      const hit = seg(p, 0.18, 1), go = hit * (2 - hit)
      st.set({ transform: `translate(${(dist * go).toFixed(1)}px,${(-st.h * 1.2 * go + 60 * hit * hit).toFixed(1)}px) rotate(${(520 * go).toFixed(1)}deg) scale(${(1 - 0.6 * go).toFixed(3)})`, opacity: 1 - seg(p, 0.8, 1) })
      star.style.transform = `scale(${outBack(seg(p, 0.04, 0.26)).toFixed(3)})`
      star.style.opacity = String(seg(p, 0.04, 0.1) * (1 - seg(p, 0.6, 0.95)))
    }
  }],
}
