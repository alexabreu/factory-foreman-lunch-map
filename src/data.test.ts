import { describe, expect, it } from 'vitest'
import { TEST_PLACES, toPlace, toPlaceDetails, webLink } from './data'

describe('toPlace', () => {
  it('keeps the id, name, first category and location', () => {
    expect(
      toPlace({
        placeId: 'abc',
        name: 'Somewhere',
        categories: [{ label: 'Cafe' }, { label: 'Bakery' }],
        location: { x: -70.25, y: 43.66 },
      }),
    ).toEqual({ id: 'abc', name: 'Somewhere', category: 'Cafe', lat: 43.66, lon: -70.25 })
  })

  it('falls back to "Place" when there is no category', () => {
    expect(toPlace({ placeId: 'abc', name: 'Somewhere', location: { x: 0, y: 0 } }).category).toBe('Place')
  })
})

describe('toPlaceDetails', () => {
  it('formats the address and keeps the website', () => {
    expect(
      toPlaceDetails({
        address: { streetAddress: '1 Main St', locality: 'Portland', region: 'ME', postcode: '04101' },
        contactInfo: { website: 'https://example.com' },
      }),
    ).toEqual({ address: '1 Main St, Portland, ME 04101', website: 'https://example.com' })
  })

  it('leaves out what the service returns as null or empty', () => {
    expect(
      toPlaceDetails({
        address: { streetAddress: '1 Main St', locality: null, region: '', postcode: null },
        contactInfo: { website: null },
      }),
    ).toEqual({ address: '1 Main St' })
    expect(toPlaceDetails({})).toEqual({})
  })
})

describe('webLink', () => {
  it('allows http and https links', () => {
    expect(webLink('https://example.com/a')?.href).toBe('https://example.com/a')
    expect(webLink('http://example.com')?.host).toBe('example.com')
  })

  it('refuses other schemes and text that is not a URL', () => {
    expect(webLink('javascript:alert(1)')).toBeUndefined()
    expect(webLink('data:text/html,hi')).toBeUndefined()
    expect(webLink('example.com')).toBeUndefined()
  })
})

describe('test places', () => {
  it('are fictional, named "Test …", with unique ids', () => {
    expect(TEST_PLACES.length).toBeGreaterThanOrEqual(8)
    for (const place of TEST_PLACES) expect(place.name).toMatch(/^Test /)
    expect(new Set(TEST_PLACES.map((place) => place.id)).size).toBe(TEST_PLACES.length)
  })
})
