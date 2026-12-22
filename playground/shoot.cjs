// Screenshots of the playground (Playwright, Chromium). Usage: node shoot.cjs <outDir> [url]
const { chromium } = require('playwright')
const out = process.argv[2]
const url = process.argv[3] || 'http://localhost:5199/'
const shots = [
  ['tablet-landscape-light', 1024, 768, 'light'],
  ['tablet-landscape-dark', 1024, 768, 'dark'],
  ['tablet-portrait-light', 768, 1024, 'light'],
  ['tablet-portrait-dark', 768, 1024, 'dark'],
  ['phone-dark', 390, 844, 'dark'],
]
;(async () => {
  const browser = await chromium.launch()
  for (const [name, width, height, theme] of shots) {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: width < 800 })
    const page = await ctx.newPage()
    const errors = []
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.addInitScript(() => localStorage.clear())
    await page.goto(url)
    await page.evaluate((t) => { document.body.className = 'body--' + t }, theme)
    // The page's own watcher also sets the class from its `dark` ref: click the toggle when needed.
    const label = await page.locator('.bar__btn').first().innerText()
    if ((theme === 'light') === (label === 'Clair')) await page.locator('.bar__btn').first().click()
    await page.waitForTimeout(900)
    await page.screenshot({ path: `${out}/${name}.png` })
    if (name === 'tablet-landscape-dark') {
      await page.locator('[aria-label^="Opacité de Journal"]').click()
      await page.waitForTimeout(300)
      await page.screenshot({ path: `${out}/opacity-popover.png` })
      await page.keyboard.press('Escape')
      await page.locator('[aria-label^="Replier Partie"]').click()
      await page.waitForTimeout(500)
      await page.screenshot({ path: `${out}/collapsed.png` })
    }
    if (errors.length) console.log(name, 'ERRORS', errors)
    await ctx.close()
  }
  await browser.close()
})()
