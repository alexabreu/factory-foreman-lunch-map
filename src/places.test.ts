import { describe, expect, it, vi } from 'vitest'

const { queryPlacesNearPoint, fetchPlace } = vi.hoisted(() => ({ queryPlacesNearPoint: vi.fn(), fetchPlace: vi.fn() }))
vi.mock('@arcgis/core/rest/places.js', () => ({ queryPlacesNearPoint, fetchPlace }))
vi.mock('@arcgis/core/rest/support/PlacesQueryParameters.js', () => ({
  default: class {
    constructor(readonly props: Record<string, unknown>) {}
  },
}))
vi.mock('@arcgis/core/rest/support/FetchPlaceParameters.js', () => ({
  default: class {
    constructor(readonly props: Record<string, unknown>) {}
  },
}))

const { livePlaces, MAX_PLACES, MissingPlacesPrivilegeError, testPlaces } = await import('./places')

function page(count: number, next: boolean) {
  return {
    results: Array.from({ length: count }, (_, i) => ({ placeId: `p${i}`, name: `P${i}`, location: { x: 0, y: 0 } })),
    nextQueryParams: next ? { page: 'next' } : null,
  }
}

describe('livePlaces', () => {
  it('pages through results and stops at MAX_PLACES', async () => {
    queryPlacesNearPoint.mockReset().mockResolvedValue(page(20, true))
    const places = await livePlaces(() => 'token').nearby()
    expect(places).toHaveLength(MAX_PLACES)
    expect(queryPlacesNearPoint).toHaveBeenCalledTimes(MAX_PLACES / 20)
  })

  it('stops when there is no next page', async () => {
    queryPlacesNearPoint.mockReset().mockResolvedValue(page(7, false))
    expect(await livePlaces(() => 'token').nearby()).toHaveLength(7)
    expect(queryPlacesNearPoint).toHaveBeenCalledTimes(1)
  })

  it('sends the user token', async () => {
    queryPlacesNearPoint.mockReset().mockResolvedValue(page(1, false))
    await livePlaces(() => 'user-token').nearby()
    expect(queryPlacesNearPoint.mock.calls[0]?.[0].props.apiKey).toBe('user-token')
  })

  it('explains a 403 as the missing Places privilege', async () => {
    queryPlacesNearPoint.mockReset().mockRejectedValue(Object.assign(new Error('Forbidden'), { details: { httpStatus: 403 } }))
    await expect(livePlaces(() => 'token').nearby()).rejects.toBeInstanceOf(MissingPlacesPrivilegeError)
    fetchPlace.mockReset().mockRejectedValue(Object.assign(new Error('Forbidden'), { details: { httpStatus: 403 } }))
    await expect(livePlaces(() => 'token').details('p0')).rejects.toBeInstanceOf(MissingPlacesPrivilegeError)
  })

  it('explains an invalid or expired token', async () => {
    queryPlacesNearPoint.mockReset().mockRejectedValue({ message: 'Token Invalid.', details: { httpStatus: 498 } })
    await expect(livePlaces(() => 'token').nearby()).rejects.toThrow(/expired or isn’t valid/)
  })

  it('turns other SDK errors into Errors with the service message', async () => {
    queryPlacesNearPoint.mockReset().mockRejectedValue({ message: 'Service unavailable', details: { httpStatus: 503 } })
    await expect(livePlaces(() => 'token').nearby()).rejects.toThrow('Service unavailable')
  })

  it('fetches a place’s details once per session, and again after a failure', async () => {
    fetchPlace.mockReset().mockRejectedValueOnce({ message: 'Busy', details: { httpStatus: 503 } })
    fetchPlace.mockResolvedValue({ placeDetails: { address: { streetAddress: '1 Main St' } } })
    const source = livePlaces(() => 'token')
    await expect(source.details('p0')).rejects.toThrow('Busy')
    expect(await source.details('p0')).toEqual({ address: '1 Main St' })
    expect(await source.details('p0')).toEqual({ address: '1 Main St' })
    expect(fetchPlace).toHaveBeenCalledTimes(2)
    expect(fetchPlace.mock.calls[1]?.[0].props.requestedFields).toEqual(['address', 'contactInfo:website'])
  })

  it('reads place details', async () => {
    fetchPlace.mockReset().mockResolvedValue({ placeDetails: { address: { streetAddress: '1 Main St' }, contactInfo: { website: 'https://x.example' } } })
    expect(await livePlaces(() => 'token').details('p0')).toEqual({ address: '1 Main St', website: 'https://x.example' })
  })
})

describe('testPlaces', () => {
  it('lists fixture places without their details, and finds details by id', async () => {
    const source = testPlaces()
    const [first] = await source.nearby()
    expect(first).toBeDefined()
    expect(first).not.toHaveProperty('details')
    expect(await source.details(first?.id ?? '')).toHaveProperty('address')
    expect(await source.details('missing')).toEqual({})
  })
})
