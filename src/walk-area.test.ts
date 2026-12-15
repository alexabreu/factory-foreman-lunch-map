import Point from '@arcgis/core/geometry/Point.js'
import { afterEach, expect, it, vi } from 'vitest'
import { OFFICE, TEST_PLACES } from './data'
import { liveWalkArea, testWalkArea, walkAreaMode } from './walk-area'

const { lookup, solve } = vi.hoisted(() => ({ lookup: vi.fn(), solve: vi.fn() }))
vi.mock('@arcgis/core/rest/networkService.js', () => ({ fetchServiceDescription: lookup }))
vi.mock('@arcgis/core/rest/serviceArea.js', () => ({ solve }))

const service = liveWalkArea(() => 'test', '/test/NAServer/ServiceArea_World')
const walking = { supportedTravelModes: [{ name: 'Walking Time' }] }

afterEach(() => {
  vi.useRealTimers()
  vi.resetAllMocks()
})

it('stops before solving when Walking Time is missing', async () => {
  lookup.mockResolvedValue({ supportedTravelModes: [{ name: 'Driving Time' }] })
  await expect(service.area()).rejects.toThrow('Walking Time')
  expect(solve).not.toHaveBeenCalled()
})

it('requests travel from the office and rejects a polygon with no rings', async () => {
  lookup.mockResolvedValue(walking)
  solve.mockResolvedValue({ serviceAreaPolygons: { features: [{ geometry: { type: 'polygon', rings: [] } }] } })
  await expect(service.area()).rejects.toThrow('Missing walk area')
  expect(solve.mock.calls[0]?.[1].toJSON()).toMatchObject({
    travelDirection: 'esriNATravelDirectionFromFacility',
  })
})

it('aborts after 20 seconds including lookup and ignores a late polygon', async () => {
  vi.useFakeTimers()
  const geometry = await testWalkArea('sample').area()
  lookup.mockImplementation(() => new Promise(resolve => setTimeout(() => resolve(walking), 5000)))
  solve.mockImplementation(() => new Promise(resolve => setTimeout(() =>
    resolve({ serviceAreaPolygons: { features: [{ geometry }] } }), 16_000)))
  const draw = vi.fn()
  const failure = vi.fn()
  const result = service.area().then(draw, failure)
  await vi.advanceTimersByTimeAsync(19_999)
  expect(failure).not.toHaveBeenCalled()
  expect(solve).toHaveBeenCalledOnce()
  const signal: unknown = solve.mock.calls[0]?.[2]?.signal
  if (!(signal instanceof AbortSignal)) throw new Error('Expected an abort signal for the solve')
  expect(signal.aborted).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  expect(signal.aborted).toBe(true)
  expect(failure).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(1000)
  await result
  expect(draw).not.toHaveBeenCalled()
})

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
