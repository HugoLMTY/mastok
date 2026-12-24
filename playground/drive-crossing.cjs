// Drives the playground page `?crossing=real&side=left|right` (real gesture-os crossing, mastok's MCrossing) in two
// windows of one headed Chromium. Start the playground's vite first, then:
//   BASE=http://127.0.0.1:5199/ node drive-crossing.cjs [folder for screenshots]
// Needs Playwright with a Chromium, python3 and libXtst. Restarts itself under `xvfb-run` when there is no display.
// Modelled on gesture-os's examples/crossing/check.cjs. Every check is recorded; a failed one does not stop the run.
// Every mouse move, button, wheel step and key is sent to the X server (XTest): the X pointer under a real Pointer
// Lock, no input injected through the browser's protocol.
const fs = require('node:fs')
const path = require('node:path')
const { spawn, spawnSync } = require('node:child_process')
const has = (cmd) => spawnSync('which', [cmd]).status === 0
if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.CROSSING_XVFB && has('xvfb-run')) {
  const r = spawnSync('xvfb-run', ['-a', '-s', '-screen 0 2000x1000x24', process.execPath, __filename, ...process.argv.slice(2)],
    { stdio: 'inherit', env: { ...process.env, CROSSING_XVFB: '1' } })
  process.exit(r.status ?? 1)
}
const { chromium } = require('playwright')
const BASE = process.env.BASE ?? 'http://127.0.0.1:5199/'
const W = 900, H = 600
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
const info = (...a) => console.log('      ', ...a)

/** A small XTest server: one command per line. */
function xtest() {
  const code = `
import ctypes, sys
x = ctypes.CDLL("libX11.so.6"); t = ctypes.CDLL("libXtst.so.6")
x.XOpenDisplay.restype = ctypes.c_void_p; d = ctypes.c_void_p(x.XOpenDisplay(None))
x.XStringToKeysym.restype = ctypes.c_ulong; x.XKeysymToKeycode.argtypes = [ctypes.c_void_p, ctypes.c_ulong]
x.XFlush.argtypes = [ctypes.c_void_p]
t.XTestFakeKeyEvent.argtypes = [ctypes.c_void_p, ctypes.c_uint, ctypes.c_int, ctypes.c_ulong]
t.XTestFakeMotionEvent.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_ulong]
t.XTestFakeRelativeMotionEvent.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_int, ctypes.c_ulong]
t.XTestFakeButtonEvent.argtypes = [ctypes.c_void_p, ctypes.c_uint, ctypes.c_int, ctypes.c_ulong]
for line in sys.stdin:
    a = line.split()
    if a[0] == "move": t.XTestFakeMotionEvent(d, -1, int(a[1]), int(a[2]), 0)
    elif a[0] == "rel": t.XTestFakeRelativeMotionEvent(d, int(a[1]), int(a[2]), 0)
    elif a[0] == "button": t.XTestFakeButtonEvent(d, int(a[1]), int(a[2]), 0)
    elif a[0] == "key":
        k = x.XKeysymToKeycode(d, x.XStringToKeysym(a[1].encode()))
        t.XTestFakeKeyEvent(d, k, 1, 0); t.XTestFakeKeyEvent(d, k, 0, 0)
    x.XFlush(d); print("ok", flush=True)
`
  const p = spawn('python3', ['-I', '-u', '-c', code], { stdio: ['pipe', 'pipe', 'inherit'] })
  const waiting = []
  p.stdout.on('data', (d) => { for (const _ of String(d).trim().split('\n')) waiting.shift()?.() })
  return {
    send: (...a) => new Promise((r) => { waiting.push(r); p.stdin.write(a.join(' ') + '\n') }),
    close: () => p.stdin.end(),
  }
}

async function run(scheme, shots, X) {
  console.log(`\n=== ${scheme} ===`)
  const browser = await chromium.launch({ headless: false })
  const context = await browser.newContext({ viewport: { width: W, height: H }, colorScheme: scheme })
  const problems = []
  const url = (side, extra) => `${BASE}?crossing=real&side=${side}${scheme === 'light' ? '&light' : ''}${extra}`
  // two WINDOWS: `context.newPage()` twice gives two tabs of one window, and the hidden one gets no animation frame
  context.on('page', (page) => {
    const side = () => (page.url().includes('side=right') ? 'right' : 'left')
    page.on('pageerror', (e) => problems.push(`${side()}: ${e.stack}`))
    page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !m.location().url.endsWith('favicon.ico')) problems.push(`${side()} console.${m.type()}: ${m.text()}`) })
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) problems.push(`${side()}: ${r.status()} ${r.url()}`) })
  })
  const open = async (extra) => {
    const left = await context.newPage()
    await left.goto(url('left', extra))
    const popup = context.waitForEvent('page')
    await left.evaluate((u) => { window.open(u, '_blank', 'popup,left=1000,top=0,width=900,height=600') }, url('right', extra))
    const right = await popup
    await right.waitForLoadState()
    return [left, right]
  }
  const origin = new Map()                                  // page -> where its viewport starts on the X screen
  const place = async (p, x) => {
    const c = await context.newCDPSession(p)
    const { windowId } = await c.send('Browser.getWindowForTarget')
    await c.send('Browser.setWindowBounds', { windowId, bounds: { left: x, top: 0 } })
  }
  const calibrate = async (p, x) => {
    await p.evaluate(() => { window.last = null; addEventListener('pointermove', (e) => { window.last = [e.screenX - e.clientX, e.screenY - e.clientY] }, true) })
    let o = null
    for (let i = 0; i < 10 && !o; i++) {
      await X.send('move', x + 300 + i * 7, 300); await sleep(150); await X.send('move', x + 450, 420 + i); await sleep(250)
      o = await p.evaluate(() => window.last)
    }
    if (!o) throw new Error(`the X pointer does not reach the window at ${x}: ${await p.evaluate(() => JSON.stringify([screenX, screenY, outerWidth, outerHeight, document.visibilityState]))}`)
    origin.set(p, o)
    info('viewport origin on the X screen:', o.join(','))
  }
  const both = async (extra) => {
    const [left, right] = await open(extra)
    await place(left, 0); await place(right, 1000)          // side by side, as two windows on a desk
    await sleep(300)
    const ids = []
    for (const p of [left, right]) ids.push((await (await context.newCDPSession(p)).send('Browser.getWindowForTarget')).windowId)
    ok(ids[0] !== ids[1], 'the two pages share a window')
    for (const p of [left, right]) await p.waitForFunction(() => window.demoState?.().neighbours.length === 1, null, { polling: 100, timeout: 20000 })
    await sleep(500)
    await right.bringToFront(); await calibrate(right, 1000)
    await left.bringToFront(); await calibrate(left, 0)
    return [left, right]
  }
  const state = (p) => p.evaluate(() => window.demoState())
  const until = (p, fn, arg, timeout = 3000) => p.waitForFunction(fn, arg, { timeout, polling: 20 }).catch(async (e) => {
    const s = await p.evaluate(() => window.demoState())
    throw new Error(`${e.message.split('\n')[0]} (${s.state}, locked ${s.locked}, waiting for ${String(fn).slice(0, 90)})`)
  })
  // Home again. The browser puts the pointer back where it was, against the edge: the state may be `near`, not `idle`.
  const atHome = (p) => until(p, () => !['away', 'asking'].includes(window.demoState().state) && !window.demoState().locked)
  const eq = (a, b, what) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what}: got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`) }
  const ok = (c, what) => { if (!c) throw new Error(what) }
  const check = async (input, name, fn) => {
    try { await fn(); results.push([scheme, 'ok', input, name]); console.log(`  ok   [${input}] ${name}`) }
    catch (e) { results.push([scheme, 'FAIL', input, name]); console.log(`  FAIL [${input}] ${name}\n         ${e.message.split('\n')[0]}`) }
  }
  const shot = async (page, name) => { if (shots) await page.screenshot({ path: path.join(shots, `${name}-${scheme}.png`) }) }
  const text = (p, sel) => p.evaluate((s) => document.querySelector(s)?.textContent.trim().replace(/\s+/g, ' ') ?? null, sel)
  const rect = (p, sel) => p.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom } : null }, sel)

  /** The X pointer at (x, y) of that page's viewport. */
  const ptr = async (p, x, y) => { const o = origin.get(p); await X.send('move', Math.round(o[0] + x), Math.round(o[1] + y)); await sleep(70) }
  const press = async (b = 1) => { await X.send('button', b, 1); await sleep(40) }
  const release = async (b = 1) => { await X.send('button', b, 0); await sleep(80) }
  const click = async () => { await press(); await release() }
  const rel = async (dx, dy) => { await X.send('rel', Math.round(dx), Math.round(dy)) }
  const key = async (k) => { await X.send('key', k); await sleep(60) }

  // ---- the dwell line, on a slowed edge (dwell=2000) so it can be photographed ----
  {
    const [left, right] = await both('&dwell=2000')
    await check('xtest', 'dwell=2000: the line fills along the edge over the dwell, then the lock', async () => {
      await ptr(left, 450, 300); await click()
      await ptr(left, W - 1, 300)
      await sleep(900)
      await shot(left, 'dwell-left')
      const line = await left.evaluate(() => { const l = document.querySelector('.mx-line'); return l && { duration: getComputedStyle(l).animationDuration, h: Math.round(l.getBoundingClientRect().height) } })
      info('line about 1 s into 2:', JSON.stringify(line))
      ok(line && line.duration === '2s' && line.h > 100 && line.h < 280, 'line not partly filled')
      await until(left, () => window.demoState().state === 'away', null, 4000)
    })
    await left.close(); await right.close()
  }

  const [left, right] = await both('')
  const guest = async () => (await state(right)).guests[0]
  /** Relative motion of the locked X pointer until the guest is on (x, y) of the right page. */
  const guestTo = async (x, y, p = right) => {
    let g
    for (let i = 0; i < 60; i++) {
      g = (await state(p)).guests[0]
      ok(g, 'no guest')
      const dx = x - g.x, dy = y - g.y
      if (Math.abs(dx) < 1.5 && Math.abs(dy) < 1.5) return sleep(150)
      await rel(Math.max(-60, Math.min(60, dx)), Math.max(-60, Math.min(60, dy)))
      await sleep(60)
    }
    throw new Error(`guest stayed at ${g.x},${g.y}, wanted ${x},${y}`)
  }
  const centre = async (sel, p = right) => { const r = await rect(p, sel); return [Math.round(r.x + r.w / 2), Math.round(r.y + r.h / 2)] }
  const listen = (p) => p.evaluate(() => { window.seen = []; for (const t of ['click', 'pointerdown', 'pointerup', 'wheel', 'mousedown']) document.addEventListener(t, (e) => window.seen.push(e.type)) })
  const heard = () => left.evaluate(() => window.seen.splice(0))
  const home = async (p = left, dx = -40) => {
    for (let i = 0; i < 60 && (await state(p)).state === 'away'; i++) { await rel(dx, 0); await sleep(30) }
    await atHome(p)
    await sleep(300)
  }
  const cross = async () => {
    await ptr(left, W / 2, 300); await ptr(left, W - 1, 300)
    await until(left, () => ['away', 'blocked'].includes(window.demoState().state))
    if ((await state(left)).state === 'blocked') { info('(blocked: clicking)'); await sleep(1400); await click() }
    await until(left, () => window.demoState().state === 'away')
    await sleep(400)
  }

  await ptr(left, 450, 300); await click()
  await listen(left)

  await check('xtest', 'near the right edge: state near, hint "Vers Écran de droite", clear of the pointer', async () => {
    await ptr(left, W - 20, 300); await sleep(350)
    eq((await state(left)).state, 'near', 'state')
    eq(await text(left, '.mx-hint--right .mx-label__text'), 'Vers Écran de droite', 'label')
    const r = await rect(left, '.mx-label')
    info('label box', JSON.stringify(r), `pointer ${W - 20},300`)
    ok(r.b < 300 - 12 && r.r <= W && r.x >= 0, 'label over the pointer or off screen')
    eq(await left.locator('.mx-line').count(), 0, 'dwell line while not against')
    await shot(left, 'hint-left'); await shot(right, 'hint-right')
  })
  await check('xtest', 'near the top of the edge the label goes below the pointer', async () => {
    await ptr(left, W - 20, 30); await sleep(350)
    const r = await rect(left, '.mx-label')
    info('label box', JSON.stringify(r), `pointer ${W - 20},30`)
    ok(r.y > 30 + 12, 'label not below')
    await shot(left, 'hint-top-left')
    await ptr(left, W - 20, 300)
  })
  await check('xtest', 'button held against the edge: no crossing', async () => {
    await press()
    await ptr(left, W - 1, 300); await sleep(700)
    const l = await left.evaluate(() => { const l = document.querySelector('.mx-line'); return l && Math.round(l.getBoundingClientRect().height) })
    info(`state ${(await state(left)).state}; .mx-line ${l === null ? 'absent' : `drawn, ${l} px high, with no dwell running`}`)
    await shot(left, 'held-against-left')
    eq((await state(left)).state, 'near', 'state')
    await ptr(left, W - 60, 300); await release(); await heard()
  })

  await check('xtest', 'against the edge: locked, one guest on the right at the same height, drawn by MPresenceCursors', async () => {
    await ptr(left, W / 2, 300); await ptr(left, W - 1, 300)
    await until(left, () => window.demoState().state === 'away')
    await sleep(400)
    ok((await state(left)).locked, 'not locked')
    const g = (await state(right)).guests
    eq(g.length, 1, 'guests')
    info(`guest at ${g[0].x},${g[0].y}; .mp-cursor ${JSON.stringify(await rect(right, '.mp-cursor'))}`)
    ok(g[0].x === 6 && Math.abs(g[0].y - 300) < 4, `guest at ${g[0].x},${g[0].y}`)
    eq(await right.locator('.mp-cursor').count(), 1, '.mp-cursor')
    eq(await text(right, '.mp-cursor__label'), 'Écran de gauche', 'name')
    await heard()
  })
  await check('xtest', 'away notice on the left page', async () => {
    eq(await text(left, '.mx-notice__main'), 'Votre curseur est sur Écran de droite', 'main')
    eq(await text(left, '.mx-notice__back'), 'Échap pour revenir', 'back')
    eq(await left.locator('.mx-hint').count(), 0, 'hint still there')
    info('notice box', JSON.stringify(await rect(left, '.mx-notice')))
  })

  await check('xtest', 'the .mp-cursor moves by what the mouse moved, and sits on guests()[0]', async () => {
    await guestTo(100, 300)
    const a = await rect(right, '.mp-cursor'), g0 = await guest()
    for (let i = 0; i < 12; i++) { await rel(10, i % 2 ? 3 : 2); await sleep(25) }
    await sleep(250)
    const b = await rect(right, '.mp-cursor'), g = await guest()
    info(`mouse +120,+30; guests()[0] +${g.x - g0.x},+${g.y - g0.y}; .mp-cursor +${b.x - a.x},+${b.y - a.y}`)
    ok(Math.abs(g.x - g0.x - 120) < 1.5 && Math.abs(g.y - g0.y - 30) < 1.5, 'guest delta differs from the mouse')
    ok(Math.abs(b.x - g.x) < 1 && Math.abs(b.y - g.y) < 1, '.mp-cursor not on the guest')
    const tip = await right.evaluate(() => {
      const p = document.querySelector('.mp-cursor__arrow path'), m = p.getScreenCTM(), len = p.getTotalLength()
      let best = null
      for (let i = 0; i <= 400; i++) { const q = p.getPointAtLength(len * i / 400).matrixTransform(m); if (!best || q.x + q.y < best.x + best.y) best = q }
      return { x: best.x, y: best.y }
    })
    info(`the drawn arrow tip (path) is at +${(tip.x - g.x).toFixed(1)},+${(tip.y - g.y).toFixed(1)} px from the point where the click lands`)
  })

  await check('xtest', 'gliding: sampled every frame over 60 moves of 6 px, one every 16 ms or so', async () => {
    await guestTo(150, 450)
    await right.evaluate(() => {
      window.samples = []; window.stop = false
      const step = () => { const el = document.querySelector('.mp-cursor'); if (el) window.samples.push([performance.now(), el.getBoundingClientRect().x, window.demoState().guests[0].x]); if (!window.stop) requestAnimationFrame(step) }
      requestAnimationFrame(step)
    })
    await sleep(150)
    for (let i = 0; i < 60; i++) { await rel(6, 0); await sleep(16) }
    await sleep(300)
    const s = await right.evaluate(() => { window.stop = true; return window.samples })
    const steps = s.slice(1).map((v, i) => v[1] - s[i][1])
    const first = steps.findIndex((d) => d > 0.3), last = steps.length - 1 - [...steps].reverse().findIndex((d) => d > 0.3)
    const run = steps.slice(first, last + 1)
    const dts = s.slice(1).map((v, i) => v[0] - s[i][0]).sort((a, b) => a - b)
    const lag = Math.max(...s.map((v) => Math.abs(v[2] - v[1])))
    info(`${s.length} frames, median interval ${dts[dts.length >> 1].toFixed(1)} ms; the move spans ${run.length} frames`)
    info('drawn x step per frame:', run.map((d) => Math.round(d)).join(' '))
    info(`largest step ${Math.max(...run).toFixed(1)} px; still frames inside the move ${run.filter((d) => d < 0.3).length}; backward steps ${run.filter((d) => d < -0.3).length}; drawn behind the model by at most ${lag.toFixed(1)} px; total ${(s[s.length - 1][1] - s[0][1]).toFixed(0)} px`)
    ok(Math.max(...run) <= 20 && run.every((d) => d > -0.3) && Math.abs(s[s.length - 1][1] - s[0][1] - 360) < 2, 'jumps, backward steps or lost movement')
  })

  await check('xtest', 'click: counts on the right, nothing on the left (no click, pointerdown or mousedown heard)', async () => {
    await heard()
    await guestTo(...await centre('#one'))
    eq(await right.locator('#one').getAttribute('data-gos-air'), 'over', 'data-gos-air')
    await shot(right, 'away-right'); await shot(left, 'away-left')
    await click()
    eq((await state(right)).counts.one, 1, 'right count')
    eq((await state(left)).counts.one, 0, 'left count')
    eq(await heard(), [], 'left heard')
  })
  await check('xtest', 'data-down on the .mp-cursor while pressed, gone on release', async () => {
    await guestTo(...await centre('#two'))
    await press(); await sleep(200)
    eq(await right.locator('.mp-cursor').getAttribute('data-down'), '', 'data-down')
    await shot(right, 'pressed-right')
    await release(); await sleep(200)
    eq(await right.locator('.mp-cursor').getAttribute('data-down'), null, 'data-down after')
    eq((await state(right)).counts.two, 1, 'two')
  })
  await check('xtest', 'range: click takes the value, then a drag moves it', async () => {
    const r = await rect(right, '#range')
    await guestTo(Math.round(r.x + r.w * 0.75), Math.round(r.y + r.h / 2)); await click()
    const v = (await state(right)).level
    await press(); await guestTo(Math.round(r.x + r.w * 0.25), Math.round(r.y + r.h / 2)); await release()
    const w = (await state(right)).level
    info(`click at 75 % -> ${v}, drag to 25 % -> ${w}`)
    ok(Math.abs(v - 75) <= 3 && Math.abs(w - 25) <= 3, 'values')
  })
  await check('xtest', 'checkbox', async () => {
    await guestTo(...await centre('#check')); await click()
    eq((await state(right)).checked, true, 'right'); eq((await state(left)).checked, false, 'left')
  })
  await check('xtest', 'wheel (X buttons 5) scrolls the right list only', async () => {
    await heard()
    await guestTo(...await centre('#list'))
    for (let i = 0; i < 3; i++) { await press(5); await release(5) }
    await until(right, () => window.demoState().scroll > 50)
    await sleep(100)
    info(`right scrollTop ${(await state(right)).scroll}, left ${(await state(left)).scroll}`)
    eq((await state(left)).scroll, 0, 'left'); eq(await heard(), [], 'left heard')
  })
  await check('xtest', 'MFloat (mastok): its button counts', async () => {
    await guestTo(...await centre('#mbtn')); await click()
    eq((await state(right)).counts.mbtn, 1, 'mbtn'); eq((await state(left)).counts.mbtn, 0, 'left')
  })
  await check('xtest', 'MFloat (mastok): dragged by its bar with the guest', async () => {
    const a = (await state(right)).float
    const [bx, by] = await centre('.m-float__bar')
    await guestTo(bx, by); await press(); await guestTo(bx - 120, by + 140); await release(); await sleep(500)
    const b = (await state(right)).float
    info(`float ${Math.round(a.x)},${Math.round(a.y)} -> ${Math.round(b.x)},${Math.round(b.y)} for a drag of -120,+140`)
    ok(b.x - a.x < -60 && b.y - a.y > 60, 'not moved')
  })

  const focusOf = (p) => p.evaluate(() => document.activeElement?.id || document.activeElement?.tagName)
  await check('xtest', 'report: <select>', async () => {
    await guestTo(...await centre('#select')); await click(); await sleep(200)
    await shot(right, 'select-right')
    info(`after a guest click: right focus ${await focusOf(right)}, value ${(await state(right)).room}`)
    await key('Down')
    info(`after Down on the sender's keyboard: right value ${(await state(right)).room}, state ${(await state(left)).state}`)
  })
  await check('xtest', 'report: text input', async () => {
    await guestTo(...await centre('#text')); await click()
    info(`after a guest click: right focus ${await focusOf(right)}, left focus ${await focusOf(left)}`)
    for (const k of 'abc') await key(k)
    info(`typed "abc" while away: right "${(await state(right)).text}", left "${(await state(left)).text}"`)
  })

  await check('xtest', 'pushed back through the edge: home, unlocked, no guest, no notice', async () => {
    await home()
    eq((await state(right)).guests.length, 0, 'guests'); eq(await right.locator('.mp-cursor').count(), 0, '.mp-cursor'); eq(await left.locator('.mx-notice').count(), 0, 'notice')
  })
  await check('xtest', 'report: just home, against the edge again', async () => {
    await left.evaluate(() => { window.moves = []; addEventListener('pointermove', (e) => window.moves.push([e.clientX, e.clientY]), true) })
    await sleep(400)
    info('pointer events on the left since the return, with no motion sent:', JSON.stringify(await left.evaluate(() => window.moves)))
    await ptr(left, W - 8, 300); await ptr(left, W - 1, 300); await sleep(600)
    const s = (await state(left)).state
    info(`state ${s}; .mx-line ${await left.locator('.mx-line').count() ? 'drawn' : 'absent'}${s === 'near' ? ' (no dwell: not re-armed)' : ''}`)
    if (s === 'away') await home()
  })
  await check('xtest', 'away from the edge and back: crosses again, no click needed', async () => {
    await ptr(left, W / 2, 300); await ptr(left, W - 1, 300)
    await until(left, () => window.demoState().state === 'away')
    await sleep(300)
  })
  await check('xtest', 'Escape on the X keyboard: the lock is released, the cursor comes home', async () => {
    await key('Escape')
    await atHome(left)
    await sleep(500)
    info(`state ${(await state(left)).state}; hint ${await left.locator('.mx-hint').count()}, .mx-line ${await left.locator('.mx-line').count()}`)
    await shot(left, 'after-escape-left')
    eq((await state(right)).guests.length, 0, 'guests'); eq(await left.locator('.mx-notice').count(), 0, 'notice')
  })
  await check('xtest', 'after Escape the next crossing is blocked: "Cliquer pour passer sur Écran de droite"', async () => {
    await ptr(left, W / 2, 300); await ptr(left, W - 1, 300)
    await until(left, () => window.demoState().state === 'blocked')
    await sleep(800)
    eq(await text(left, '.mx-label__text'), 'Cliquer pour passer sur Écran de droite', 'label')
    info('label box', JSON.stringify(await rect(left, '.mx-label')), `pointer ${W - 1},300; .mx-line elements: ${await left.locator('.mx-line').count()}`)
    eq((await state(right)).guests.length, 0, 'guests')
    await shot(left, 'blocked-left')
  })
  await check('xtest', 'a click crosses, and is swallowed', async () => {
    await sleep(1400)
    await heard()
    await click()
    await until(left, () => window.demoState().state === 'away')
    eq(await heard(), [], 'left heard')
    await home()
  })

  await check('xtest', 'the other direction: right page to left page', async () => {
    await sleep(1400)
    await right.bringToFront(); await sleep(200)
    await ptr(right, 450, 300); await click()
    await ptr(right, 20, 300); await sleep(350)
    eq(await text(right, '.mx-hint--left .mx-label__text'), 'Vers Écran de gauche', 'label')
    await shot(right, 'reverse-hint-right')
    await ptr(right, 0, 300)
    await until(right, () => ['away', 'blocked'].includes(window.demoState().state))
    if ((await state(right)).state === 'blocked') { info('(blocked: clicking)'); await sleep(1400); await click() }
    await until(right, () => window.demoState().state === 'away')
    await sleep(400)
    const g = (await state(left)).guests[0]
    ok(g && g.x === W - 1 - 6 && Math.abs(g.y - 300) < 4, `guest ${JSON.stringify(g)}`)
    eq(await text(left, '.mp-cursor__label'), 'Écran de droite', 'name')
    eq(await text(right, '.mx-notice__main'), 'Votre curseur est sur Écran de gauche', 'notice')
    info('label of a guest at the right edge:', JSON.stringify(await rect(left, '.mp-cursor__label')), `viewport width ${W}`)
    await shot(left, 'reverse-guest-left'); await shot(right, 'reverse-away-right')
    await guestTo(...await centre('#two', left), left)
    const before = (await state(left)).counts.two, mine = (await state(right)).counts.two
    await click()
    eq((await state(left)).counts.two, before + 1, 'left count'); eq((await state(right)).counts.two, mine, 'right count')
    await home(right, 40)
    eq((await state(left)).guests.length, 0, 'guests')
  })

  await check('-', 'no console error, warning, page error or failed request on either page', async () => { eq(problems, [], 'problems') })
  await browser.close()
}

;(async () => {
  const shots = process.argv[2]
  if (shots) fs.mkdirSync(shots, { recursive: true })
  const X = xtest()
  try { for (const scheme of ['dark', 'light']) await run(scheme, shots, X) }
  catch (e) { console.error(e); process.exitCode = 1 }
  finally {
    X.close()
    const bad = results.filter((r) => r[1] !== 'ok')
    console.log(`\n${results.length - bad.length}/${results.length} checks passed`)
    for (const b of bad) console.log('  FAIL', b.join(' | '))
    if (bad.length) process.exitCode = 1
    process.exit()
  }
})()
