import { describe, expect, it } from 'vitest'
import { formatPrice, formatRating, TEST_PLACES, toPlace, toPlaceDetails } from './data'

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
  it('formats the address and keeps hours, rating, price and website', () => {
    expect(
      toPlaceDetails({
        address: { streetAddress: '1 Main St', locality: 'Portland', region: 'ME', postcode: '04101' },
        hours: { openingText: 'Mon-Fri 8:00-17:00' },
        rating: { user: 4.2, price: 2 },
        contactInfo: { website: 'https://example.com' },
      }),
    ).toEqual({
      address: '1 Main St, Portland, ME 04101',
      hours: 'Mon-Fri 8:00-17:00',
      rating: 4.2,
      price: 2,
      website: 'https://example.com',
    })
  })

  it('leaves out what the service returns as null or empty', () => {
    expect(
      toPlaceDetails({
        address: { streetAddress: '1 Main St', locality: null, region: '', postcode: null },
        hours: null,
        rating: { user: null, price: null },
        contactInfo: {},
      }),
    ).toEqual({ address: '1 Main St' })
    expect(toPlaceDetails({})).toEqual({})
  })
})

describe('formatting', () => {
  it('shows a rating out of 5', () => {
    expect(formatRating(4.25)).toBe('4.3 out of 5')
  })

  it('shows price as 1 to 4 dollar signs', () => {
    expect(formatPrice(1)).toBe('$')
    expect(formatPrice(3)).toBe('$$$')
    expect(formatPrice(7)).toBe('$$$$')
  })
})

describe('test places', () => {
  it('are fictional, named "Test …", with unique ids', () => {
    expect(TEST_PLACES.length).toBeGreaterThanOrEqual(8)
    for (const place of TEST_PLACES) expect(place.name).toMatch(/^Test /)
    expect(new Set(TEST_PLACES.map((place) => place.id)).size).toBe(TEST_PLACES.length)
  })
})
