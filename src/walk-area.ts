import Polygon from '@arcgis/core/geometry/Polygon.js'
import sample from './data/test-walk-area.json'

export interface WalkAreaSource {
  area(): Promise<Polygon>
}

export function walkAreaMode(search: string): 'sample' | 'hold' {
  return new URLSearchParams(search).get('walkArea') === 'hold' ? 'hold' : 'sample'
}

declare global {
  interface Window {
    releaseWalkArea?: () => void
  }
}

export function testWalkArea(mode = walkAreaMode(window.location.search)): WalkAreaSource {
  return {
    async area() {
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
