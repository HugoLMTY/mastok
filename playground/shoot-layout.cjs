// Screenshots of the MLayout page (Playwright, Chromium). Usage: node shoot-layout.cjs <outDir> [baseUrl]
const { chromium } = require('playwright')
const out = process.argv[2]
const base = process.argv[3] || 'http://localhost:5199/'
const sizes = [
  ['1280x800', 1280, 800],
  ['1024x768', 1024, 768],
  ['768x1024', 768, 1024],
  ['390x844', 390, 844],
]
const wait = (page, ms = 700) => page.waitForTimeout(ms)
;(async () => {
  const browser = await chromium.launch()
  for (const theme of ['light', 'dark']) {
    for (const [label, width, height] of sizes) {
      const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: width < 800 })
      const page = await ctx.newPage()
      const errors = []
      page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.type() + ': ' + m.text()))
      page.on('pageerror', (e) => errors.push(String(e)))
      await page.addInitScript(() => localStorage.clear())
      await page.goto(`${base}?theme=${theme}#layout`)
      await wait(page, 1000)
      await page.screenshot({ path: `${out}/${label}-${theme}.png` })
      if (theme === 'dark' || label === '1280x800') {
        // the strip: a tool opened
        await page.locator('[data-ml-item="explode"]').click()
        await wait(page)
        await page.screenshot({ path: `${out}/${label}-${theme}-strip.png` })
        await page.locator('[data-ml-item="explode"]').click()
        await wait(page)
        // windows (or the sheet on a narrow screen): open the layers panel and the launcher
        await page.locator('[data-ml-item="layers"]').click()
        await wait(page)
        if (width >= 768) await page.locator('[data-ml-toggle="stack"]').first().click()
        await wait(page)
        await page.screenshot({ path: `${out}/${label}-${theme}-panels.png` })
        if (width < 768) {
          // the sheet closes, then the launchers open
          await page.locator('.ml-sheet__close').click()
          await wait(page)
          await page.locator('[data-ml-toggle="stack"]').first().click()
          await wait(page)
          await page.screenshot({ path: `${out}/${label}-${theme}-launcher.png` })
        }
        await page.evaluate(() => {
          const l = window.__layout
          l.teardown.exit()
          l.teardown.focusStart('right')
          l.teardown.next()
        })
        await wait(page, 400)
        await page.screenshot({ path: `${out}/${label}-${theme}-focus.png` })
      }
      if (errors.length) console.log(label, theme, 'CONSOLE', errors.slice(0, 6))
      await ctx.close()
    }
  }
  await browser.close()
})()
