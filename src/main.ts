import './style.css'
import '@esri/calcite-components/components/calcite-shell'
import '@esri/calcite-components/components/calcite-shell-panel'
import '@esri/calcite-components/components/calcite-panel'
import '@esri/calcite-components/components/calcite-navigation'
import '@esri/calcite-components/components/calcite-navigation-logo'
import '@esri/calcite-components/components/calcite-navigation-user'
import '@esri/calcite-components/components/calcite-notice'
import '@esri/calcite-components/components/calcite-button'
import '@esri/calcite-components/components/calcite-chip'
import { accessToken, canUsePlaces, signIn, signOut, startAuth, WALK_AREA_PRIVILEGE, type AuthState } from './auth'
import { webLink, type Place, type PlaceDetails } from './data'
import { onListSelect, renderList, selectInList } from './list'
import { setUpMap } from './map'
import { livePlaces, MissingPlacesPrivilegeError, testPlaces, type PlaceSource } from './places'
import { liveWalkArea, testWalkArea, walkAreaMode, WalkAccessError, type WalkAreaSource } from './walk-area'

const BASEMAP = 'arcgis/navigation'
const WALK_SERVICE = 'https://route-api.arcgis.com/arcgis/rest/services/World/ServiceAreas/NAServer/ServiceArea_World'
const PLACES_ATTRIBUTION = 'Places: Esri, © Foursquare Labs, Inc.'
const TEST_ATTRIBUTION = 'Test data: fictional places'

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id)
  if (!element) throw new Error(`#${id} is missing from index.html`)
  return element as T
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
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
      container.replaceChildren()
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
          error.textContent = `Sign-in failed: ${errorMessage(reason)}`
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

/** Where places come from in this state, or a message saying why there are none. */
function placeSource(auth: AuthState): PlaceSource | { readonly message: string; readonly kind: 'info' | 'danger' } {
  switch (auth.kind) {
    case 'test':
      return testPlaces()
    case 'not-configured':
      return { kind: 'danger', message: 'Sign-in isn’t set up: add VITE_ARCGIS_CLIENT_ID to .env.local and restart the dev server.' }
    case 'signed-out':
      return { kind: 'info', message: 'Sign in with an ArcGIS Location Platform account to see places near the office.' }
    case 'signed-in':
      if (!canUsePlaces(auth.user)) {
        return { kind: 'danger', message: new MissingPlacesPrivilegeError().message }
      }
      return livePlaces(accessToken)
  }
}

function walkAreaSource(auth: AuthState, mode: ReturnType<typeof walkAreaMode>): WalkAreaSource | undefined {
  if (auth.kind !== 'signed-in' && auth.kind !== 'test') return
  const privileges = auth.kind === 'signed-in' ? auth.user.privileges : mode === 'no-access' ? [] : [WALK_AREA_PRIVILEGE]
  if (!privileges.includes(WALK_AREA_PRIVILEGE)) {
    return { area: async () => { throw new WalkAccessError() } }
  }
  if (auth.kind === 'signed-in') return liveWalkArea(accessToken, WALK_SERVICE)
  if (mode === 'service' || mode === 'service-fail') {
    return liveWalkArea(() => 'test', location.origin + '/test/NAServer/ServiceArea_World')
  }
  return testWalkArea(mode)
}

function showWalkFailure(error: unknown): void {
  const notice = byId<HTMLCalciteNoticeElement>('walk-notice')
  notice.hidden = false
  notice.open = true
  const advice = error instanceof WalkAccessError ? ' Sign in with an ArcGIS account that has service area access.' : ''
  byId('walk-message').textContent = "The 5-minute walk area isn't available right now." + advice
}

function detailRows(place: Place, details: PlaceDetails): [string, string, Node | string][] {
  const rows: [string, string, Node | string][] = [['category', 'Category', place.category]]
  if (details.address) rows.push(['address', 'Address', details.address])
  const website = details.website ? webLink(details.website) : undefined
  if (website) {
    const link = document.createElement('a')
    link.href = website.href
    link.target = '_blank'
    link.rel = 'noopener'
    link.textContent = website.host + (website.pathname === '/' ? '' : website.pathname)
    rows.push(['website', 'Website', link])
  }
  return rows
}

async function start(): Promise<void> {
  const list = byId<HTMLCalciteListElement>('place-list')
  const notice = byId<HTMLCalciteNoticeElement>('list-notice')
  const noticeMessage = byId('list-message')
  const attribution = byId('data-attribution')
  const detailsShell = byId<HTMLCalciteShellPanelElement>('details-shell')
  const details = byId<HTMLCalcitePanelElement>('details')
  const fields = byId('details-fields')
  const auth = await startAuth()
  const testMode = auth.kind === 'test'
  document.body.classList.toggle('test-mode', testMode)
  renderAuth(byId('auth'), auth)

  function showNotice(kind: 'info' | 'danger', message: string): void {
    notice.kind = kind
    notice.icon = true
    notice.open = true
    notice.hidden = false
    noticeMessage.textContent = message
  }

  const map = setUpMap(byId<HTMLArcgisMapElement>('map'), {
    basemap: auth.kind === 'signed-in' ? BASEMAP : undefined,
    animate: !testMode,
    onSelect: (id) => select(id),
  })

  const walk = walkAreaSource(auth, walkAreaMode(location.search))
  if (walk) {
    void Promise.all([map, walk.area()]).then(([controller, polygon]) => {
      controller.showWalkArea(polygon)
      byId('walk-legend').hidden = false
    }).catch(showWalkFailure)
  }

  const sourceOrReason = placeSource(auth)
  if (!('nearby' in sourceOrReason)) {
    showNotice(sourceOrReason.kind, sourceOrReason.message)
    return
  }
  const source: PlaceSource = sourceOrReason

  let places: readonly Place[] = []
  let current: string | undefined

  function showDetails(place: Place, placeDetails: PlaceDetails): void {
    fields.replaceChildren(
      ...detailRows(place, placeDetails).flatMap(([key, label, value]) => {
        const term = document.createElement('dt')
        term.textContent = label
        const description = document.createElement('dd')
        description.dataset.testid = `details-${key}`
        description.append(value)
        return [term, description]
      }),
    )
  }

  async function select(id: string): Promise<void> {
    const place = places.find((candidate) => candidate.id === id)
    if (!place) return
    current = id
    selectInList(list, id)
    void map.then((controller) => controller.select(id))
    details.heading = place.name
    details.closed = false
    detailsShell.hidden = false
    showDetails(place, {})
    details.loading = true
    try {
      const placeDetails = await source.details(id)
      if (current === id) showDetails(place, placeDetails)
    } catch (error) {
      if (current !== id) return
      const message = document.createElement('p')
      message.className = 'details-error'
      message.dataset.testid = 'details-error'
      message.textContent = `Couldn’t load the details: ${errorMessage(error)}`
      fields.append(message)
    } finally {
      if (current === id) details.loading = false
    }
  }

  details.addEventListener('calcitePanelClose', () => {
    current = undefined
    detailsShell.hidden = true
    selectInList(list, undefined)
    void map.then((controller) => controller.clearSelection())
  })
  onListSelect(list, (id) => void select(id))

  if (testMode) showNotice('info', 'Test data: these places are fictional.')
  attribution.textContent = testMode ? TEST_ATTRIBUTION : PLACES_ATTRIBUTION
  attribution.hidden = false

  list.loading = true
  try {
    places = await source.nearby()
    if (places.length === 0) showNotice('info', 'No places found within about a mile of the office.')
    renderList(list, places)
    await (await map).showPlaces(places)
  } catch (error) {
    showNotice(
      'danger',
      error instanceof MissingPlacesPrivilegeError ? error.message : `Couldn’t load places: ${errorMessage(error)}`,
    )
  } finally {
    list.loading = false
  }
}

void start()
