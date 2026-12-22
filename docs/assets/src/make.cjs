// Makes the images of the README (docs/assets/*.webp) from the site's own scenes. See README.md next to this file.
//   node docs/assets/src/make.cjs [--no-build] [family ...]
// Families: windows layout home presence handoff site flow banner hero (all by default).
'use strict'
const { execFileSync, execSync } = require('node:child_process')
const fs = require('node:fs')
const http = require('node:http')
const os = require('node:os')
const path = require('node:path')

let playwright
try {
  playwright = require('playwright')
} catch {
  playwright = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'))
}

const HERE = __dirname
const OUT = path.resolve(HERE, '..')
const ROOT = path.resolve(HERE, '../../..')
const SITE = path.join(ROOT, 'site')
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), 'mastok-readme-'))
const PORT = 5395
const ORIGIN = `http://127.0.0.1:${PORT}`
/** The moment the scenes are frozen at: Friday June 12, 12:09. */
const NOW = '2026-06-12T12:09:00Z'
const THEMES = ['light', 'dark']
const LOCALES = ['en', 'fr']
const FRAMED = ['windows', 'layout', 'home', 'presence', 'handoff', 'site']
const LIVE = {
  windows: 'main/MFloat.scene',
  layout: 'layout/MLayout.scene',
  home: 'home/MHome.scene',
  presence: 'presence/MPresence.scene',
  handoff: 'handoff/MHandoffSpatial.scene',
}
/** The part of each 1440 × 810 scene the `flow` cards show: x, y, width, height. */
const CROPS = {
  windows: [0, 0, 708, 679],
  layout: [474, 131, 518, 497],
  home: [0, 0, 617, 592],
  presence: [278, 227, 658, 631],
  handoff: [412, 28, 761, 730],
}
const SHOT_SCALE = 1884 / 1440

const name = (family, locale, theme) => `${family}-${locale === 'fr' ? 'fr-' : ''}${theme}`
const python = (...args) => execFileSync('python3', [path.join(HERE, 'encode.py'), ...args], { stdio: 'inherit' })

// ---- a static server: the built site, this folder, the fonts and the shots ----

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff' }
const FOLDERS = { site: path.join(SITE, 'dist'), src: HERE, fonts: path.join(SITE, 'node_modules'), work: WORK, public: path.join(SITE, 'public') }
function serve() {
  const server = http.createServer((req, res) => {
    const [, root, ...rest] = decodeURIComponent(new URL(req.url, ORIGIN).pathname).split('/')
    const base = FOLDERS[root]
    const file = base && path.join(base, rest.join('/') || 'index.html')
    if (!file || !file.startsWith(base) || !fs.existsSync(file)) return res.writeHead(404).end()
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' })
    fs.createReadStream(file).pipe(res)
  })
  return new Promise((done) => server.listen(PORT, '127.0.0.1', () => done(server)))
}

// ---- stepping a page: its clock is frozen, its CSS animations are moved by hand ----

function animate(ms) {
  for (const a of document.getAnimations()) {
    if (a.__at === undefined) {
      a.pause()
      a.__at = 0
    } else a.__at += ms
    const end = a.effect.getComputedTiming().endTime
    if (a.__at >= end) a.finish()
    else a.currentTime = a.__at
  }
}

async function step(page, ms = 100) {
  await page.clock.runFor(ms)
  await page.evaluate(animate, ms)
}

async function settle(page, ms) {
  for (let t = 0; t < ms; t += 100) await step(page, Math.min(100, ms - t))
}

async function open(browser, url, { width = 1440, height = 810, scale = SHOT_SCALE, locale = 'en', theme = 'light' } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, timezoneId: 'UTC', locale: locale === 'fr' ? 'fr-FR' : 'en-GB', colorScheme: theme })
  await context.addInitScript(([l, t]) => {
    localStorage.setItem('mastok-site.locale', l)
    localStorage.setItem('mastok-site.theme', t)
    // A demo alone on its page is 560 px tall unless told otherwise: the shots want it to fill the window.
    const fill = () => document.documentElement.style.setProperty('--demo-h', '100vh')
    if (!location.pathname.endsWith('/stage.html')) return
    if (document.documentElement) fill()
    else document.addEventListener('readystatechange', fill, { once: true })
  }, [locale, theme])
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.errors = errors
  await page.clock.install({ time: new Date(Date.parse(NOW) - 60_000) })
  await page.clock.pauseAt(new Date(NOW))
  await page.goto(url, { waitUntil: 'networkidle' })
  // In the built site MPagesNav's `position: relative` comes after MHome's `.mhm__nav { position: absolute }`, which
  // pushes the home's page bar out of view. Put back what MHome asks for.
  await page.addStyleTag({ content: '.mpg-nav.mhm__nav { position: absolute }' })
  await page.evaluate(() => document.fonts.ready)
  return page
}

const stage = (family, locale, theme) => `${ORIGIN}/site/stage.html?live=${LIVE[family]}&locale=${locale}${theme === 'light' ? '&light' : ''}`

async function close(page) {
  if (page.errors.length) throw new Error(`${page.url()}: ${page.errors.join('; ')}`)
  await page.context().close()
}

// ---- the scenes, one by one ----

/**
 * The presence board plays by its own 50 ms clock (see MPresence.scene.vue and data/board.ts). This finds the tick at
 * which the three pointers stand where the image wants them: Amélie on the second card of the middle column, Noah at
 * the bottom of the first, Priya under the last one, the sentence typed in full and Noah's ping showing.
 */
function presenceTick(box) {
  const loop = (t, x, y, w, h, s) => [box.x + (x + w * Math.sin(t * s)) * box.width, box.y + (y + h * Math.sin(t * s * 1.7 + 1)) * box.height]
  const wanted = [[712, 342], [405, 583], [1026, 688]]
  let best = { n: 0, error: Infinity }
  for (let n = 40; n < 12000; n++) {
    const typed = n % 320
    if (n > 320 && (typed < 60 || n % 320 === 0)) continue
    if ((n - 1) % 130 < 20 || (n - 1) % 130 > 100) continue
    const t = n / 20
    const at = [loop(t, 0.43, 0.42, 0.07, 0.07, 0.7), loop(t, 0.19, 0.72, 0.09, 0.12, 0.5), loop(t, 0.66, 0.84, 0.05, 0.02, 0.6)]
    const error = at.reduce((sum, p, i) => sum + (p[0] - wanted[i][0]) ** 2 + (p[1] - wanted[i][1]) ** 2, 0)
    if (error < best.error) best = { n, error }
  }
  return best.n
}

async function scene(browser, family, locale, theme) {
  const file = path.join(WORK, `${name(family, locale, theme)}.png`)
  if (fs.existsSync(file)) return file
  const url = family === 'site' ? `${ORIGIN}/site/index.html#/main/MFloat` : stage(family, locale, theme)
  const page = await open(browser, url, { locale, theme })
  await settle(page, 1500)
  if (family === 'presence') {
    const box = await page.locator('.board').boundingBox()
    const n = await page.evaluate(presenceTick, box)
    // Jump close to the tick, then step the last moments so the pointers and the ping have settled.
    await page.clock.runFor(n * 50 - 1500 - 1000)
    await settle(page, 1000)
  }
  // The handoff plays by itself: grabbed at 0.5 s, at the edge at 2 s, where it stays until 5.2 s.
  if (family === 'handoff') await settle(page, 2000)
  if (family === 'site') await settle(page, 1500)
  // A still shows where things are going, not a transition caught half way.
  await page.evaluate(() => document.getAnimations().forEach((a) => a instanceof CSSTransition && a.finish()))
  await page.screenshot({ path: file })
  await close(page)
  return file
}

/** What the composed pages need of the theme, read from the real one. */
async function tokens(browser, theme) {
  const page = await open(browser, stage('windows', 'en', theme), { theme })
  const values = await page.evaluate(() => {
    const style = getComputedStyle(document.body)
    return Object.fromEntries(['background', 'card', 'foreground', 'muted-foreground', 'border', 'primary', 'primary-foreground'].map((k) => [k, style.getPropertyValue(`--${k}`).trim()]))
  })
  await close(page)
  return values
}

/** Draws one of the pages of this folder at 2× and writes its picture. */
async function compose(browser, html, data, width, height, out) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 })
  const page = await context.newPage()
  await page.addInitScript((d) => (window.DATA = d), data)
  await page.goto(`${ORIGIN}/src/${html}`, { waitUntil: 'networkidle' })
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((img) => img.decode()))
    const missing = [...document.fonts].filter((f) => f.status === 'error')
    if (missing.length) throw new Error(`Fonts not loaded: ${missing.map((f) => f.family)}`)
  })
  const shot = path.join(WORK, `${out}.composed.png`)
  await page.screenshot({ path: shot, omitBackground: true })
  await context.close()
  python('still', shot, path.join(OUT, `${out}.webp`))
}

const url = (file) => `${ORIGIN}/work/${path.basename(file)}`

async function framed(browser, family, locale, theme, theming) {
  const shot = await scene(browser, family, locale, theme)
  await compose(browser, 'frame.html', { family, locale, theme, tokens: theming[theme], shot: url(shot) }, 1000, 623, name(family, locale, theme))
}

async function flow(browser, locale, theme, theming) {
  const shots = []
  for (const family of Object.keys(CROPS)) {
    const from = await scene(browser, family, locale, theme)
    const to = path.join(WORK, `thumb-${name(family, locale, theme)}.png`)
    python('crop', from, to, ...CROPS[family].map((v) => String(v * SHOT_SCALE)), '342', '328', theming[theme].background)
    shots.push(url(to))
  }
  await compose(browser, 'flow.html', { locale, theme, tokens: theming[theme], shots }, 1000, 238, name('flow', locale, theme))
}

/** The banner lifts the three windows of the windows scene above its map: the map and each window are shot apart. */
async function banner(browser, locale, theme, theming) {
  const page = await open(browser, stage('windows', locale, theme), { locale, theme, scale: 2 })
  await settle(page, 1500)
  const prefix = path.join(WORK, `banner-${locale}-${theme}`)
  const windows = []
  for (const id of ['scene-match', 'scene-layers', 'scene-log']) {
    const title = { 'scene-match': ['Harbour Relay', 'Relais du port'], 'scene-layers': ['Layers', 'Calques'], 'scene-log': ['Log', 'Journal'] }[id][locale === 'fr' ? 1 : 0]
    const window = page.locator('.m-float').filter({ hasText: title }).first()
    const box = await window.boundingBox()
    const radius = await window.evaluate((el) => getComputedStyle(el).borderRadius)
    const file = `${prefix}-${id}.png`
    await window.screenshot({ path: file })
    windows.push({ id, shot: url(file), box, radius })
  }
  await page.addStyleTag({ content: '.m-float, .tools { visibility: hidden !important }' })
  await page.screenshot({ path: `${prefix}-map.png` })
  await close(page)
  await compose(browser, 'banner.html', { locale, theme, tokens: theming[theme], map: url(`${prefix}-map.png`), windows }, 1000, 375, name('banner', locale, theme))
}

// ---- the animated hero: three beats, one frame every 100 ms ----

const HERO = { width: 1200, height: 675, scale: 0.8 }
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2)

async function pointer(page, x, y) {
  await page.mouse.move(x, y)
  await page.evaluate(([px, py]) => {
    let dot = document.getElementById('readme-pointer')
    if (!dot) {
      dot = document.body.appendChild(document.createElement('div'))
      dot.id = 'readme-pointer'
      dot.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;width:28px;height:28px;margin:-14px;box-sizing:border-box;border-radius:50%;corner-shape:round;border:3px solid #fff;background:rgb(128 128 128 / .55);box-shadow:0 2px 10px rgb(0 0 0 / .3);pointer-events:none'
    }
    dot.style.transform = `translate(${px}px, ${py}px)`
  }, [x, y])
}

async function hero(browser, theme) {
  const frames = []
  const file = (beat, tick) => path.join(WORK, `hero-${theme}-${beat}-${String(tick).padStart(3, '0')}.png`)
  const shoot = async (page, beat) => {
    const f = file(beat, frames.length)
    await page.screenshot({ path: f })
    frames.push(f)
  }
  const at = (a, b, k) => a + (b - a) * ease(k)

  // 1. The layers window is picked up by its title bar and put down over the map (ticks 0 to 31).
  let page = await open(browser, stage('windows', 'en', theme), { ...HERO, theme })
  await settle(page, 1500)
  const start = [1045, 51]
  const end = [start[0] - 331, start[1] + 210]
  await pointer(page, ...start)
  for (let t = 0; t < 32; t++) {
    if (t === 3) await page.mouse.down()
    if (t >= 3 && t <= 17) await pointer(page, at(start[0], end[0], (t - 2) / 15), at(start[1], end[1], (t - 2) / 15))
    if (t === 18) await page.mouse.up()
    if (t >= 22) await pointer(page, at(end[0], end[0] + 50, (t - 21) / 10), at(end[1], end[1] + 100, (t - 21) / 10))
    await step(page)
    await shoot(page, 'windows')
  }
  await close(page)

  // 2. The explode slider is taken down to nothing, then all the way up (ticks 32 to 61, the first four in the fade).
  page = await open(browser, stage('layout', 'en', theme), { ...HERO, theme })
  await settle(page, 1500)
  await page.locator('[data-gos-id="explode"], button:has-text("Explode")').first().click()
  await page.mouse.move(2, 300)
  await settle(page, 1500)
  const range = await page.locator('input.range').boundingBox()
  const y = range.y + range.height / 2
  const x = (v) => range.x + 8 + (range.width - 16) * v
  await pointer(page, x(0.55), y)
  const second = frames.length
  for (let t = 32; t < 62; t++) {
    if (t === 38) await page.mouse.down()
    if (t >= 39 && t <= 44) await pointer(page, at(x(0.55), x(0), (t - 38) / 6), y)
    if (t >= 47 && t <= 59) await pointer(page, at(x(0), x(1), (t - 46) / 13), y)
    if (t === 61) await page.mouse.up()
    await step(page)
    await shoot(page, 'layout')
  }
  await close(page)

  // 3. The demo's own gesture: the view is carried to the other screen (ticks 62 to 100, the first four in the fade).
  page = await open(browser, stage('handoff', 'en', theme), { ...HERO, theme })
  await settle(page, 200)
  const third = frames.length
  for (let t = 62; t < 66; t++) {
    await step(page)
    await shoot(page, 'handoff')
  }
  await step(page, 100)
  for (let t = 66; t < 101; t++) {
    // It waits at the edge for 3.2 s: most of that wait is not filmed.
    if (t === 88) await settle(page, 2300)
    await step(page)
    await shoot(page, 'handoff')
  }
  await close(page)

  const out = path.join(OUT, `hero-${theme}.webp`)
  const list = path.join(WORK, `hero-${theme}.json`)
  // Where the next beat fades over the last frame of the one before; the last fade goes back to the first frame.
  fs.writeFileSync(list, JSON.stringify({ frames, fades: [{ at: second, over: 4 }, { at: third, over: 4 }], loop: 4 }))
  // FRAMES_ONLY=1 KEEP=1 stops here, to look at the frames before the (slow) encoding.
  if (!process.env.FRAMES_ONLY) python('hero', list, out)
}

async function main() {
  const args = process.argv.slice(2)
  const families = args.filter((a) => !a.startsWith('--'))
  const wanted = (f) => !families.length || families.includes(f)
  if (!args.includes('--no-build')) execSync('npm run build', { cwd: SITE, stdio: 'inherit' })
  const server = await serve()
  const browser = await playwright.chromium.launch()
  try {
    const theming = {}
    for (const theme of THEMES) theming[theme] = await tokens(browser, theme)
    for (const theme of THEMES) {
      for (const locale of LOCALES) {
        for (const family of FRAMED) if (wanted(family)) await framed(browser, family, locale, theme, theming)
        if (wanted('flow')) await flow(browser, locale, theme, theming)
        if (wanted('banner')) await banner(browser, locale, theme, theming)
      }
      if (wanted('hero')) await hero(browser, theme)
    }
  } finally {
    await browser.close()
    server.close()
    if (process.env.KEEP) console.log(`shots kept in ${WORK}`)
    else fs.rmSync(WORK, { recursive: true, force: true })
  }
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
