/*
 * Drives `?arrange=1&marks=1` with a real mouse, then a finger: the capsules of the zones that accept items, separators
 * and spacers added from `MLayoutMark` (press and drag), moved, removed and refused, the arrangements that keep them and
 * the motion while a capsule splits. Takes screenshots, light and dark. Needs the playground served and a gesture-os
 * that has marks.
 *
 *   node drive-marks.cjs <dir> [baseUrl]
 */
const { chromium } = require('playwright')

const out = process.argv[2]
const base = process.argv[3] || 'http://localhost:5199/'
if (!out) {
  console.error('usage: node drive-marks.cjs <dir> [baseUrl]')
  process.exit(2)
}

const problems = []
const failures = []
let checks = 0
const check = (ok, what) => {
  checks++
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}`)
  if (!ok) failures.push(what)
}
const wait = (page, ms = 500) => page.waitForTimeout(ms)
const rect = (page, selector) =>
  page.locator(selector).first().evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }
  })
const move = (page, x, y) => page.mouse.move(x, y, { steps: 10 })
const click = async (page, selector) => {
  const r = await rect(page, selector)
  await move(page, r.cx, r.cy)
  await page.mouse.down()
  await page.mouse.up()
  await wait(page)
}
/** Press on `selector` and carry it to (x, y), the button still down. */
const carry = async (page, selector, x, y) => {
  const r = await rect(page, selector)
  await move(page, r.cx, r.cy)
  await page.mouse.down()
  await move(page, r.cx + 14, r.cy + 14)
  await move(page, x, y)
  await wait(page)
}
const drop = async (page) => { await page.mouse.up(); await wait(page, 700) }
const tile = (zone, id) => `.ml [data-ml-zone="${zone}"] [data-ml-item="${id}"]`
const handle = (zone, type, n = 0) => `.ml [data-ml-zone="${zone}"] .mla-mark--${type} >> nth=${n}`
const source = (type) => `.ar__marks .ml-mark >> nth=${type === 'separator' ? 0 : 1}`
/** A zone as the view draws it: ids, `|` a separator, `~` a spacer. */
const list = (page, zone) =>
  page.evaluate((z) => window.__arrange.layout.view().zones.find((v) => v.id === z).entries
    .map((e) => (e.type === 'separator' ? '|' : e.type === 'spacer' ? '~' : e.type === 'item' ? e.item.id : 'group'))
    .join(' '), zone)
/** The empty space between the capsules of a rail or a dock, in px. */
const gaps = (page, zone) =>
  page.evaluate((z) => {
    const pieces = [...document.querySelectorAll(`.ml [data-ml-zone="${z}"] .ml-cap`)].filter((e) => !e.closest('[class*="leave-active"]'))
    const rail = pieces[0]?.classList.contains('ml-rail__slot-in')
    const found = []
    let end = null
    for (const p of pieces) {
      const r = p.getBoundingClientRect()
      const inset = rail ? 16 : 0
      if (p.classList.contains('is-first') && end !== null) found.push(Math.round((rail ? r.top : r.left) + inset - end))
      if (p.classList.contains('is-last')) end = (rail ? r.bottom : r.right) - inset
    }
    return { pieces: pieces.length, capsules: pieces.filter((p) => p.classList.contains('is-first')).length, gaps: found }
  }, zone)
const places = (page) => page.locator('.mla-place:not(.mla-leave-active)').count()
const badge = (page) => page.locator('.mla-ghost__badge').evaluate((el) => getComputedStyle(el).opacity).catch(() => 'none')

/**
 * Runs `change` in the page while reading, frame by frame, where the tiles of a zone are. A tile must travel: its largest
 * step between two readings stays well under its whole way, and it stays the same node.
 */
const watch = (page, zone, change) =>
  page.evaluate(async ({ zone, change }) => {
    const nodes = [...document.querySelectorAll(`.ml [data-ml-zone="${zone}"] [data-ml-item]`)].filter((e) => e.getBoundingClientRect().width > 0)
    const read = () => nodes.map((n) => { const r = n.getBoundingClientRect(); return [r.x, r.y] })
    const samples = [read()]
    new Function('layout', change)(window.__arrange.layout)
    const start = performance.now()
    let last = start
    while (performance.now() - start < 800) {
      await new Promise((done) => requestAnimationFrame(done))
      if (performance.now() - last >= 45) { samples.push(read()); last = performance.now() }
    }
    const moved = nodes.map((n, i) => {
      const from = samples[0][i]
      const to = samples[samples.length - 1][i]
      const way = Math.hypot(to[0] - from[0], to[1] - from[1])
      const steps = samples.slice(1).map((s, k) => Math.hypot(s[i][0] - samples[k][i][0], s[i][1] - samples[k][i][1]))
      return { id: n.dataset.mlItem, way: Math.round(way), step: Math.round(Math.max(...steps)), moving: steps.filter((s) => s > 0.5).length, kept: n.isConnected }
    })
    return { samples: samples.length, moved }
  }, { zone, change })

async function open(browser, theme, extra = {}, query = '') {
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 2, ...extra })
  const page = await context.newPage()
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${theme}: ${m.text()}`) })
  page.on('pageerror', (e) => problems.push(`${theme}: ${e.message}`))
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('kept')) { localStorage.clear(); sessionStorage.setItem('kept', '1') }
  })
  await page.goto(`${base}?arrange=1&marks=1&theme=${theme}${query}`)
  await page.waitForSelector(tile('left', 'biblio'))
  await wait(page, 1200)
  return { context, page }
}

const START = 'undoTile | redoTile ~ biblio | details | circuit ~ frame | photo'

async function mouse(browser, theme) {
  console.log(theme)
  const { context, page } = await open(browser, theme)
  const shot = (name, more = {}) => page.screenshot({ path: `${out}/${name}-${theme}.png`, ...more })
  await shot('1-rest')

  check((await list(page, 'left')) === START, `the rail starts as written (${await list(page, 'left')})`)
  const rail = await gaps(page, 'left')
  check(rail.capsules === 3 && rail.gaps.every((g) => g === 22), `three capsules, 22px apart (${rail.capsules}, ${rail.gaps})`)
  check((await page.locator('.ml [data-ml-zone="right"] .ml-cap, .ml [data-ml-zone="right"] .mla-mark').count()) === 0, 'the rail that does not accept is the classic one')
  const dock = await gaps(page, 'bottom')
  check(dock.capsules === 1, `a dock with no spacer is one capsule (${dock.capsules})`)
  const widths = await page.evaluate(() => [...document.querySelectorAll('.ml [data-ml-zone="left"] [data-ml-item]')].map((e) => Math.round(e.getBoundingClientRect().width)))
  check(new Set(widths).size === 1, `the tiles keep one width (${widths[0]}px)`)
  const grab = await rect(page, handle('left', 'separator'))
  check(grab.height >= 12, `a separator is grabbed over ${grab.height}px with a mouse`)
  check((await page.locator(handle('left', 'separator')).getAttribute('aria-label')) === 'Séparateur' && (await page.locator(handle('left', 'spacer')).getAttribute('aria-label')) === 'Espace', 'the marks are named')

  // A press on a source: between the last two tiles of the first zone that accepts.
  await click(page, source('separator'))
  check((await list(page, 'bottom')) === 'move fit duplicate | mirror', `a press adds a separator (${await list(page, 'bottom')})`)
  await page.locator(handle('bottom', 'separator')).focus()
  await page.keyboard.press('Delete')
  await wait(page)
  check((await list(page, 'bottom')) === 'move fit duplicate mirror', 'Delete takes the focused one out')
  await click(page, source('spacer'))
  check((await list(page, 'bottom')) === 'move fit duplicate ~ mirror', `a press adds a spacer (${await list(page, 'bottom')})`)
  const cut = await gaps(page, 'bottom')
  check(cut.capsules === 2 && cut.gaps[0] === 22, `the dock is cut in two capsules (${cut.gaps})`)
  await page.locator(handle('bottom', 'spacer')).focus()
  await page.keyboard.press('Backspace')
  await wait(page)
  check((await gaps(page, 'bottom')).capsules === 1, 'Backspace takes it out, one capsule again')

  // Dragged from its source.
  const move_ = await rect(page, tile('bottom', 'move'))
  await carry(page, source('separator'), move_.right + 2, move_.cy)
  check((await page.locator('.ml [data-ml-zone="bottom"] .mla-place--mark-separator').count()) === 1, 'the place says a separator goes there')
  await shot('2-drag-separator')
  await drop(page)
  check((await list(page, 'bottom')) === 'move | fit duplicate mirror', `dropped there (${await list(page, 'bottom')})`)
  const dup = await rect(page, tile('bottom', 'duplicate'))
  await carry(page, source('spacer'), dup.right - 4, dup.cy)
  check((await page.locator('.ml [data-ml-zone="bottom"] .mla-place--mark-spacer').count()) === 1, 'the place says a spacer goes there')
  await shot('3-drag-spacer')
  await drop(page)
  check((await list(page, 'bottom')) === 'move | fit duplicate ~ mirror', `dropped there (${await list(page, 'bottom')})`)

  // Within a zone.
  const fit = await rect(page, tile('bottom', 'fit'))
  await carry(page, handle('bottom', 'separator'), fit.right - 4, fit.cy)
  await drop(page)
  check((await list(page, 'bottom')) === 'move fit | duplicate ~ mirror', `a separator moves along its zone (${await list(page, 'bottom')})`)

  // A refused place: beside a separator, in the rail.
  const details = await rect(page, tile('left', 'details'))
  await carry(page, handle('bottom', 'separator'), details.cx, details.y + 6)
  check((await places(page)) === 0 && (await badge(page)) === '0', 'no place beside a separator, and no removal badge over the zone')
  await shot('4-refused')
  await drop(page)
  check((await list(page, 'left')) === START && (await list(page, 'bottom')) === 'move fit | duplicate ~ mirror', 'released there, nothing changes')

  // From a zone to another.
  await page.locator(handle('left', 'separator', 2)).focus()
  await page.keyboard.press('Delete')
  await wait(page)
  check((await list(page, 'left')) === 'undoTile | redoTile ~ biblio | details circuit ~ frame | photo', `a rail separator is deleted (${await list(page, 'left')})`)
  const circuit = await rect(page, tile('left', 'circuit'))
  await carry(page, handle('bottom', 'spacer'), circuit.cx, circuit.y + 6)
  await shot('5-between-zones')
  await drop(page)
  check((await list(page, 'left')) === 'undoTile | redoTile ~ biblio | details ~ circuit ~ frame | photo' && (await list(page, 'bottom')) === 'move fit | duplicate mirror', `a spacer goes to the other zone (${await list(page, 'left')})`)
  const four = await gaps(page, 'left')
  check(four.capsules === 4, `four capsules (${four.capsules})`)

  // Out of every zone.
  await carry(page, handle('left', 'spacer', 1), 600, 420)
  check((await badge(page)) === '1', 'away from every zone the mark carries the remove badge')
  await shot('6-removing')
  await drop(page)
  check((await list(page, 'left')) === 'undoTile | redoTile ~ biblio | details circuit ~ frame | photo', `released outside, it is removed (${await list(page, 'left')})`)

  // Arrangements keep the marks.
  const mine = { left: await list(page, 'left'), bottom: await list(page, 'bottom') }
  await click(page, '.mla__open')
  await page.locator('.mla__new').fill('Atelier')
  await page.keyboard.press('Enter')
  await wait(page)
  if (!(await page.locator('.mla__panel').count())) await click(page, '.mla__open')
  check((await page.locator('.mla__marks .ml-mark').count()) === 2, 'the arrangements menu offers both marks')
  await shot('7-arrangements')
  // dragged from the menu, which steps aside
  const first = await rect(page, tile('bottom', 'duplicate'))
  await carry(page, '.mla__marks .ml-mark >> nth=1', first.right - 4, first.cy)
  check((await page.locator('.mla__panel').evaluate((el) => getComputedStyle(el).opacity).catch(() => '0')) === '0', 'the menu steps aside while a mark is dragged from it')
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await wait(page, 700)
  await page.keyboard.press('Escape')
  await wait(page)
  await click(page, '.mla__tab:has-text("En capsules")')
  check((await list(page, 'left')) === 'cube ~ ball xray' && (await list(page, 'bottom')) === 'move | fit ~ duplicate', `the preset brings its marks (${await list(page, 'left')})`)
  // past three names the bar shows the current one only: the others are in the menu
  await click(page, '.mla__open')
  await click(page, '.mla__panel .mla__name:text-is("Atelier")')
  if (await page.locator('.mla__panel').count()) await click(page, '.mla__open')
  check((await list(page, 'left')) === mine.left && (await list(page, 'bottom')) === mine.bottom, `the saved one brings them back (${await list(page, 'bottom')})`)
  await page.reload()
  await page.waitForSelector(tile('left', 'biblio'))
  await wait(page, 1200)
  check((await list(page, 'left')) === mine.left && (await list(page, 'bottom')) === mine.bottom, 'and they are there after a reload')

  // Nothing jumps while a spacer splits a capsule, then while it goes.
  for (const [zone, add, takeBack] of [
    ['left', "layout.addMark('spacer', 'left', 7)", "layout.removeMark('left', 7)"],
    ['bottom', "layout.addMark('spacer', 'bottom', 1)", "layout.removeMark('bottom', 1)"],
  ]) {
    for (const [what, change] of [['added', add], ['removed', takeBack]]) {
      const seen = await watch(page, zone, change)
      await wait(page, 400)
      const travelled = seen.moved.filter((t) => t.way > 6)
      const worst = travelled.reduce((w, t) => (t.step / t.way > w.step / w.way ? t : w), { step: 0, way: 1, moving: 0 })
      console.log(`       ${zone}, spacer ${what}: ${seen.samples} readings, ${travelled.map((t) => `${t.id} ${t.way}px (largest step ${t.step})`).join(', ')}`)
      check(travelled.length > 0 && travelled.every((t) => t.moving >= 3 && t.step < t.way * 0.7) && seen.moved.every((t) => t.kept), `${zone}, spacer ${what}: every tile glides and stays the same node (worst step ${worst.step} of ${worst.way}px)`)
    }
  }
  await context.close()

  // Reduced motion: in place at once.
  const still = await open(browser, theme, { reducedMotion: 'reduce' })
  const seen = await watch(still.page, 'bottom', "layout.addMark('spacer', 'bottom', 2)")
  const travelled = seen.moved.filter((t) => t.way > 6)
  check(travelled.length > 0 && travelled.every((t) => t.moving === 1), `reduced motion: one step (${travelled.map((t) => `${t.way}px in ${t.moving}`).join(', ')})`)
  await still.context.close()

  // The look beside the capture, then stretched.
  const compact = await open(browser, theme, {}, '&density=compact')
  await compact.page.screenshot({ path: `${out}/8-rail-compact-${theme}.png`, clip: { x: 0, y: 20, width: 90, height: 460 } })
  await compact.context.close()
  const grown = await open(browser, theme, {}, '&grow=1')
  await grown.page.evaluate(() => window.__arrange.layout.addMark('spacer', 'bottom', 2))
  await wait(grown.page, 800)
  const room = await gaps(grown.page, 'left')
  check(room.gaps.every((g) => g > 22), `stretched, the breaks take the room left (${room.gaps})`)
  const low = await rect(grown.page, tile('left', 'photo'))
  const dockTop = await rect(grown.page, '.ml [data-ml-zone="bottom"] .ml-cap')
  check(low.bottom < dockTop.y, `the stretched rail ends above the dock (${Math.round(low.bottom)} / ${Math.round(dockTop.y)})`)
  await grown.page.screenshot({ path: `${out}/9-stretched-${theme}.png` })
  await grown.context.close()
}

async function touch(browser, theme) {
  console.log(`${theme}, a finger`)
  const { context, page } = await open(browser, theme, { viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true })
  const cdp = await context.newCDPSession(page)
  const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y }] })
  const swipe = async (from, to) => {
    for (let i = 1; i <= 10; i++) {
      await send('touchMove', from.cx + ((to.x - from.cx) * i) / 10, from.cy + ((to.y - from.cy) * i) / 10)
      await wait(page, 30)
    }
  }
  const holdAndCarry = async (selector, to, shot) => {
    const from = await rect(page, selector)
    await send('touchStart', from.cx, from.cy)
    await wait(page, 700)
    await swipe(from, to)
    await wait(page)
    if (shot) await page.screenshot({ path: `${out}/${shot}-${theme}.png` })
    await send('touchEnd')
    await wait(page, 800)
  }

  const grab = await rect(page, handle('left', 'separator'))
  check(grab.height >= 24, `a separator is grabbed over ${grab.height}px with a finger`)
  const sep = await rect(page, source('separator'))
  await page.touchscreen.tap(sep.cx, sep.cy)
  await wait(page)
  check((await list(page, 'bottom')) === 'move fit duplicate | mirror', `a tap on a source adds (${await list(page, 'bottom')})`)

  const fit = await rect(page, tile('bottom', 'fit'))
  await holdAndCarry(source('spacer'), { x: fit.x + 6, y: fit.cy }, '10-touch-drag')
  check((await list(page, 'bottom')) === 'move ~ fit duplicate | mirror', `held on a source and carried (${await list(page, 'bottom')})`)

  const move_ = await rect(page, tile('bottom', 'move'))
  await holdAndCarry(handle('bottom', 'separator'), { x: move_.x + 6, y: 300 })
  check((await list(page, 'bottom')) === 'move ~ fit duplicate mirror', `a mark held and carried out is removed (${await list(page, 'bottom')})`)

  const dup = await rect(page, tile('bottom', 'duplicate'))
  await holdAndCarry(handle('bottom', 'spacer'), { x: dup.right - 6, y: dup.cy })
  check((await list(page, 'bottom')) === 'move fit duplicate ~ mirror', `a mark held and carried along the dock (${await list(page, 'bottom')})`)
  await context.close()
}

;(async () => {
  const browser = await chromium.launch()
  for (const theme of ['light', 'dark']) {
    for (const run of [mouse, touch]) {
      try { await run(browser, theme) }
      catch (e) { check(false, `${theme} stopped: ${e.message.split('\n')[0]}`) }
    }
  }
  await browser.close()
  console.log(`${checks - failures.length}/${checks} checks`)
  if (failures.length) console.log('failed:\n  ' + failures.join('\n  '))
  if (problems.length) console.log('console:\n  ' + [...new Set(problems)].join('\n  '))
  process.exit(failures.length ? 1 : 0)
})()
