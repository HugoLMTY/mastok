/*
 * Drives `?arrange=1` with a real mouse, then a finger: items dragged into the zones and out of them, the pin of a menu
 * row, the named arrangements and what is kept after a reload. Takes screenshots, light and dark. Needs the playground
 * served and a gesture-os that has arrangements.
 *
 *   node drive-arrange.cjs <dir> [baseUrl]
 */
const { chromium } = require('playwright')

const out = process.argv[2]
const base = process.argv[3] || 'http://localhost:5199/'
if (!out) {
  console.error('usage: node drive-arrange.cjs <dir> [baseUrl]')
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
  await move(page, r.cx + 20, r.cy - 20)
  await move(page, x, y)
  await wait(page)
}
const drop = async (page) => { await page.mouse.up(); await wait(page, 700) }
const tile = (zone, id) => `.ml [data-ml-zone="${zone}"] [data-ml-item="${id}"]`
const order = (page, zone) =>
  page.locator(`.ml [data-ml-zone="${zone}"] [data-ml-item]`).evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.dataset.mlItem))
const zoneOf = (page, id) => page.evaluate((i) => window.__arrange.layout.zoneOf(i), id)
const row = (id) => `[data-mcm-root]:not([inert]) [data-mcm-id="${id}"]`
const openMenus = (page) => page.locator('[data-mcm-root]:not([inert])').count()
const badge = (page) => page.locator('.mla-ghost__badge').evaluate((el) => getComputedStyle(el).opacity).catch(() => 'none')
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const places = (page) => page.locator('.mla-place:not(.mla-leave-active)').count()

async function open(browser, theme, extra = {}, query = '') {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, ...extra })
  const page = await context.newPage()
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${theme}: ${m.text()}`) })
  page.on('pageerror', (e) => problems.push(`${theme}: ${e.message}`))
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('kept')) { localStorage.clear(); sessionStorage.setItem('kept', '1') }
  })
  await page.goto(`${base}?arrange=1&theme=${theme}${query}`)
  await page.waitForSelector(tile('bottom', 'move'))
  await wait(page, 1200)
  return { context, page }
}

async function mouse(browser, theme) {
  console.log(theme)
  const { context, page } = await open(browser, theme)
  const shot = (name) => page.screenshot({ path: `${out}/${name}-${theme}.png` })
  await shot('1-rest')

  // A menu row over the dock.
  await click(page, '.mmb [data-ml-item="edit"]')
  const before = { move: await rect(page, tile('bottom', 'move')), fit: await rect(page, tile('bottom', 'fit')) }
  const leftShown = () => page.locator('.ml [data-ml-zone="left"]:not([data-ml-item])').first().evaluate((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && getComputedStyle(el).visibility !== 'hidden' && +getComputedStyle(el).opacity > 0.5 })
  check(!(await leftShown().catch(() => false)), 'the empty left rail is not drawn at rest')
  await carry(page, row('mirror'), before.move.right + 2, before.move.cy)
  const dockRow = await page.locator('.ml [data-ml-zone="bottom"] .ml-dock__row').evaluate((el) => [...el.children].map((c) => (c.matches('.mla-place, :has(> .mla-place)') ? '·' : (c.dataset.mlItem ?? c.querySelector('[data-ml-item]')?.dataset.mlItem))))
  check(same(dockRow, ['move', '·', 'fit']), `the dashed place opens at the pointed index (${dockRow.join(' ')})`)
  const during = { move: await rect(page, tile('bottom', 'move')), fit: await rect(page, tile('bottom', 'fit')) }
  check(during.move.width < before.move.width - 10 && during.fit.x > before.fit.x + 10, `the tiles move aside (move ${before.move.width}→${during.move.width} wide, fit ${before.fit.x}→${during.fit.x})`)
  check((await leftShown()) && (await page.locator('.ml [data-ml-zone="left"] .mla-place').count()) === 1, 'the empty left rail shows a band')
  const dashed = await page.locator('.ml [data-ml-zone="bottom"] .mla-place').evaluate((el) => getComputedStyle(el).borderTopStyle)
  check(dashed === 'dashed', `the place is dashed (${dashed})`)
  check((await page.locator('.ml [data-ml-zone="right"] .mla-place').count()) === 0, 'the rail that does not accept has no place')
  await shot('2-drag-over-dock')
  await drop(page)
  check((await zoneOf(page, 'mirror')) === 'bottom' && same(await order(page, 'bottom'), ['move', 'mirror', 'fit']), `dropped there (${(await order(page, 'bottom')).join(' ')})`)
  check((await openMenus(page)) === 0, 'the menu closed')
  check((await places(page)) === 0 && (await page.locator('.mla-ghost').count()) === 0, 'no place nor ghost is left')

  // The empty rail takes one.
  await click(page, '.mmb [data-ml-item="view"]')
  await carry(page, row('xray'), 500, 400)
  check(await leftShown(), 'the band shows while the pointer is away from it')
  await shot('3-empty-band')
  const band = await rect(page, '.ml [data-ml-zone="left"] .mla-place')
  await move(page, band.cx, band.cy)
  await wait(page)
  await shot('3b-over-band')
  await drop(page)
  check((await zoneOf(page, 'xray')) === 'left' && same(await order(page, 'left'), ['xray']), 'the empty left rail took the item')

  // Reorder.
  const first = await rect(page, tile('bottom', 'move'))
  await carry(page, tile('bottom', 'fit'), first.x + 8, first.cy)
  await drop(page)
  check(same(await order(page, 'bottom'), ['fit', 'move', 'mirror']), `a dock tile goes to another index (${(await order(page, 'bottom')).join(' ')})`)
  const ran = (await page.locator('[data-note]').textContent()).trim()
  check(ran === '', `no drag ran its item (${ran || 'nothing'})`)

  // Out of an accepting zone, and Escape.
  await carry(page, tile('bottom', 'mirror'), 700, 450)
  check((await badge(page)) === '1', 'away from every zone the ghost carries the pin-off badge')
  await shot('4-removing')
  await page.keyboard.press('Escape')
  await wait(page, 700)
  check(same(await order(page, 'bottom'), ['fit', 'move', 'mirror']) && (await places(page)) === 0, 'Escape restores')
  await page.mouse.up()
  await wait(page)
  check((await zoneOf(page, 'mirror')) === 'bottom', 'and the release after it does nothing')
  await carry(page, tile('bottom', 'mirror'), 700, 450)
  await drop(page)
  check((await zoneOf(page, 'mirror')) === null && same(await order(page, 'bottom'), ['fit', 'move']), 'released outside, it is removed')

  await carry(page, tile('right', 'measure'), 700, 450)
  check((await badge(page)) === '0', 'no badge for a tile of a zone that does not accept')
  await drop(page)
  check((await zoneOf(page, 'measure')) === 'right' && same(await order(page, 'right'), ['add', 'measure']), 'and it is not removed')

  // A short click still runs a row.
  await click(page, '.mmb [data-ml-item="edit"]')
  await click(page, row('duplicate'))
  check((await page.locator('[data-note]').textContent()).trim() === 'duplicate', 'a short click on a row runs it')

  // The pin.
  await click(page, '.mmb [data-ml-item="file"]')
  const end = `${row('new')} .mcm-row__end`
  const pin = `${row('new')} .ml-pin`
  const opacity = () => page.locator(end).evaluate((el) => getComputedStyle(el).opacity)
  check((await opacity()) === '0', 'the pin is hidden while its row is not hovered')
  const r = await rect(page, row('new'))
  const title = await rect(page, '.mmb [data-ml-item="file"]')
  await move(page, title.cx, r.cy)
  await move(page, r.x + 60, r.cy)
  await wait(page)
  check((await opacity()) === '1', 'it shows on hover')
  await click(page, pin)
  await move(page, r.x + 60, r.cy)
  await shot('5-pin-hovered')
  check((await zoneOf(page, 'new')) === 'bottom' && (await openMenus(page)) === 1, 'it pins and the menu stays')
  await move(page, 700, 600)
  await wait(page)
  check((await opacity()) === '1' && (await page.locator(pin).getAttribute('aria-pressed')) === 'true', 'pinned, it stays visible')
  await shot('6-pinned')
  await click(page, pin)
  check((await zoneOf(page, 'new')) === null, 'a second click unpins')
  await page.keyboard.press('Escape')
  await wait(page)

  await page.locator('.mmb [data-ml-item="file"]').focus()
  await page.keyboard.press('Enter')
  await wait(page)
  await page.keyboard.press('Shift+Enter')
  await wait(page)
  check((await zoneOf(page, 'new')) === 'bottom' && (await openMenus(page)) === 1, 'Shift+Enter pins the focused row')
  await page.keyboard.press('Escape')
  await wait(page)

  // Arrangements.
  const tabs = () => page.locator('.mla__tab').allTextContents()
  await click(page, '.mla__open')
  await page.locator('.mla__new').fill('Atelier')
  await page.keyboard.press('Enter')
  await wait(page)
  if (!(await page.locator('.mla__panel').count())) await click(page, '.mla__open')
  await shot('7-arrangements')
  await page.keyboard.press('Escape')
  await wait(page)
  const mine = { bottom: await order(page, 'bottom'), left: await order(page, 'left') }
  check((await tabs()).map((t) => t.trim()).includes('Atelier'), `saved (${(await tabs()).join(', ')})`)
  await click(page, '.mla__tab:has-text("Relecture")')
  check(same(await order(page, 'left'), ['xray', 'grid']) && same(await order(page, 'bottom'), ['fit', 'png']), `the preset is shown (${(await order(page, 'bottom')).join(' ')})`)
  await click(page, '.mla__tab:has-text("Atelier")')
  check(same(await order(page, 'bottom'), mine.bottom) && same(await order(page, 'left'), mine.left), `the first is back (${(await order(page, 'bottom')).join(' ')})`)
  await click(page, '.mla__open')
  const saved = () => page.evaluate(() => window.__arrange.arrangements.state().list.map((a) => a.name))
  await click(page, '.mla__remove')
  check(!(await saved()).includes('Atelier') && (await page.locator('.mla__row--removed').count()) === 1, 'removed, with an Undo line')
  await shot('7b-removed')
  await click(page, '.mla__undo')
  check((await saved()).includes('Atelier'), 'undone')
  await page.keyboard.press('Escape')
  await wait(page)

  await page.reload()
  await page.waitForSelector(tile('bottom', 'move'))
  await wait(page, 1200)
  check(same(await order(page, 'bottom'), mine.bottom) && same(await order(page, 'left'), mine.left), 'after a reload the tiles and pins are there')
  check((await saved()).includes('Atelier'), 'and the saved arrangement')
  await context.close()

  // Compact.
  const compact = await open(browser, theme, {}, '&density=compact')
  const c = compact.page
  await click(c, '.mmb [data-ml-item="edit"]')
  const m = await rect(c, tile('bottom', 'move'))
  await carry(c, row('mirror'), m.right + 2, m.cy)
  const place = await rect(c, '.ml [data-ml-zone="bottom"] .mla-place')
  check(Math.abs(place.height - m.height) < 2 && m.height <= 46, `the compact place has the tile's height (${place.height} / ${m.height})`)
  await c.screenshot({ path: `${out}/8-compact-drag-${theme}.png` })
  await drop(c)
  await click(c, '.mmb [data-ml-item="file"]')
  const nr = await rect(c, row('new'))
  const ft = await rect(c, '.mmb [data-ml-item="file"]')
  await move(c, ft.cx, nr.cy)
  await move(c, nr.x + 40, nr.cy)
  await wait(c)
  check(Math.abs((await rect(c, row('new'))).height - 26) < 1, 'a compact row with its pin stays 26px high')
  await c.screenshot({ path: `${out}/9-compact-pin-${theme}.png` })
  await c.keyboard.press('Escape')
  await click(c, '.mla__open')
  await c.screenshot({ path: `${out}/10-compact-arrangements-${theme}.png` })
  await compact.context.close()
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
  const fit = await rect(page, tile('bottom', 'fit'))
  const first = await rect(page, tile('bottom', 'move'))
  await send('touchStart', fit.cx, fit.cy)
  await wait(page, 700)
  check((await page.locator('.mla-ghost').count()) === 1, 'holding a tile picks it up')
  await swipe(fit, { x: first.x + 6, y: first.cy })
  await wait(page)
  await page.screenshot({ path: `${out}/11-touch-drag-${theme}.png` })
  await send('touchEnd')
  await wait(page, 800)
  check(same(await order(page, 'bottom'), ['fit', 'move']), `hold then move reorders (${(await order(page, 'bottom')).join(' ')})`)

  const again = await rect(page, tile('bottom', 'fit'))
  await send('touchStart', again.cx, again.cy)
  await wait(page, 700)
  await send('touchEnd')
  await wait(page, 600)
  check(same(await order(page, 'bottom'), ['fit', 'move']) && (await page.locator('.mla-ghost').count()) === 0, 'held and released, nothing moves')

  // A menu row by a finger.
  const edit = await rect(page, '.mmb [data-ml-item="edit"]')
  await page.touchscreen.tap(edit.cx, edit.cy)
  await wait(page)
  const mirror = await rect(page, row('mirror'))
  const to = await rect(page, tile('bottom', 'move'))
  await send('touchStart', mirror.cx, mirror.cy)
  await wait(page, 700)
  await swipe(mirror, { x: to.right + 4, y: to.cy })
  await wait(page)
  await send('touchEnd')
  await wait(page, 800)
  check((await zoneOf(page, 'mirror')) === 'bottom', `a menu row held and carried to the dock (${(await order(page, 'bottom')).join(' ')})`)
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
