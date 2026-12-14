import { fetchPlace, queryPlacesNearPoint } from '@arcgis/core/rest/places.js'
import FetchPlaceParameters from '@arcgis/core/rest/support/FetchPlaceParameters.js'
import PlacesQueryParameters from '@arcgis/core/rest/support/PlacesQueryParameters.js'
import {
  OFFICE,
  TEST_PLACES,
  toPlace,
  toPlaceDetails,
  type Place,
  type PlaceDetails,
  type RawPlaceDetails,
  type RawPlaceResult,
} from './data'

/** Where the app's places come from: the live Places service, or the test fixture. */
export interface PlaceSource {
  nearby(): Promise<readonly Place[]>
  details(id: string): Promise<PlaceDetails>
}

/** Places' "Dining and Drinking" category: restaurants, cafes, bars, bakeries and the like. */
export const DINING_AND_DRINKING = '63be6904847c3692a84b9bb5'
export const RADIUS_METERS = 1600
/** The service sends at most 20 places a request, and each request is billed: stop after this many. */
export const MAX_PLACES = 40
const PAGE_SIZE = 20
// Hours and ratings aren't requested: the service returns them as null for now.
const DETAIL_FIELDS = ['address', 'contactInfo:website']

export class MissingPlacesPrivilegeError extends Error {
  constructor() {
    super(
      'Your ArcGIS account can’t use the Places service: it needs the premium:user:places privilege. ' +
        'Sign in with an ArcGIS Location Platform account that has it.',
    )
    this.name = 'MissingPlacesPrivilegeError'
  }
}

function httpStatus(error: unknown): number | undefined {
  const details = (error as { details?: { httpStatus?: number } } | null)?.details
  return details?.httpStatus
}

/** SDK request errors aren't native Errors; turn them into one with the service's message. */
function explain(error: unknown): Error {
  const status = httpStatus(error)
  if (status === 403) return new MissingPlacesPrivilegeError()
  if (status === 401 || status === 498 || status === 499) {
    return new Error('Your ArcGIS sign-in has expired or isn’t valid. Sign out and sign in again.')
  }
  if (error instanceof Error) return error
  const message = (error as { message?: unknown } | null)?.message
  return new Error(typeof message === 'string' ? message : String(error))
}

/**
 * The live Places service, called with the signed-in user's OAuth token. Results stay in memory only:
 * the Places terms don't allow storing them.
 */
export function livePlaces(token: () => string): PlaceSource {
  // Each details request is billed, so a place's details are fetched once per page session, in memory only.
  const detailsCache = new Map<string, Promise<PlaceDetails>>()
  async function fetchDetails(id: string): Promise<PlaceDetails> {
    try {
      const response = (await fetchPlace(
        new FetchPlaceParameters({ apiKey: token(), placeId: id, requestedFields: DETAIL_FIELDS }),
      )) as { placeDetails?: RawPlaceDetails }
      return toPlaceDetails(response.placeDetails ?? {})
    } catch (error) {
      detailsCache.delete(id)
      throw explain(error)
    }
  }
  return {
    async nearby() {
      const places: Place[] = []
      let params: PlacesQueryParameters | null | undefined = new PlacesQueryParameters({
        // The SDK sends `apiKey` as the request's token; here it's the user's OAuth token.
        apiKey: token(),
        point: { longitude: OFFICE.lon, latitude: OFFICE.lat },
        radius: RADIUS_METERS,
        categoryIds: [DINING_AND_DRINKING],
        pageSize: PAGE_SIZE,
      })
      try {
        while (params && places.length < MAX_PLACES) {
          const result = await queryPlacesNearPoint(params)
          places.push(...result.results.map((item) => toPlace(item as unknown as RawPlaceResult)))
          params = result.nextQueryParams
        }
      } catch (error) {
        throw explain(error)
      }
      return places.slice(0, MAX_PLACES)
    },
    details(id) {
      let details = detailsCache.get(id)
      if (!details) {
        details = fetchDetails(id)
        detailsCache.set(id, details)
      }
      return details
    },
  }
}

/** Fictional places from the committed fixture, for test mode. */
export function testPlaces(): PlaceSource {
  return {
    nearby: async () => TEST_PLACES.map(({ id, name, category, lat, lon }) => ({ id, name, category, lat, lon })),
    details: async (id) => TEST_PLACES.find((place) => place.id === id)?.details ?? {},
  }
}
