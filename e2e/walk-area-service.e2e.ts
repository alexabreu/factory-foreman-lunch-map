import type GraphicsLayer from '@arcgis/core/layers/GraphicsLayer.js'
import type MapView from '@arcgis/core/views/MapView.js'
import { expect, test, type Page } from '@playwright/test'
import sample from '../src/data/test-walk-area.json' with { type: 'json' }

const x = -70.2515783
const y = 43.6655646
const endpoint = '/test/NAServer/ServiceArea_World'
const unavailable = /(?:The 5-minute walk area isn't|Walk areas aren’t) available right now\./
const access = 'Sign in with an ArcGIS account that has service area access.'
const ring: [number, number][] = [
  [x - 0.002, y - 0.001],
  [x, y + 0.003],
  [x + 0.004, y - 0.001],
  [x - 0.002, y - 0.001],
]
const walking = {
  id: 'walk5',
  name: 'Walking Time',
  type: 'WALK',
  impedanceAttributeName: 'WalkTime',
  timeAttributeName: 'WalkTime',
  distanceAttributeName: 'Kilometers',
  restrictionAttributeNames: ['Walking'],
  attributeParameterValues: [],
}
const driving = {
  ...walking,
  id: 'drive',
  name: 'Driving Time',
  type: 'AUTOMOBILE',
  impedanceAttributeName: 'TravelTime',
  timeAttributeName: 'TravelTime',
  restrictionAttributeNames: ['Driving'],
}
const sequence = ['description', 'retrieveTravelModes', 'solveServiceArea']

async function service(page: Page, failure?: 'lookup' | 'denied' | 'unavailable' | 'partial') {
  const calls: string[] = []
  const solves: URLSearchParams[] = []
  await page.route(/\/NAServer\/|\/retrieveTravelModes|\/solveServiceArea/i, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.replace(/\/$/, '')
    if (url.origin !== new URL(page.url()).origin || !path.startsWith(endpoint)) {
      calls.push(url.href)
      return route.abort()
    }
    const operation = path === endpoint ? 'description' : path.slice(endpoint.length + 1)
    calls.push(operation)
    if (operation === 'description') {
      return route.fulfill({ json: { currentVersion: 11.2 } })
    }
    if (operation === 'retrieveTravelModes' && failure !== 'lookup') {
      return route.fulfill({
        json: { defaultTravelMode: driving.id, supportedTravelModes: [driving, walking] },
      })
    }
    if (operation === 'solveServiceArea') {
      const params = url.searchParams
      new URLSearchParams(request.postData() ?? '').forEach((value, key) => params.set(key, value))
      solves.push(params)
      if (!failure || failure === 'partial') {
        const breaks = failure === 'partial' ? [5, 10] : [5, 15, 10]
        return route.fulfill({
          json: {
            saPolygons: {
              spatialReference: { wkid: 4326 },
              geometryType: 'esriGeometryPolygon',
              features: breaks.map(minutes => ({
                geometry: { rings: [minutes === 5 ? ring : ring.map(([lon, lat]) => [
                  x + (lon - x) * minutes / 5, y + (lat - y) * minutes / 5,
                ])] },
                attributes: { FromBreak: 0, ToBreak: minutes },
              })),
            },
            messages: [],
          },
        })
      }
    }
    const code = failure === 'unavailable' ? 500 : 403
    return route.fulfill({
      status: failure === 'lookup' ? 403 : 200,
      json: { error: { code, message: 'Service error', details: [] } },
    })
  })
  return { calls, solves }
}

type MapElement = HTMLElement & { view: MapView }

async function state(page: Page) {
  return page.getByTestId('map').evaluate((element) => {
    const { view } = element as MapElement
    if (!view?.ready) return null
    const layer = view.map?.findLayerById('walk-area') as GraphicsLayer | undefined
    const polygon = layer?.graphics.at(0)?.geometry
    const office = view.graphics.find(
      (g) => !g.attributes?.placeId && g.geometry?.type === 'point',
    )?.geometry
    return {
      hasOffice: !!office,
      count: layer?.graphics.length ?? 0,
      places: view.graphics.filter((g) => g.attributes?.placeId).length,
      inside: polygon?.type === 'polygon' && office?.type === 'point' && polygon.contains(office),
      rings: polygon?.type === 'polygon' ? polygon.rings : [],
    }
  })
}

async function expectNotice(page: Page, denied: boolean) {
  const notice = page.getByTestId('walk-notice')
  const legend = page.getByTestId('walk-legend')
  await expect.poll(async () => await legend.isVisible() || await notice.isVisible()).toBe(true)
  expect(await legend.isVisible()).toBe(false)
  await expect(notice).toBeVisible()
  await expect(notice).toContainText(unavailable)
  if (denied) await expect(notice).toContainText(access)
  else await expect(notice).not.toContainText(access)
  await expect(page.getByTestId('walk-legend')).toBeHidden()
  await expect.poll(async () => (await state(page))?.places ?? 0).toBeGreaterThan(0)
  expect((await state(page))?.count).toBe(0)
}

async function interact(page: Page) {
  const map = page.getByTestId('map')
  await expect.poll(async () => (await state(page))?.places ?? 0).toBeGreaterThan(0)
  const target = await map.evaluate(async (element) => {
    const { view } = element as MapElement
    const place = view.graphics.find((g) => g.attributes?.placeId && g.geometry?.type === 'point')
    if (place?.geometry?.type !== 'point') return null
    await view.goTo({ center: place.geometry, zoom: view.zoom + 1 }, { animate: false })
    const point = view.toScreen(place.geometry)
    return (
      point && {
        position: { x: point.x, y: point.y },
        id: place.attributes.placeId as string,
        symbol: place.symbol?.toJSON(),
      }
    )
  })
  expect(target).toBeTruthy()
  await expect
    .poll(() =>
      map.evaluate(async (element, { position, id }) => {
        const { view } = element as MapElement
        const { results } = await view.hitTest(position)
        return results.some(
          (hit) => hit.type === 'graphic' && hit.graphic.attributes?.placeId === id,
        )
      }, target!),
    )
    .toBe(true)
  await map.click({ position: target!.position })
  await expect
    .poll(() =>
      map.evaluate((element, { id, symbol }) => {
        const { view } = element as MapElement
        const selected = view.graphics.find((g) => g.attributes?.placeId === id)
        return !!selected && JSON.stringify(selected.symbol?.toJSON()) !== JSON.stringify(symbol)
      }, target!),
    )
    .toBe(true)
}

test('AC-1: the sample and the distinct service polygon each shade the office', async ({
  page,
}) => {
  const { calls } = await service(page)
  await page.goto('/?test')
  const legend = page.getByTestId('walk-legend')
  await expect(legend).toBeVisible()
  expect(await state(page)).toMatchObject({ count: 1, inside: true, rings: sample.rings })
  expect(calls).toEqual([])
  await page.goto('/?test&walkArea=service')
  await expect(legend).toBeVisible()
  expect(await state(page)).toMatchObject({ count: 1, inside: true, rings: [ring] })
  await expect(page.getByTestId('walk-notice')).toBeHidden()
  expect(calls).toEqual(sequence)
})

test('AC-3: solve requests five minutes of Walking Time from the office', async ({ page }) => {
  const { calls, solves } = await service(page)
  await page.goto('/?test&walkArea=service')
  await expect(page.getByTestId('walk-legend')).toBeVisible()
  expect(calls).toEqual(sequence)
  const params = solves[0]!
  expect(params.get('defaultBreaks')?.split(',')).toContain('5')
  expect(JSON.parse(params.get('travelMode')!)).toMatchObject({
    name: walking.name,
    impedanceAttributeName: 'WalkTime',
  })
  expect(JSON.parse(params.get('facilities')!).features).toMatchObject([{ geometry: { x, y } }])
})

test('AC-15: a solve missing the 15-minute area leaves no partial shading', async ({ page }) => {
  const { calls, solves } = await service(page, 'partial')
  await page.goto('/?test&walkArea=service')
  const notice = page.getByTestId('walk-notice')
  await expect(notice.or(page.getByTestId('walk-legend')).filter({ visible: true }).first()).toBeVisible()
  expect(await notice.isVisible()).toBe(true)
  await expectNotice(page, false)
  await expect(notice).toContainText('Walk areas aren’t available right now.')
  expect(calls).toEqual(sequence)
  const params = solves[0]!
  expect(params.get('defaultBreaks')).toBe('5,10,15')
  expect(params.get('splitPolygonsAtBreaks')).toBe('false')
  expect(params.get('travelDirection')).toBe('esriNATravelDirectionFromFacility')
})

test('AC-6: an unavailable sample leaves restaurants and a warning', async ({ page }) => {
  await page.goto('/?test&walkArea=unavailable')
  await expectNotice(page, false)
})

for (const failure of ['privilege', 'lookup', 'denied'] as const) {
  test(`AC-7: missing access at ${failure} shows sign-in advice and stops requests`, async ({
    page,
  }) => {
    const missing = failure === 'privilege'
    const { calls } = await service(page, missing ? undefined : failure)
    await page.goto('/?test&walkArea=' + (missing ? 'no-access' : 'service'))
    await expectNotice(page, true)
    expect(calls).toEqual(missing ? [] : failure === 'lookup' ? sequence.slice(0, 2) : sequence)
  })
}

test('AC-10: panning, zooming and opening a restaurant keep the original area', async ({
  page,
}) => {
  const { calls } = await service(page)
  await page.goto('/?test&walkArea=service')
  await expect(page.getByTestId('walk-legend')).toBeVisible()
  await interact(page)
  expect(calls).toEqual(sequence)
})

test('AC-11: a failed solve repeats only on reload', async ({ page }) => {
  const { calls } = await service(page, 'unavailable')
  await page.goto('/?test&walkArea=service-fail')
  await expectNotice(page, false)
  await interact(page)
  expect(calls).toEqual(sequence)
  await page.reload()
  await expectNotice(page, false)
  expect(calls).toEqual([...sequence, ...sequence])
})

test('AC-13: signed out shows neither a walk area nor its legend or notice', async ({ page }) => {
  const { calls } = await service(page)
  await page.goto('/?test&signedOut=1')
  await expect.poll(async () => (await state(page))?.hasOffice).toBe(true)
  expect(await state(page)).toMatchObject({ count: 0, places: 0 })
  await expect(page.getByTestId('walk-legend')).toBeHidden()
  await expect(page.getByTestId('walk-notice')).toBeHidden()
  expect(calls).toEqual([])
})
