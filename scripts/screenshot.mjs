// Takes docs/screenshot.png from the app in test mode, with one place selected.
//
//   pnpm preview:test            # in one terminal
//   pnpm screenshot [url]        # in another; url defaults to http://localhost:4173
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const url = process.argv[2] ?? 'http://localhost:4173'
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
await page.goto(url)
await page.waitForFunction(() => document.querySelector('arcgis-map')?.ready === true)
await page.getByTestId('restaurant-item').filter({ hasText: 'Baharat' }).click()
await page.waitForFunction(() => {
  const map = document.querySelector('arcgis-map')
  return map?.stationary && !map.updating
})
await page.evaluate(async () => {
  await document.fonts.ready
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
})
await page.screenshot({ path: fileURLToPath(new URL('../docs/screenshot.png', import.meta.url)) })
await browser.close()
console.log('Wrote docs/screenshot.png')
