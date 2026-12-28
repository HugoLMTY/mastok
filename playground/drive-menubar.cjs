/*
 * Drives `?menubar=1` with a real mouse, checks the menu bar, the anchored menus, the `row-end` slot and the compact
 * density, and takes screenshots, light and dark. Needs the playground served and a gesture-os with the `menubar` zone.
 *
 *   node drive-menubar.cjs <dir> [baseUrl]
 */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')

const out = process.argv[2]
const base = process.argv[3] || 'http://localhost:5199/'
if (!out) {
  console.error('usage: node drive-menubar.cjs <dir> [baseUrl]')
  process.exit(2)
}

const problems = []
let checks = 0
const failures = []
const check = (ok, what) => {
  checks++
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}`)
  if (!ok) failures.push(what)
}
const wait = (page, ms = 500) => page.waitForTimeout(ms)

const rect = (page, selector) =>
  page.locator(selector).first().evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }
  })
const near = (a, b, d = 1.5) => Math.abs(a - b) <= d
const menus = (page) => page.locator('[data-mcm-root]:not([inert])').count()
const panel = '[data-mcm-root] .mcm'
const title = (id) => `.mmb [data-ml-item="${id}"]`
const expanded = async (page) => page.locator('.mmb [aria-expanded="true"]').evaluateAll((els) => els.map((e) => e.dataset.mlItem))
const click = async (page, selector) => {
  const r = await rect(page, selector)
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 4 })
  await page.mouse.down()
  await page.mouse.up()
  await wait(page)
}
const hover = async (page, selector) => {
  const r = await rect(page, selector)
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 6 })
  await wait(page)
}
const key = async (page, k) => { await page.keyboard.press(k); await wait(page) }
/** Outside every menu, zone and window. */
const outside = async (page) => { await page.mouse.move(700, 450); await page.mouse.down(); await page.mouse.up(); await wait(page) }

async function run(browser, theme) {
  console.log(theme)
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
  const page = await context.newPage()
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${theme}: ${m.text()}`) })
  page.on('pageerror', (e) => problems.push(`${theme}: ${e.message}`))
  await page.addInitScript(() => localStorage.clear())
  await page.goto(`${base}?menubar=1&theme=${theme}`)
  await page.waitForSelector(title('file'))
  await wait(page, 1200)
  const shot = (name) => page.screenshot({ path: `${out}/${name}-${theme}.png` })

  const bar = await rect(page, '.mmb')
  check(near(bar.x, 0) && near(bar.y, 0) && near(bar.width, 1440) && near(bar.height, 44), `the bar is flush, full width, 44px (${JSON.stringify([bar.x, bar.y, bar.width, bar.height])})`)
  await hover(page, title('edit'))
  check((await menus(page)) === 0, 'hovering a closed bar opens nothing')
  await shot('1-bar')

  await click(page, title('file'))
  let b = await rect(page, title('file'))
  let m = await rect(page, panel)
  check((await menus(page)) === 1, 'a click on File opens a panel')
  check(near(m.x, b.x) && near(m.y, b.bottom + 6), `the panel hangs under the button (button ${b.x},${b.bottom}; panel ${m.x},${m.y})`)
  check(JSON.stringify(await expanded(page)) === '["file"]', 'File is aria-expanded')
  await shot('2-file-open')

  await click(page, title('file'))
  check((await menus(page)) === 0, 'a second click closes it')

  await click(page, title('file'))
  await hover(page, title('edit'))
  b = await rect(page, title('edit'))
  m = await rect(page, panel)
  check(JSON.stringify(await expanded(page)) === '["edit"]' && near(m.x, b.x) && near(m.y, b.bottom + 6), 'entering Edit switches to it, under it')
  await hover(page, title('view'))
  check(JSON.stringify(await expanded(page)) === '["view"]', 'entering View switches to it')

  await key(page, 'ArrowRight')
  check(JSON.stringify(await expanded(page)) === '["file"]', 'ArrowRight wraps from View to File')
  await key(page, 'ArrowLeft')
  check(JSON.stringify(await expanded(page)) === '["view"]', 'ArrowLeft wraps from File to View')
  await key(page, 'ArrowLeft')
  b = await rect(page, title('edit'))
  m = await rect(page, panel)
  check(JSON.stringify(await expanded(page)) === '["edit"]' && near(m.x, b.x), 'ArrowLeft goes to Edit and the panel follows')
  await key(page, 'Escape')
  check((await menus(page)) === 0, 'Escape closes')

  await page.locator(title('file')).focus()
  await key(page, 'Enter')
  // The menu's focus is its own (the DOM focus stays on the title): the focused row.
  const focused = await page.evaluate(() => document.querySelector('[data-mcm-root] .mcm-row.is-focused')?.getAttribute('data-mcm-id') ?? null)
  check((await menus(page)) === 1 && focused === 'new', `Enter opens with the first entry focused (${focused})`)
  await key(page, 'Escape')
  await page.locator(title('view')).focus()
  await key(page, 'ArrowDown')
  check((await menus(page)) === 1 && JSON.stringify(await expanded(page)) === '["view"]', 'ArrowDown opens')
  await key(page, 'Escape')

  await click(page, title('file'))
  await outside(page)
  check((await menus(page)) === 0, 'a press outside closes')

  // The row-end slot.
  await click(page, title('file'))
  const pin = '[data-pin="new"]'
  const opacity = () => page.locator(pin).evaluate((el) => getComputedStyle(el.closest('.mcm-row__end')).opacity)
  check((await opacity()) === '0', 'a pin that is off is hidden while its row is not hovered')
  check((await page.locator('[data-pin="open"]').evaluate((el) => getComputedStyle(el.closest('.mcm-row__end')).opacity)) === '1', 'a pin that is on (data-keep) stays visible')
  // Down first, then across: a diagonal from File would cross Edit and switch the menu, as on a desktop.
  const newRow = await rect(page, '[data-mcm-id="new"]')
  const file = await rect(page, title('file'))
  await page.mouse.move(file.x + file.width / 2, newRow.y + newRow.height / 2, { steps: 6 })
  await hover(page, '[data-mcm-id="new"]')
  check((await opacity()) === '1', 'it shows on hover')
  await click(page, pin)
  check((await menus(page)) === 1, 'a click on the pin keeps the menu open')
  check((await page.locator(pin).getAttribute('aria-pressed')) === 'true', 'and the pin is on')
  check((await page.locator('[data-note]').textContent()).trim() !== 'new', 'without activating the row')
  await shot('3-row-end')
  await hover(page, '[data-mcm-id="exportAs"]')
  await wait(page, 500)
  await shot('4-submenu')
  await outside(page)

  // The rail's menu beside the rail, the dock's above it.
  const rail = '.ml-rail [data-ml-item="add"]'
  await click(page, rail)
  b = await rect(page, rail)
  m = await rect(page, panel)
  check(near(m.right, b.x - 6) && near(m.y, b.y), `the rail menu is beside the rail, tops aligned (button ${b.x},${b.y}; panel ${m.right},${m.y})`)
  check((await page.locator(rail).getAttribute('aria-expanded')) === 'true', 'the rail tile is aria-expanded')
  await shot('5-rail-menu')
  await click(page, rail)
  check((await menus(page)) === 0, 'a second click on the rail tile closes it')

  const dock = '.ml [data-ml-zone="bottom"] [data-ml-item="shape"], .ml [data-ml-item="shape"]'
  await click(page, dock)
  b = await rect(page, dock)
  m = await rect(page, panel)
  check(near(m.bottom, b.y - 6) && near(m.x, b.x), `the dock menu is above the dock, left edges aligned (button ${b.x},${b.y}; panel ${m.x},${m.bottom})`)
  await shot('6-dock-menu')
  await key(page, 'Escape')

  await page.mouse.click(600, 600, { button: 'right' })
  await wait(page)
  m = await rect(page, panel)
  check((await page.locator('[data-mcm-root][data-mcm-anchored]').count()) === 0 && near(m.x, 600, 8), 'a right click menu is still at the pointer')
  await key(page, 'Escape')

  // Compact.
  await click(page, '[data-density]')
  await click(page, title('file'))
  const rows = await page.locator(`${panel} .mcm-row:not(.mcm-row--note)`).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
  check(rows.length > 0 && rows.every((h) => near(h, 26, 0.5)), `compact rows are 26px high (${[...new Set(rows)].join(', ')})`)
  const compactBar = await rect(page, '.mmb')
  check(near(compactBar.height, 28, 0.5), `the compact bar is 28px high (${compactBar.height})`)
  b = await rect(page, title('file'))
  m = await rect(page, panel)
  check(near(m.x, b.x) && near(m.y, b.bottom + 6), 'the compact panel still hangs under its button')
  await shot('7-compact-file')
  await outside(page)
  const tiles = {
    dock: (await rect(page, dock)).height,
    rail: await rect(page, rail),
    float: (await rect(page, '.m-float [data-m-bar], .m-float__bar, .m-float header')).height,
  }
  console.log('  compact sizes', JSON.stringify(tiles))
  check(tiles.dock >= 36 && tiles.dock <= 46 && tiles.rail.height >= 36 && tiles.rail.height <= 46, 'compact dock and rail tiles are about 40px')
  const small = await page.evaluate(() => {
    const out = []
    for (const el of document.querySelectorAll('.mmb button, .ml button.ml-item, .m-float button')) {
      const r = el.getBoundingClientRect()
      if (r.width && (r.height < 21.5 || r.width < 21.5)) out.push(`${el.className} ${r.width}x${r.height}`)
    }
    for (const el of document.querySelectorAll('.mmb__label, .ml-item__label, .m-float [class*="title"]')) {
      if (el.textContent.trim() && parseFloat(getComputedStyle(el).fontSize) < 10) out.push(`text ${el.className}`)
    }
    return out
  })
  check(small.length === 0, `no target under 22px, no text under 10px (${small.join('; ')})`)
  await shot('8-compact')
  await context.close()

  // A finger keeps the usual sizes.
  const touch = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  const t = await touch.newPage()
  await t.goto(`${base}?menubar=1&theme=${theme}&density=compact`)
  await t.waitForSelector(title('file'))
  await wait(t, 1200)
  const h = (await rect(t, '.mmb')).height
  await t.locator(title('file')).tap()
  await wait(t)
  const row = (await rect(t, `${panel} .mcm-row`)).height
  check(near(h, 44) && row >= 44, `coarse pointer keeps the usual sizes under compact (bar ${h}, row ${row})`)
  await t.screenshot({ path: `${out}/9-touch-compact-${theme}.png` })
  await touch.close()
}

;(async () => {
  const browser = await chromium.launch()
  for (const theme of ['light', 'dark']) await run(browser, theme)
  await browser.close()
  console.log('console problems:', problems.length ? problems : 'none')
  console.log(`${checks - failures.length}/${checks} checks passed`)
  assert.equal(failures.length, 0, failures.join('\n'))
})().catch((e) => { console.error(e.message); process.exit(1) })
