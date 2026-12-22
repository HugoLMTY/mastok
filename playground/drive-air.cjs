/*
 * Drives the playground with an air pointer (`?air=mouse`, `?air=hands`), checks what it did and takes screenshots, light
 * and dark. Needs the playground served and a gesture-os with `createAirPointer` in node_modules.
 *
 *   node drive-air.cjs <dir> [baseUrl]
 *
 * A line starting with KNOWN is a defect of gesture-os seen during the run: it does not fail the script.
 */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')

const out = process.argv[2]
const base = process.argv[3] || 'http://localhost:5199/'
if (!out) {
  console.error('usage: node drive-air.cjs <dir> [baseUrl]')
  process.exit(2)
}

const WIDE = { width: 1280, height: 800 }
const NARROW = { width: 390, height: 844 }
const wait = (page, ms = 600) => page.waitForTimeout(ms)
const known = []
const problems = []

function note(line) {
  console.log('  ' + line)
}

async function open(browser, path, viewport = WIDE, options = {}) {
  const context = await browser.newContext({ viewport, ...options })
  const page = await context.newPage()
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${path}: ${m.text()}`) })
  page.on('pageerror', (e) => problems.push(`${path}: ${e.message}`))
  await page.addInitScript(() => localStorage.clear())
  await page.goto(base + path)
  await wait(page, 1200)
  return page
}

const centre = async (page, selector) => {
  const box = await page.locator(selector).first().boundingBox()
  assert.ok(box, `${selector} is on screen`)
  return [box.x + box.width / 2, box.y + box.height / 2]
}
const move = async (page, [x, y]) => { await page.mouse.move(x, y, { steps: 4 }) }
const tap = async (page, at, button = 'left') => {
  await move(page, typeof at === 'string' ? await centre(page, at) : at)
  await page.mouse.down({ button })
  await page.mouse.up({ button })
  await wait(page, 700)
}
const drag = async (page, from, to, held) => {
  await move(page, from)
  await page.mouse.down()
  await wait(page, 100)
  await page.mouse.move(to[0], to[1], { steps: 20 })
  await wait(page, 400)
  if (held) await held()
  await page.mouse.up()
  await wait(page, 900)
}
const look = (page, selector) =>
  page.locator(selector).first().evaluate((el) => ({
    background: getComputedStyle(el).backgroundColor,
    air: el.getAttribute('data-gos-air'),
    hover: el.matches(':hover'),
  }))
const box = (page, selector) =>
  page.locator(selector).first().evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) }
  })
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` })

/** 1 and 2: hover, clicks and menus on the layout page, `?air=mouse`. */
async function layout(browser, theme) {
  const page = await open(browser, `?air=mouse&theme=${theme}#layout`)
  const plain = await open(browser, `?theme=${theme}#layout`)
  for (const item of ['shell', 'iso']) {
    const selector = `[data-ml-item="${item}"]`
    const rest = await look(page, selector)
    await move(page, await centre(page, selector))
    await wait(page, 500)
    const over = await look(page, selector)
    await plain.locator(selector).hover()
    await wait(plain, 500)
    const real = await look(plain, selector)
    assert.equal(over.air, 'over', `${item} carries data-gos-air`)
    assert.equal(over.hover, false, `${item} is not under a real hover`)
    assert.notEqual(over.background, rest.background, `${item} lights up`)
    assert.equal(over.background, real.background, `${item}: the air hover looks like the mouse one`)
    note(`hover ${item}: rest ${rest.background}, air ${over.background}, mouse ${real.background}`)
    if (item === 'shell') await shot(page, `${theme}-1-dock-hover`)
  }
  await plain.context().close()

  const expanded = () => page.locator('[data-ml-item="explode"]').getAttribute('aria-expanded')
  await tap(page, '[data-ml-item="explode"]')
  assert.equal(await expanded(), 'true', 'the strip opens')
  await shot(page, `${theme}-1-strip`)
  await tap(page, '[data-ml-item="explode"]')
  assert.equal(await expanded(), 'false', 'the strip closes')
  await tap(page, '[data-ml-item="layers"]')
  assert.ok(await page.locator('.m-float:visible').count() > 0, 'the layers window opens')
  await shot(page, `${theme}-1-panel`)
  await tap(page, '[data-ml-item="layers"]')
  note('click: the strip opened and closed, the layers window opened')

  // 2: the view menu (on the background): a row lights up under the cursor, and a click chooses it
  await tap(page, [1000, 420], 'right')
  const row = '.mcm-row:has-text("Rayons X")'
  const rest = await look(page, row)
  await move(page, await centre(page, row))
  await wait(page, 500)
  const over = await look(page, row)
  assert.equal(over.air, 'over', 'the menu row carries data-gos-air')
  assert.notEqual(over.background, rest.background, 'the menu row lights up')
  await shot(page, `${theme}-2-menu`)
  await tap(page, row)
  assert.equal(await page.locator('.mcm-row').count(), 0, 'the menu closed')
  // the bench menu has an accordion: it opens on a click, not on hover (by design; the demo has no side submenu)
  await tap(page, [780, 330], 'right')
  const more = '.mcm-row:has-text("Ajouter une plaque")'
  await move(page, await centre(page, more))
  await wait(page, 700)
  assert.equal(await page.locator(more).getAttribute('aria-expanded'), 'false', 'an accordion does not open on hover')
  await tap(page, more)
  assert.equal(await page.locator(more).getAttribute('aria-expanded'), 'true', 'the accordion opens on a click')
  // a colour chosen in the same menu, which stays open (`keepOpen`): reopened on the bench, it shows the new one
  const sw = '.mcm-row__sw[aria-label="#c0392b"]'
  const current = async () => /is-current/.test(await page.locator(sw).getAttribute('class'))
  assert.equal(await current(), false)
  await tap(page, sw)
  await tap(page, [1000, 700])
  await tap(page, [780, 330], 'right')
  assert.equal(await current(), true, 'the colour acted')
  await tap(page, more)
  const child = '.mcm-row:has-text("Plaque ronde")'
  await move(page, await centre(page, child))
  await wait(page, 500)
  assert.equal((await look(page, child)).air, 'over', 'the row inside lights up')
  await shot(page, `${theme}-2-accordion`)
  await tap(page, child)
  assert.equal(await page.locator('.mcm-row').count(), 0, 'the menu closed')
  note(`menu: a row lit and chosen; accordion opened by a click; a colour swatch chosen; a row chosen in the accordion`)
  await page.context().close()
}

/** 3: the bottom sheet of a narrow screen. */
async function sheet(browser, theme) {
  const page = await open(browser, `?air=mouse&theme=${theme}&detents=1#layout`, NARROW, { hasTouch: true })
  await tap(page, '[data-ml-item="layers"]')
  const top = async () => (await box(page, '.ml-sheet')).y
  const start = await top()
  await shot(page, `${theme}-3-sheet`)
  let [x, y] = await centre(page, '.ml-sheet__grab')
  await drag(page, [x, y], [x, y - 260], async () => assert.match(await page.locator('.ml-sheet').getAttribute('class'), /is-dragging/))
  const up = await top()
  assert.ok(up < start - 100, `pulled up (${start} -> ${up})`)
  await shot(page, `${theme}-3-sheet-up`)
  ;[x, y] = await centre(page, '.ml-sheet__grab')
  await drag(page, [x, y], [x, 835])
  const gone = await top()
  assert.ok(gone > 700, `pulled down and closed (${gone})`)
  note(`sheet: top ${start}, pulled up to ${up}, pulled down to ${gone} (closed)`)
  await page.context().close()
}

/** 4: the space page: zones out of a window, windows, the drawer. */
async function space(browser, theme) {
  const page = await open(browser, `?space=1&air=mouse${theme === 'light' ? '&light' : ''}`)
  const zones = () => page.locator('.msp-zone').count()
  const tool = () => page.locator('[data-tools="tool"]').textContent()
  const edge = () => box(page, '.msp-zone')

  // the dock out of the « Outils » window, by its grip, held
  const to = [350, 650]
  await drag(page, await centre(page, '.ml-grip--x'), to, async () => assert.equal(await zones(), 1, 'the dock left the window'))
  assert.equal(await zones(), 1, 'the dock stays out')
  const landed = await edge()
  const followed = Math.abs(landed.x + landed.width / 2 - to[0]) < 200 && Math.abs(landed.y + landed.height / 2 - to[1]) < 60
  await shot(page, `${theme}-4-zone-out`)
  if (!followed) {
    await move(page, [600, 700])
    await wait(page)
    const later = await edge()
    const sticks = later.x !== landed.x || later.y !== landed.y
    known.push(`${theme}: space, a zone dragged out by its grip (MLayoutGrip): it left the window but stayed at ${landed.x},${landed.y} instead of following to ${to}; after the release it ${sticks ? `still follows the cursor with no button (now ${later.x},${later.y})` : 'did not move again'}`)
    note('KNOWN ' + known.at(-1))
    await shot(page, `${theme}-4-zone-stuck`)
    // a press and release on the page ends the grab that is still held
    await tap(page, [1150, 600])
  } else note(`zone: the dock followed the cursor to ${landed.x},${landed.y}`)

  // its buttons work outside the window
  const had = await tool()
  await tap(page, '.msp-zone button:has-text("Crayon")')
  assert.notEqual(await tool(), had, 'a button of the zone works on the page')
  // moved by its tab (the page's own handle: it stays in the page during the drag)
  const before = await edge()
  const [tx, ty] = await centre(page, '.msp-zone__tab')
  await drag(page, [tx, ty], [tx - 150, ty - 100])
  const after = await edge()
  assert.ok(Math.abs(after.x - before.x + 150) < 30 && Math.abs(after.y - before.y + 100) < 30, `the zone moves by its tab (${before.x},${before.y} -> ${after.x},${after.y})`)
  // and back by the round button
  await tap(page, '.msp-zone__btn')
  assert.equal(await zones(), 0, 'the put back button brings the zone home')
  note('zone: its button works outside, it moves by its tab, the put back button brings it home')

  // a window by its bar, then by its corner
  const bar = () => box(page, '.msp-bar')
  const from = await bar()
  await drag(page, [150, 115], [350, 600])
  const moved = await bar()
  assert.ok(Math.abs(moved.x - from.x - 200) < 30 && moved.y - from.y > 300, `the window moves by its bar (${from.x},${from.y} -> ${moved.x},${moved.y})`)
  const width = moved.width
  await drag(page, [moved.x + moved.width - 1, moved.y + 150], [moved.x + moved.width + 100, moved.y + 150])
  const sized = (await bar()).width
  assert.ok(sized > width + 50, `the window is resized by its edge (${width} -> ${sized})`)
  await shot(page, `${theme}-4-window`)
  note(`window: moved by its bar, ${width} -> ${sized} px wide by its edge`)

  // the drawer of the phone profile
  await tap(page, '[data-profile="phone"]')
  const drawer = () => page.locator('.msp-drawer').getAttribute('class')
  await tap(page, '.msp-drawer__handle')
  assert.match(await drawer(), /msp-drawer--open/, 'a click on the handle opens the drawer')
  await shot(page, `${theme}-4-drawer`)
  let [x, y] = await centre(page, '.msp-drawer__handle')
  await drag(page, [x, y], [x, 790])
  assert.doesNotMatch(await drawer(), /msp-drawer--open/, 'a drag down closes it')
  ;[x, y] = await centre(page, '.msp-drawer__handle')
  await drag(page, [x, y], [x, y - 300])
  assert.match(await drawer(), /msp-drawer--open/, 'a drag up opens it')
  note('drawer: opened by a click, closed and opened by a drag')
  await page.context().close()
}

/** 5: the drawn hand and the viewfinder, `?air=hands`. */
async function hands(browser, theme) {
  const page = await open(browser, `?air=hands&theme=${theme}#layout`)
  const aim = async (at) => {
    const [x, y] = typeof at === 'string' ? await centre(page, at) : at
    await page.evaluate(([x, y]) => window.__air.aimAt(x, y), [x, y])
    await wait(page, 300)
  }
  const click = async () => {
    await page.evaluate(() => window.__air.click())
    await wait(page, 60)
  }
  const mark = () =>
    page.evaluate(() => {
      const cursor = document.querySelector('.m-hands-aim__cursor')
      const ring = document.querySelector('.m-hands-aim__ring')
      const label = document.querySelector('.m-hands-aim__label')
      const pulse = [...document.querySelectorAll('.m-hands-aim__pulse')].at(-1)
      return {
        over: cursor?.classList.contains('m-hands-aim__cursor--over') ?? false,
        ring: ring && getComputedStyle(ring).borderTopColor,
        label: label?.classList.contains('m-hands-aim__label--on') ? label.textContent.trim() : '',
        pulse: pulse?.className.replace('m-hands-aim__pulse m-hands-aim__pulse--', '') ?? '',
      }
    })

  await aim('[data-ml-item="explode"]')
  const over = await mark()
  assert.equal(over.over, true, 'the ring says it is over a control')
  assert.match(over.label, /^Éclaté/, 'the name of the item')
  assert.equal((await look(page, '[data-ml-item="explode"]')).air, 'over', 'the item is hovered')
  await shot(page, `${theme}-5-aim-item`)
  const expanded = () => page.locator('[data-ml-item="explode"]').getAttribute('aria-expanded')
  await click()
  const clicked = await mark()
  assert.equal(clicked.pulse, 'hit', 'the click ring leaves')
  await shot(page, `${theme}-5-click`)
  await wait(page)
  assert.equal(await expanded(), 'true', 'the item reacted')

  await aim([1000, 420])
  const empty = await mark()
  assert.equal(empty.over, false, 'not over a control')
  assert.equal(empty.label, '', 'no label')
  assert.notEqual(empty.ring, over.ring, 'the ring changes colour')
  await shot(page, `${theme}-5-aim-empty`)
  await click()
  // the page's background is an element: the pointer presses it, so this is a `hit`
  const onBackground = (await mark()).pulse
  await wait(page)
  // a `miss` is a press that nothing takes: on an element the pointer leaves alone
  await page.evaluate(() => {
    const div = document.createElement('div')
    div.id = 'no-air'
    div.setAttribute('data-gos-no-air', '')
    div.style.cssText = 'position:fixed;left:940px;top:360px;width:120px;height:120px;border:1px dashed currentColor'
    document.body.appendChild(div)
  })
  await aim([1010, 430])
  await aim([1000, 420])
  await click()
  const onNothing = (await mark()).pulse
  await page.evaluate(() => document.getElementById('no-air').remove())
  assert.equal(onNothing, 'miss', 'nothing takes the press')
  note(`hands: over "${over.label}" ring ${over.ring}; empty ring ${empty.ring}; click on the item: ${clicked.pulse}, on the background: ${onBackground}, on a data-gos-no-air element: ${onNothing}`)

  // the real mouse drives the drawn hand, and its button clicks
  const xray = () => page.locator('[data-ml-item="xray"]').getAttribute('aria-pressed')
  const was = await xray()
  await move(page, await centre(page, '[data-ml-item="xray"]'))
  await wait(page, 1500)
  await page.mouse.down()
  await page.mouse.up()
  await wait(page, 800)
  assert.notEqual(await xray(), was, 'a mouse press lowers the index: the item reacted')
  note('hands: the real mouse aimed and clicked too')
  await page.context().close()
}

/** 6: MFloat windows, on the default page. */
async function floats(browser, theme) {
  const page = await open(browser, `?air=mouse${theme === 'light' ? '&light' : ''}`)
  const lock = `.m-float[aria-label="Journal"] .m-float__btn[aria-label="Agrandir vers le bas"]`
  const rest = await look(page, lock)
  await move(page, await centre(page, lock))
  await wait(page, 500)
  const over = await look(page, lock)
  assert.equal(over.air, 'over')
  assert.notEqual(over.background, rest.background, 'a button of the bar lights up')
  await shot(page, `${theme}-6-bar-hover`)

  // the « Calques » window: the journal takes the whole height, so it cannot move down
  const window_ = '.m-float[aria-label="Calques"]'
  const start = await box(page, window_)
  const [x, y] = await centre(page, `${window_} .m-float__title`)
  await drag(page, [x, y], [x - 250, y + 200])
  const moved = await box(page, window_)
  assert.ok(Math.abs(moved.x - start.x + 250) < 40 && moved.y - start.y > 150, `moved by the bar (${start.x},${start.y} -> ${moved.x},${moved.y})`)

  const handle = `${window_} .m-resize`
  const [hx, hy] = await centre(page, handle)
  const out_ = hx < moved.x + moved.width / 2 ? -80 : 80
  await drag(page, [hx, hy], [hx + out_, hy + 80])
  const sized = await box(page, window_)
  assert.ok(sized.width > moved.width + 40 || sized.height > moved.height + 40, `resized (${moved.width}x${moved.height} -> ${sized.width}x${sized.height})`)

  await tap(page, `${window_} .m-float__btn[aria-label*="Replier"]`)
  const folded = await box(page, window_)
  assert.ok(folded.height < sized.height - 50, `collapsed (${sized.height} -> ${folded.height})`)
  await shot(page, `${theme}-6-collapsed`)
  note(`float: button hover, moved ${start.x},${start.y} -> ${moved.x},${moved.y}, resized ${moved.width}x${moved.height} -> ${sized.width}x${sized.height}, collapsed to ${folded.height}`)
  await page.context().close()
}

;(async () => {
  const browser = await chromium.launch()
  try {
    for (const theme of ['light', 'dark']) {
      for (const [name, check] of [['1-2 layout', layout], ['3 sheet', sheet], ['4 space', space], ['5 hands', hands], ['6 float', floats]]) {
        console.log(`${theme} ${name}`)
        await check(browser, theme)
      }
    }
    // 7
    assert.deepEqual(problems, [], 'no error nor warning in the console')
    console.log(`all checks passed, console clean, ${known.length} KNOWN line(s)`)
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  if (problems.length) console.error(problems.slice(0, 10))
  process.exit(1)
})
