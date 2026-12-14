import type Point from '@arcgis/core/geometry/Point.js'
import { expect, test, type Page } from '@playwright/test'
import places from '../src/data/test-places.json' with { type: 'json' }

const cafe = places.find((place) => place.name === 'Test Cafe A')!
const restaurant = places.find((place) => place.name === 'Test Restaurant C')!

async function openApp(page: Page): Promise<void> {
  await page.goto('/')
  await expect(page.getByTestId('test-mode')).toBeVisible()
  await expect(page.getByTestId('place-item')).toHaveCount(places.length)
  await page.waitForFunction(() => document.querySelector('arcgis-map')?.ready === true)
}

/** Where a place's marker is on the page. */
async function markerPosition(page: Page, id: string): Promise<{ x: number; y: number }> {
  return page.evaluate((placeId) => {
    const map = document.querySelector('arcgis-map')!
    const marker = map.graphics.find((graphic) => graphic.attributes?.placeId === placeId)!
    const point = map.toScreen(marker.geometry as Point)!
    const box = map.getBoundingClientRect()
    return { x: box.left + point.x, y: box.top + point.y }
  }, id)
}

test('the list shows every test place, marked as test data', async ({ page }) => {
  await openApp(page)
  await expect(page.getByTestId('place-item').first()).toHaveJSProperty('label', places[0]!.name)
  await expect(page.getByTestId('list-notice')).toContainText('Test data')
  await expect(page.getByTestId('data-attribution')).toHaveText('Test data: fictional places')
})

test('selecting a place in the list shows its details', async ({ page }) => {
  await openApp(page)
  await page.getByTestId('place-item').filter({ hasText: cafe.name }).click()

  const details = page.getByTestId('details')
  await expect(details).toBeVisible()
  await expect(details).toHaveJSProperty('heading', cafe.name)
  await expect(page.getByTestId('details-category')).toHaveText(cafe.category)
  await expect(page.getByTestId('details-address')).toHaveText(cafe.details.address!)
  await expect(page.getByTestId('details-website')).toHaveText('example.com/test-cafe-a')
})

test('details leave out what a place does not have', async ({ page }) => {
  await openApp(page)
  await page.getByTestId('place-item').filter({ hasText: 'Test Sandwich Shop J' }).click()
  await expect(page.getByTestId('details-category')).toHaveText('Sandwich Spot')
  await expect(page.getByTestId('details-address')).toHaveCount(0)
  await expect(page.getByTestId('details-website')).toHaveCount(0)
})

test('clicking a place on the map selects it', async ({ page }) => {
  await openApp(page)
  const { x, y } = await markerPosition(page, restaurant.id)
  await page.mouse.click(x, y)

  await expect(page.getByTestId('details')).toHaveJSProperty('heading', restaurant.name)
  await expect(page.getByTestId('place-item').filter({ hasText: restaurant.name })).toHaveJSProperty('selected', true)
})

test('test mode never calls the Places service', async ({ page }) => {
  const placesRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('places-api.arcgis.com')) placesRequests.push(request.url())
  })
  await openApp(page)
  await page.getByTestId('place-item').filter({ hasText: cafe.name }).click()
  await expect(page.getByTestId('details-address')).toHaveText(cafe.details.address!)
  expect(placesRequests).toEqual([])
})
