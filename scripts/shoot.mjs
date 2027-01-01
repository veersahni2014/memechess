// Dev helper: opens the app in the locally installed Chrome and saves screenshots.
// Usage: node scripts/shoot.mjs [baseUrl]
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const BASE = process.argv[2] || 'http://127.0.0.1:5173'
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
mkdirSync('shots', { recursive: true })

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: [],
})
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const page = await context.newPage()
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(`PAGEERROR: ${e.message}`))

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForTimeout(500)
await page.screenshot({ path: 'shots/menu.png', fullPage: false })

await page.getByRole('button', { name: /Start game/i }).click()
await page.waitForTimeout(2000)
await page.screenshot({ path: 'shots/game.png', fullPage: false })

console.log('errors:', errors)
await browser.close()
