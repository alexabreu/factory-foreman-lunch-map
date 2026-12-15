import '@arcgis/map-components/components/arcgis-map'
import Graphic from '@arcgis/core/Graphic.js'
import EsriMap from '@arcgis/core/Map.js'
import Point from '@arcgis/core/geometry/Point.js'
import type Polygon from '@arcgis/core/geometry/Polygon.js'
import SpatialReference from '@arcgis/core/geometry/SpatialReference.js'
import TileInfo from '@arcgis/core/layers/support/TileInfo.js'
import GraphicsLayer from '@arcgis/core/layers/GraphicsLayer.js'
import SimpleFillSymbol from '@arcgis/core/symbols/SimpleFillSymbol.js'
import SimpleMarkerSymbol from '@arcgis/core/symbols/SimpleMarkerSymbol.js'
import MapViewConstraints from '@arcgis/core/views/2d/MapViewConstraints.js'
import ColorBackground from '@arcgis/core/webmap/background/ColorBackground.js'
import { OFFICE, type Place } from './data'

export interface MapOptions {
  /** A basemap style id, or undefined for a plain background that needs no network. */
  readonly basemap: string | undefined
  readonly animate: boolean
  readonly onSelect: (id: string) => void
}

export interface MapController {
  showWalkArea(polygon: Polygon): void
  showPlaces(places: readonly Place[]): Promise<void>
  select(id: string): Promise<void>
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

export async function setUpMap(element: HTMLArcgisMapElement, { basemap, animate, onSelect }: MapOptions): Promise<MapController> {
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
  const map = element.map
  if (!map) throw new Error('ArcGIS finished loading without a map.')

  element.graphics.add(new Graphic({ geometry: point(OFFICE.lon, OFFICE.lat), symbol: OFFICE_SYMBOL, attributes: { office: true } }))

  element.addEventListener('arcgisViewClick', async (event) => {
    const { results } = await element.hitTest(event.detail)
    for (const result of results) {
      if (result.type === 'graphic' && typeof result.graphic.attributes?.placeId === 'string') {
        onSelect(result.graphic.attributes.placeId)
        return
      }
    }
  })

  const markers = new Map<string, Graphic>()
  let selected: Graphic | undefined
  return {
    showWalkArea(polygon) {
      // Map layers draw beneath the office and place markers in view.graphics.
      const symbol = new SimpleFillSymbol({
        color: [13, 148, 136, 0.18],
        outline: { color: '#0f766e', width: '2px' },
      })
      map.add(new GraphicsLayer({
        id: 'walk-area',
        graphics: [new Graphic({ geometry: polygon, symbol })],
      }))
    },
    async showPlaces(places) {
      element.graphics.removeMany([...markers.values()])
      markers.clear()
      selected = undefined
      for (const place of places) {
        markers.set(place.id, new Graphic({ geometry: point(place.lon, place.lat), symbol: PLACE, attributes: { placeId: place.id } }))
      }
      element.graphics.addMany([...markers.values()])
      await element.goTo([...element.graphics], { animate: false })
    },
    async select(id) {
      const marker = markers.get(id)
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
