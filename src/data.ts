import testPlaces from './data/test-places.json'

/** A place to eat or drink near the office, as listed by a nearby search. */
export interface Place {
  readonly id: string
  readonly name: string
  readonly category: string
  readonly lat: number
  readonly lon: number
}

/** What a place's details may hold. Any of it can be missing. */
export interface PlaceDetails {
  readonly address?: string
  readonly website?: string
}

/** 75 Washington Ave, Portland, Maine (East Bayside), geocoded with OpenStreetMap Nominatim. */
export const OFFICE = {
  name: 'The office',
  address: '75 Washington Ave, Portland, ME 04101',
  lat: 43.6655646,
  lon: -70.2515783,
} as const

interface TestPlace extends Place {
  readonly details: PlaceDetails
}

/** Fictional places for test mode, so tests and screenshots never call the Places service. */
export const TEST_PLACES = testPlaces as readonly TestPlace[]

/** The URL if it's an http or https link, so a website can never be a javascript: or data: link. */
export function webLink(url: string): URL | undefined {
  try {
    const link = new URL(url)
    return link.protocol === 'http:' || link.protocol === 'https:' ? link : undefined
  } catch {
    return undefined
  }
}

/** The Places service's result for a nearby search, reduced to what the app shows. */
export interface RawPlaceResult {
  readonly placeId: string
  readonly name: string
  readonly categories?: readonly { readonly label: string }[]
  readonly location: { readonly x: number; readonly y: number }
}

export function toPlace(result: RawPlaceResult): Place {
  return {
    id: result.placeId,
    name: result.name,
    category: result.categories?.[0]?.label ?? 'Place',
    lat: result.location.y,
    lon: result.location.x,
  }
}

/** The Places service's place details response, as far as the app reads it. */
export interface RawPlaceDetails {
  readonly address?: {
    readonly streetAddress?: string | null
    readonly locality?: string | null
    readonly region?: string | null
    readonly postcode?: string | number | null
  } | null
  readonly contactInfo?: { readonly website?: string | null } | null
}

function present<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined && value !== ''
}

export function toPlaceDetails(raw: RawPlaceDetails): PlaceDetails {
  const { address, contactInfo } = raw
  const regionAndPostcode = [address?.region, address?.postcode].filter(present).join(' ')
  const formatted = [address?.streetAddress, address?.locality, regionAndPostcode].filter(present).join(', ')
  return {
    ...(formatted && { address: formatted }),
    ...(present(contactInfo?.website) && { website: contactInfo.website }),
  }
}
