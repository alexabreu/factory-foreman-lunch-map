import '@arcgis/map-components/components/arcgis-map'
import Graphic from '@arcgis/core/Graphic.js'
import EsriMap from '@arcgis/core/Map.js'
import Point from '@arcgis/core/geometry/Point.js'
import SpatialReference from '@arcgis/core/geometry/SpatialReference.js'
import TileInfo from '@arcgis/core/layers/support/TileInfo.js'
import MapViewConstraints from '@arcgis/core/views/2d/MapViewConstraints.js'
import SimpleMarkerSymbol from '@arcgis/core/symbols/SimpleMarkerSymbol.js'
import ColorBackground from '@arcgis/core/webmap/background/ColorBackground.js'
import { OFFICE, type Restaurant } from './data'

export interface MapOptions {
  /** A basemap style id, or undefined for a plain background that needs no network. */
  readonly basemap: string | undefined
  readonly animate: boolean
  readonly onSelect: (osmId: string) => void
}

export interface MapController {
  select(osmId: string): Promise<void>
  clearSelection(): void
}

const PLACE = new SimpleMarkerSymbol({ style: 'circle', size: 12, color: '#c4410c', outline: { color: 'white', width: 1.5 } })
const SELECTED = new SimpleMarkerSymbol({ style: 'circle', size: 18, color: '#2563eb', outline: { color: 'white', width: 2 } })
const OFFICE_SYMBOL = new SimpleMarkerSymbol({ style: 'diamond', size: 20, color: '#1f2937', outline: { color: 'white', width: 2 } })
const PLAIN_BACKGROUND = [241, 238, 232]
const SELECTED_ZOOM = 17

function point(lon: number, lat: number): Point {
  return new Point({ longitude: lon, latitude: lat })
}

export async function setUpMap(
  element: HTMLArcgisMapElement,
  places: readonly Restaurant[],
  { basemap, animate, onSelect }: MapOptions,
): Promise<MapController> {
  element.animationsDisabled = !animate
  element.popupDisabled = true
  if (basemap) {
    element.basemap = basemap
  } else {
    element.map = new EsriMap()
    element.spatialReference = SpatialReference.WebMercator
    // Without a basemap there are no zoom levels; borrow the standard web map ones.
    element.constraints = new MapViewConstraints({ lods: TileInfo.create({ spatialReference: SpatialReference.WebMercator }).lods })
    element.background = new ColorBackground({ color: PLAIN_BACKGROUND })
  }
  element.center = point(OFFICE.lon, OFFICE.lat)
  element.zoom = 15
  await element.viewOnReady()

  const office = new Graphic({ geometry: point(OFFICE.lon, OFFICE.lat), symbol: OFFICE_SYMBOL, attributes: { office: true } })
  const markers = new Map(
    places.map((place) => [
      place.osmId,
      new Graphic({ geometry: point(place.lon, place.lat), symbol: PLACE, attributes: { osmId: place.osmId } }),
    ]),
  )
  element.graphics.addMany([...markers.values(), office])
  await element.goTo([...element.graphics], { animate: false })

  element.addEventListener('arcgisViewClick', async (event) => {
    const { results } = await element.hitTest(event.detail)
    for (const result of results) {
      if (result.type === 'graphic' && typeof result.graphic.attributes?.osmId === 'string') {
        onSelect(result.graphic.attributes.osmId)
        return
      }
    }
  })

  let selected: Graphic | undefined
  return {
    async select(osmId) {
      const marker = markers.get(osmId)
      if (!marker || marker === selected) return
      if (selected) selected.symbol = PLACE
      marker.symbol = SELECTED
      selected = marker
      await element.goTo({ target: marker, zoom: SELECTED_ZOOM }, { animate })
    },
    clearSelection() {
      if (selected) selected.symbol = PLACE
      selected = undefined
    },
  }
}
