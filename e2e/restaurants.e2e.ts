import type Point from '@arcgis/core/geometry/Point.js'
import { expect, test, type Page } from '@playwright/test'
import places from '../src/data/restaurants.json' with { type: 'json' }

const tuCasa = places.find((place) => place.name === 'Tu Casa')!
const terlingua = places.find((place) => place.name === 'Terlingua')!

async function openApp(page: Page): Promise<void> {
  await page.goto('/')
  await expect(page.getByTestId('test-mode')).toBeVisible()
  await page.waitForFunction(() => document.querySelector('arcgis-map')?.ready === true)
}

/** Where a restaurant's marker is on the page. */
async function markerPosition(page: Page, osmId: string): Promise<{ x: number; y: number }> {
  return page.evaluate((id) => {
    const map = document.querySelector('arcgis-map')!
    const marker = map.graphics.find((graphic) => graphic.attributes?.osmId === id)!
    const point = map.toScreen(marker.geometry as Point)!
    const box = map.getBoundingClientRect()
    return { x: box.left + point.x, y: box.top + point.y }
  }, osmId)
}

test('the list shows every restaurant', async ({ page }) => {
  await openApp(page)
  const items = page.getByTestId('restaurant-item')
  await expect(items).toHaveCount(places.length)
  await expect(items.first()).toHaveJSProperty('label', places[0]!.name)
})

test('selecting a restaurant in the list shows its details', async ({ page }) => {
  await openApp(page)
  await page.getByTestId('restaurant-item').filter({ hasText: tuCasa.name }).click()

  const details = page.getByTestId('details')
  await expect(details).toBeVisible()
  await expect(details).toHaveJSProperty('heading', tuCasa.name)
  await expect(page.getByTestId('details-cuisine')).toHaveText('Salvadoran')
  await expect(page.getByTestId('details-address')).toHaveText(tuCasa.address!)
})

test('clicking a restaurant on the map selects it', async ({ page }) => {
  await openApp(page)
  const { x, y } = await markerPosition(page, terlingua.osmId)
  await page.mouse.click(x, y)

  await expect(page.getByTestId('details')).toHaveJSProperty('heading', terlingua.name)
  await expect(page.getByTestId('restaurant-item').filter({ hasText: terlingua.name })).toHaveJSProperty('selected', true)
})
