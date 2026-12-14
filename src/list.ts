import '@esri/calcite-components/components/calcite-list'
import '@esri/calcite-components/components/calcite-list-item'
import { describe, type Restaurant } from './data'

export function renderList(
  list: HTMLCalciteListElement,
  places: readonly Restaurant[],
  onSelect: (osmId: string) => void,
): void {
  list.replaceChildren(
    ...places.map((place) => {
      const item = document.createElement('calcite-list-item')
      item.label = place.name
      item.description = describe(place)
      item.value = place.osmId
      item.dataset.testid = 'restaurant-item'
      return item
    }),
  )
  list.addEventListener('calciteListChange', () => {
    const [item] = list.selectedItems
    if (item) onSelect(String(item.value))
  })
}

/** Marks one place as selected in the list, or none when osmId is undefined. */
export function selectInList(list: HTMLCalciteListElement, osmId: string | undefined): void {
  for (const item of list.querySelectorAll('calcite-list-item')) {
    item.selected = item.value === osmId
    if (item.selected) item.scrollIntoView({ block: 'nearest' })
  }
}
