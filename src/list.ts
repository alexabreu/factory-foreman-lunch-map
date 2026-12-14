import '@esri/calcite-components/components/calcite-list'
import '@esri/calcite-components/components/calcite-list-item'
import type { Place } from './data'

export function renderList(list: HTMLCalciteListElement, places: readonly Place[]): void {
  list.replaceChildren(
    ...places.map((place) => {
      const item = document.createElement('calcite-list-item')
      item.label = place.name
      item.description = place.category
      item.value = place.id
      item.dataset.testid = 'place-item'
      return item
    }),
  )
}

export function onListSelect(list: HTMLCalciteListElement, onSelect: (id: string) => void): void {
  list.addEventListener('calciteListChange', () => {
    const [item] = list.selectedItems
    if (item) onSelect(String(item.value))
  })
}

/** Marks one place as selected in the list, or none when id is undefined. */
export function selectInList(list: HTMLCalciteListElement, id: string | undefined): void {
  for (const item of list.querySelectorAll('calcite-list-item')) {
    item.selected = item.value === id
    if (item.selected) item.scrollIntoView({ block: 'nearest' })
  }
}
