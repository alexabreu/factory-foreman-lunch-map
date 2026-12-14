import places from './data/restaurants.json'

export type Amenity = 'restaurant' | 'cafe' | 'bar'

/** A place to eat, as tagged in OpenStreetMap. */
export interface Restaurant {
  readonly osmId: string
  readonly name: string
  readonly amenity: Amenity
  readonly cuisine?: string
  readonly lat: number
  readonly lon: number
  readonly address?: string
}

/** 75 Washington Ave, Portland, Maine (East Bayside), geocoded with OpenStreetMap Nominatim. */
export const OFFICE = {
  name: 'The office',
  address: '75 Washington Ave, Portland, ME 04101',
  lat: 43.6655646,
  lon: -70.2515783,
} as const

export const restaurants = places as readonly Restaurant[]

const AMENITY_LABELS: Record<Amenity, string> = { restaurant: 'Restaurant', cafe: 'Cafe', bar: 'Bar' }

/** The cuisine when OSM tags one, otherwise the kind of place. */
export function describe(place: Pick<Restaurant, 'amenity' | 'cuisine'>): string {
  if (!place.cuisine) return AMENITY_LABELS[place.amenity]
  return place.cuisine.charAt(0).toUpperCase() + place.cuisine.slice(1)
}

export function findRestaurant(osmId: string, list: readonly Restaurant[] = restaurants): Restaurant | undefined {
  return list.find((place) => place.osmId === osmId)
}
