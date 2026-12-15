import Point from '@arcgis/core/geometry/Point.js'
import { expect, it } from 'vitest'
import { OFFICE, TEST_PLACES } from './data'
import { testWalkArea, walkAreaMode } from './walk-area'

it('holds the area only when explicitly requested', () => {
  expect(walkAreaMode('?test&walkArea=hold')).toBe('hold')
  expect(walkAreaMode('?test')).toBe('sample')
  expect(walkAreaMode('?test&walkArea=unknown')).toBe('sample')
})

it('includes the office and the five nearest fictional places in the sample', async () => {
  const sample = await testWalkArea('sample').area()
  const inside = ({ lon, lat }: typeof OFFICE | typeof TEST_PLACES[number]) =>
    sample.contains(new Point({ longitude: lon, latitude: lat }))
  expect(inside(OFFICE)).toBe(true)
  expect(TEST_PLACES.filter(inside).map(place => place.id)).toEqual(['test-a', 'test-b', 'test-c', 'test-d', 'test-e'])
})
