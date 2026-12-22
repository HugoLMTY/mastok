// Screenshots of the context menu (MContextMenu) on the #layout page. Usage: node shoot-menu.cjs <outDir> (a dev server on :5199)
const { chromium } = require('playwright')
const out = process.argv[2]
;(async () => {
  const browser = await chromium.launch()
  for (const theme of ['dark', 'light']) {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 800 }, deviceScaleFactor: 2 })
    const page = await ctx.newPage()
    const errors = []
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.text()))
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto(`http://localhost:5199/?theme=${theme}#layout`)
    await page.waitForTimeout(1200)
    await page.mouse.click(600, 120, { button: 'right' })
    await page.waitForTimeout(500)
    await page.screenshot({ path: `${out}/mcontextmenu-${theme}.png` })
    if (theme === 'dark') {
      await page.keyboard.press('Escape'); await page.waitForTimeout(200)
      await page.mouse.click(250, 300, { button: 'right' })
      await page.waitForTimeout(300)
      await page.locator('[data-mcm-id="couleurs"]').hover()
      await page.waitForTimeout(600)
      await page.screenshot({ path: `${out}/mcontextmenu-submenu.png` })
    }
    console.log(theme, errors.slice(0, 5))
    await ctx.close()
  }
  await browser.close()
})()
