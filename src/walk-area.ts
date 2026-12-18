import Graphic from '@arcgis/core/Graphic.js'
import Point from '@arcgis/core/geometry/Point.js'
import Polygon from '@arcgis/core/geometry/Polygon.js'
import { fetchServiceDescription } from '@arcgis/core/rest/networkService.js'
import { solve } from '@arcgis/core/rest/serviceArea.js'
import FeatureSet from '@arcgis/core/rest/support/FeatureSet.js'
import ServiceAreaParameters from '@arcgis/core/rest/support/ServiceAreaParameters.js'
import { OFFICE } from './data'
import sample from './data/test-walk-area.json'
import { httpStatus, serviceError } from './service-error'

export interface WalkAreaSource {
  area(): Promise<Polygon>
}

export class WalkAccessError extends Error {}

export function walkAreaMode(search: string) {
  const mode = new URLSearchParams(search).get('walkArea')
  switch (mode) {
    case 'hold':
    case 'no-access':
    case 'unavailable':
    case 'service':
    case 'service-fail':
      return mode
    default:
      return 'sample'
  }
}

export function liveWalkArea(token: () => string, endpoint: string): WalkAreaSource {
  async function request(signal: AbortSignal): Promise<Polygon> {
    const options = { signal, authMode: 'no-prompt' as const }
    const info = await fetchServiceDescription(endpoint, token(), options)
    signal.throwIfAborted()
    const travelMode = info.supportedTravelModes?.find(mode => mode.name === 'Walking Time')
    if (!travelMode) throw new Error('Walking Time is unavailable')
    const geometry = new Point({ longitude: OFFICE.lon, latitude: OFFICE.lat })
    const params = new ServiceAreaParameters({
      apiKey: token(),
      facilities: new FeatureSet({ features: [new Graphic({ geometry })] }),
      travelMode,
      defaultBreaks: [5],
      travelDirection: 'from-facility',
      outputPolygons: 'detailed',
      outSpatialReference: { wkid: 4326 },
    })
    const result = await solve(endpoint, params, options)
    const polygon = result.serviceAreaPolygons?.features[0]?.geometry
    if (polygon?.type !== 'polygon' || !polygon.rings.length) throw new Error('Missing walk area')
    return polygon
  }

  return {
    async area() {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 20_000)
      const aborted = new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => reject(controller.signal.reason), { once: true })
      })
      try {
        return await Promise.race([request(controller.signal), aborted])
      } catch (error) {
        if (httpStatus(error) === 403) throw new WalkAccessError()
        throw serviceError(error)
      } finally {
        clearTimeout(timeout)
      }
    },
  }
}

declare global {
  interface Window {
    releaseWalkArea?: () => void
  }
}

export function testWalkArea(mode = walkAreaMode(window.location.search)): WalkAreaSource {
  return {
    async area() {
      if (mode === 'unavailable') throw new Error('Unavailable test area')
      if (mode === 'hold') {
        await new Promise<void>((resolve) => {
          window.releaseWalkArea = () => {
            delete window.releaseWalkArea
            resolve()
          }
        })
      }
      return Polygon.fromJSON(sample)
    },
  }
}
