import { expect, test, type Page } from '@playwright/test'

const warning = 'Walk areas aren’t available right now.'
const advice = 'Sign in with an ArcGIS account that has service area access.'

async function expectPartialFailure(page: Page) {
  await page.goto('/?test&walkArea=partial')
  const notice = page.getByTestId('walk-notice')
  const legend = page.getByTestId('walk-legend')
  await expect(notice.or(legend).filter({ visible: true }).first()).toBeVisible()
  expect(await notice.isVisible()).toBe(true)
  await expect(notice).toHaveText(warning)
}

test('AC-12: a general walk area warning appears above the restaurants', async ({ page }) => {
  await page.goto('/?test&walkArea=unavailable')
  const notice = page.getByTestId('walk-notice')
  const list = page.getByTestId('place-list')
  await expect(notice).toBeVisible()
  expect((await notice.textContent())?.trim()).toBe(warning)
  await expect(list).toBeVisible()
  const banner = await notice.boundingBox()
  const restaurants = await list.boundingBox()
  expect(banner!.y + banner!.height).toBeLessThanOrEqual(restaurants!.y + 1)
})

test('AC-13: after a partial solve, a listed restaurant still opens its details', async ({ page }) => {
  await expectPartialFailure(page)
  const cafe = page.getByTestId('place-item').first()
  await expect(cafe).toHaveJSProperty('label', 'Test Cafe A')
  await cafe.click()
  await expect(page.getByTestId('details')).toBeVisible()
  await expect(page.getByTestId('details')).toHaveJSProperty('heading', 'Test Cafe A')
  await expect(page.getByTestId('details-address')).toBeVisible()
})

test('AC-15: missing the 15-minute polygon suppresses all walk controls and shading', async ({ page }) => {
  await expectPartialFailure(page)
  const map = page.getByTestId('map')
  await expect(map).toBeVisible()
  await expect.poll(() => map.evaluate((element) => {
    const { view } = element as HTMLElement & {
      view?: {
        ready: boolean
        map: { findLayerById(id: string): { graphics: { length: number } } | undefined }
      }
    }
    if (!view?.ready) return null
    return view.map.findLayerById('walk-area')?.graphics.length ?? 0
  })).toBe(0)
  for (const id of ['walk-controls', 'walk-time', 'walk-5', 'walk-10', 'walk-15', 'walk-legend']) {
    await expect(page.getByTestId(id)).toBeHidden()
  }
})

test('AC-16: only access failures suggest signing in with service area access', async ({ page }) => {
  for (const mode of ['no-access', 'unavailable', 'partial']) {
    await page.goto(`/?test&walkArea=${mode}`)
    const notice = page.getByTestId('walk-notice')
    await expect(notice).toBeVisible()
    expect((await notice.textContent())?.trim()).toBe(mode === 'no-access' ? `${warning} ${advice}` : warning)
  }
})
