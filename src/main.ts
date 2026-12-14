import './style.css'
import '@esri/calcite-components/components/calcite-shell'
import '@esri/calcite-components/components/calcite-shell-panel'
import '@esri/calcite-components/components/calcite-panel'
import '@esri/calcite-components/components/calcite-navigation'
import '@esri/calcite-components/components/calcite-navigation-logo'
import '@esri/calcite-components/components/calcite-navigation-user'
import '@esri/calcite-components/components/calcite-button'
import '@esri/calcite-components/components/calcite-chip'
import { signIn, signOut, startAuth, type AuthState } from './auth'
import { describe, findRestaurant, restaurants } from './data'
import { renderList, selectInList } from './list'
import { setUpMap } from './map'

const BASEMAP = 'arcgis/navigation'

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id)
  if (!element) throw new Error(`#${id} is missing from index.html`)
  return element as T
}

function renderAuth(container: HTMLElement, state: AuthState): void {
  switch (state.kind) {
    case 'test': {
      const chip = document.createElement('calcite-chip')
      chip.label = 'Test mode'
      chip.textContent = 'Test mode'
      chip.dataset.testid = 'test-mode'
      container.replaceChildren(chip)
      return
    }
    case 'not-configured': {
      const chip = document.createElement('calcite-chip')
      chip.kind = 'inverse'
      chip.label = 'Sign-in not set up'
      chip.textContent = 'Add VITE_ARCGIS_CLIENT_ID to .env.local'
      container.replaceChildren(chip)
      return
    }
    case 'signed-out': {
      const button = document.createElement('calcite-button')
      button.textContent = 'Sign in'
      button.dataset.testid = 'sign-in'
      const error = document.createElement('span')
      error.className = 'auth-error'
      error.dataset.testid = 'auth-error'
      error.setAttribute('role', 'status')
      error.textContent = state.error ?? ''
      button.addEventListener('click', () => {
        error.textContent = ''
        signIn().catch((reason: unknown) => {
          error.textContent = `Sign-in failed: ${reason instanceof Error ? reason.message : String(reason)}`
        })
      })
      container.replaceChildren(error, button)
      return
    }
    case 'signed-in': {
      const user = document.createElement('calcite-navigation-user')
      user.fullName = state.user.fullName
      user.username = state.user.username
      user.dataset.testid = 'user'
      const button = document.createElement('calcite-button')
      button.appearance = 'transparent'
      button.textContent = 'Sign out'
      button.dataset.testid = 'sign-out'
      button.addEventListener('click', signOut)
      container.replaceChildren(user, button)
    }
  }
}

async function start(): Promise<void> {
  const list = byId<HTMLCalciteListElement>('restaurant-list')
  const detailsShell = byId<HTMLCalciteShellPanelElement>('details-shell')
  const details = byId<HTMLCalcitePanelElement>('details')
  const cuisine = byId('details-cuisine')
  const address = byId('details-address')
  const auth = await startAuth()
  const testMode = auth.kind === 'test'
  document.body.classList.toggle('test-mode', testMode)
  renderAuth(byId('auth'), auth)

  function showDetails(osmId: string): void {
    const place = findRestaurant(osmId)
    if (!place) return
    details.heading = place.name
    cuisine.textContent = describe(place)
    address.textContent = place.address ?? 'Not tagged in OpenStreetMap'
    details.closed = false
    detailsShell.hidden = false
  }

  details.addEventListener('calcitePanelClose', () => {
    detailsShell.hidden = true
    selectInList(list, undefined)
    void map.then((controller) => controller.clearSelection())
  })

  const select = (osmId: string): void => {
    selectInList(list, osmId)
    showDetails(osmId)
    void map.then((controller) => controller.select(osmId))
  }

  renderList(list, restaurants, select)
  const map = setUpMap(byId<HTMLArcgisMapElement>('map'), restaurants, {
    basemap: auth.kind === 'signed-in' ? BASEMAP : undefined,
    animate: !testMode,
    onSelect: select,
  })
}

void start()
