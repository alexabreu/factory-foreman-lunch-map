import { describe as group, expect, it } from 'vitest'
import { describe, findRestaurant, restaurants } from './data'

group('describe', () => {
  it('shows the tagged cuisine, capitalised', () => {
    expect(describe({ amenity: 'restaurant', cuisine: 'middle eastern' })).toBe('Middle eastern')
  })

  it('falls back to the kind of place when no cuisine is tagged', () => {
    expect(describe({ amenity: 'bar' })).toBe('Bar')
    expect(describe({ amenity: 'cafe' })).toBe('Cafe')
  })
})

group('findRestaurant', () => {
  it('finds a place by its OSM id', () => {
    const first = restaurants[0]
    expect(first && findRestaurant(first.osmId)).toBe(first)
  })

  it('returns undefined for an unknown id', () => {
    expect(findRestaurant('node/0')).toBeUndefined()
  })
})

group('restaurants.json', () => {
  it('holds 12 to 15 places with unique OSM ids', () => {
    expect(restaurants.length).toBeGreaterThanOrEqual(12)
    expect(restaurants.length).toBeLessThanOrEqual(15)
    expect(new Set(restaurants.map((place) => place.osmId)).size).toBe(restaurants.length)
  })

  it('keeps only OSM fields: id, name, kind, cuisine, location and address', () => {
    const allowed = new Set(['osmId', 'name', 'amenity', 'cuisine', 'lat', 'lon', 'address'])
    for (const place of restaurants) {
      expect(Object.keys(place).filter((key) => !allowed.has(key))).toEqual([])
      expect(['restaurant', 'cafe', 'bar']).toContain(place.amenity)
    }
  })
})
