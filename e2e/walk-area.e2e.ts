import { expect, test, type Page } from '@playwright/test'

async function shown(page: Page) {
  await expect(page.getByTestId('walk-legend')).toBeVisible({ timeout: 12000 })
}

async function hold(page: Page) {
  await page.goto('/?test&walkArea=hold')
  await expect.poll(() => page.evaluate(() => 'releaseWalkArea' in window), {
    timeout: 12000,
  }).toBe(true)
}

async function release(page: Page) {
  await page.evaluate(() => (window as Window & { releaseWalkArea?: () => void }).releaseWalkArea!())
  await shown(page)
}

async function restaurants(page: Page) {
  return page.getByTestId('map').evaluate((element) => {
    const { view, map } = element as HTMLArcgisMapElement
    if (!view?.stationary || view.updating) return []
    const layer = map?.findLayerById('walk-area')
    const area = (layer as { graphics: typeof view.graphics } | undefined)?.graphics.at(0)?.geometry
    return view.graphics.toArray().flatMap(g => {
      const point = g.geometry
      if (!g.attributes?.placeId || point?.type !== 'point') return []
      const screen = view.toScreen(point)
      if (!screen) return []
      const { x, y } = screen
      return {
        id: g.attributes.placeId as string,
        symbol: JSON.stringify(g.symbol?.toJSON()),
        inside: area?.type === 'polygon' ? area.contains(point) : undefined,
        x, y,
        visible: x > 0 && y > 0 && x < view.width && y < view.height,
      }
    })
  })
}

async function ready(page: Page, shaded: boolean) {
  let dots: Awaited<ReturnType<typeof restaurants>> = []
  await expect.poll(async () => {
    dots = await restaurants(page)
    return dots.some(dot => dot.visible && (!shaded || dot.inside))
  }, { timeout: 12000 }).toBe(true)
  return dots
}

async function expectTopMarker(page: Page, { x, y, id }: { x: number, y: number, id: string }) {
  await expect.poll(() => page.getByTestId('map').evaluate(async (element, point) => {
    const { view } = element as HTMLArcgisMapElement
    const { results } = await view.hitTest(point)
    const first = results.find(result => result.type === 'graphic')
    return first?.type === 'graphic' ? first.graphic.attributes?.placeId : null
  }, { x, y })).toBe(id)
}

async function selectRestaurant(page: Page, shaded: boolean) {
  const dots = await ready(page, shaded)
  const dot = dots.find(d => d.visible && (!shaded || d.inside))!
  await expectTopMarker(page, dot)
  const bounds = await page.getByTestId('map').boundingBox()
  await page.mouse.click(bounds!.x + dot.x, bounds!.y + dot.y)
  const symbol = async () => (await restaurants(page)).find(d => d.id === dot.id)?.symbol
  await expect.poll(async () => {
    const current = await symbol()
    return Boolean(current && current !== dot.symbol)
  }).toBe(true)
  return symbol
}

test('AC-2: the bottom-left legend names the shading', async ({ page }) => {
  await page.goto('/?test')
  await shown(page)
  const legend = page.getByTestId('map').getByTestId('walk-legend')
  await expect(legend).toHaveAttribute('slot', 'bottom-left')
  await expect(legend).toHaveText('5-minute walk')
})

test('AC-4: clicking a restaurant in the walk area selects it', async ({ page }) => {
  await page.goto('/?test')
  await shown(page)
  await selectRestaurant(page, true)
})

test('AC-5: restaurant symbols stay unchanged above the shading', async ({ page }) => {
  await hold(page)
  const before = await ready(page, false)
  await release(page)
  const after = await ready(page, true)
  const symbols = (dots: typeof before) => Object.fromEntries(dots.map(d => [d.id, d.symbol]))
  expect(symbols(after)).toEqual(symbols(before))
  expect(after.some(d => d.inside === false)).toBe(true)

  const { x, y, id } = after.find(d => d.inside && d.visible)!
  await expectTopMarker(page, { x, y, id })
})

test('AC-8: the sample contains some restaurants and excludes others', async ({ page }) => {
  await page.goto('/?test')
  await shown(page)
  const dots = await ready(page, true)
  expect(dots.map(d => d.inside)).toEqual(expect.arrayContaining([true, false]))
})

test('AC-9: test mode draws the sample without contacting the service', async ({ page }) => {
  const requests: string[] = []
  await page.route(/NAServer|solveServiceArea|retrieveTravelModes|ServiceAreaServer/i, route => {
    requests.push(route.request().url())
    return route.abort()
  })
  await page.goto('/?test')
  await shown(page)
  await ready(page, true)
  expect(requests).toEqual([])
})

test('AC-12: selection made while loading survives the area arriving', async ({ page }) => {
  await hold(page)
  const symbol = await selectRestaurant(page, false)
  const selected = await symbol()
  await expect(page.getByTestId('walk-legend')).toBeHidden()
  await expect(page.getByTestId('walk-notice')).toBeHidden()
  await release(page)
  await ready(page, true)
  await expect.poll(symbol).toBe(selected)
})
