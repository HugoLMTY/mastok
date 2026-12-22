// Drives the playground with real pointer events (Playwright). Usage: node drive.cjs [url]
const { chromium } = require('playwright')
const url = process.argv[2] || 'http://localhost:5199/'
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1 }
;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.addInitScript(() => localStorage.clear())
  await page.goto(url)
  await page.waitForTimeout(1200)
  const win = (name) => page.locator(`.m-float[aria-label="${name}"]`)
  const box = async (name) => win(name).boundingBox()
  const ready = await win('Météo').getAttribute('data-gos-ready')
  ok(ready !== null, 'window marked data-gos-ready')

  // drag by the bar: moves, then snaps near an edge
  let b = await box('Météo')
  await page.mouse.move(b.x + 60, b.y + 18)
  await page.mouse.down()
  await page.mouse.move(b.x + 160, b.y + 120, { steps: 8 })
  await page.mouse.move(b.x + 300, b.y + 220, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(400)
  let a = await box('Météo')
  ok(Math.abs(a.x - b.x - 240) < 40 && a.y - b.y > 150, `drag moved the window (${Math.round(a.x - b.x)}, ${Math.round(a.y - b.y)})`)
  ok(await page.locator('.m-float[aria-label="Météo"] .m-float__reveal--on').count() === 1, 'reset button revealed after the move')
  // snapping: drop 6 px from the left edge of the host
  b = a
  await page.mouse.move(b.x + 60, b.y + 18)
  await page.mouse.down()
  await page.mouse.move(b.x - 40, b.y + 18, { steps: 6 })
  await page.mouse.move(14 + 60 - 3, b.y + 18, { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(400)
  a = await box('Météo')
  ok(Math.abs(a.x - 8) <= 1, `edge snapping: x = ${Math.round(a.x)} (margin 8)`)

  // resize by the grip
  b = await box('Partie en cours')
  const grip = win('Partie en cours').locator('.m-resize')
  const g = await grip.boundingBox()
  await page.mouse.move(g.x + g.width - 8, g.y + g.height - 8)
  await page.mouse.down()
  await page.mouse.move(g.x + g.width + 60, g.y + g.height + 5, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  a = await box('Partie en cours')
  ok(a.width > b.width + 40, `grip drag widened the window (${Math.round(b.width)} -> ${Math.round(a.width)})`)

  // keyboard on the grip
  await grip.focus()
  const w0 = (await box('Partie en cours')).width
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(200)
  const w1 = (await box('Partie en cours')).width
  ok(w1 > w0 + 10, `arrows on the grip resize (${Math.round(w0)} -> ${Math.round(w1)})`)

  // double click the bar collapses
  const bar = win('Journal').locator('.m-float__bar')
  const bb = await bar.boundingBox()
  const h0 = (await box('Journal')).height
  await page.mouse.dblclick(bb.x + 40, bb.y + 18)
  await page.waitForTimeout(600)
  const h1 = (await box('Journal')).height
  ok((await win('Journal').getAttribute('data-gos-collapsed')) !== null && h1 < h0 / 2, `double click collapsed (${Math.round(h0)} -> ${Math.round(h1)}px)`)
  await page.screenshot({ path: '/tmp/shots/drive-collapsed.png' })
  await page.mouse.dblclick(bb.x + 40, bb.y + 18)
  await page.waitForTimeout(600)
  ok((await win('Journal').getAttribute('data-gos-collapsed')) === null, 'double click expanded again')

  // tapToCollapse: Calques collapses on one click on the bar, not after a drag (it re-anchors: measure each time)
  const cbar = () => win('Calques').locator('.m-float__bar').boundingBox()
  let cb = await cbar()
  await page.mouse.click(cb.x + 60, cb.y + 20)
  await page.waitForTimeout(500)
  ok((await win('Calques').getAttribute('data-gos-collapsed')) !== null, 'tapToCollapse: a tap collapses')
  cb = await cbar()
  await page.mouse.click(cb.x + 60, cb.y + 20)
  await page.waitForTimeout(500)
  ok((await win('Calques').getAttribute('data-gos-collapsed')) === null, 'tapToCollapse: a second tap expands')
  cb = await cbar()
  await page.mouse.move(cb.x + 60, cb.y + 20)
  await page.mouse.down()
  await page.mouse.move(cb.x + 20, cb.y - 60, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(400)
  ok((await win('Calques').getAttribute('data-gos-collapsed')) === null, 'tapToCollapse: a drag does not collapse')

  // pin, then drag does not move
  await page.locator('[aria-label^="Verrouiller la position et la taille de Calques"]').click()
  b = await box('Calques')
  await page.mouse.move(b.x + 60, b.y + 20)
  await page.mouse.down()
  await page.mouse.move(b.x + 200, b.y + 100, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  a = await box('Calques')
  ok(Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1, 'pinned window does not move')
  ok((await win('Calques').locator('.m-resize').count()) === 0, 'pinned window has no grip')

  // opacity slider through the popover
  await page.locator('[aria-label^="Opacité de Journal"]').click()
  const range = page.locator('.m-float__pop input[type=range]')
  await range.fill('50')
  await page.waitForTimeout(200)
  ok((await win('Journal').evaluate((e) => e.style.opacity)) === '0.5', 'opacity slider sets 0.5')
  await page.mouse.click(5, 780)
  ok((await page.locator('.m-float__pop').count()) === 0, 'outside press closes the popover')

  // close then reopen from the toolbar
  await page.locator('[aria-label^="Fermer Journal"]').click()
  ok((await win('Journal').count()) === 0, 'close hides the window')
  await page.locator('.bar__btn', { hasText: 'log' }).click()
  await page.waitForTimeout(500)
  ok((await win('Journal').count()) === 1, 'toolbar reopens it')
  await browser.close()
})()
