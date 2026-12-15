import esriConfig from '@arcgis/core/config.js'
import identityManager from '@arcgis/core/identity/IdentityManager.js'
import OAuthInfo from '@arcgis/core/identity/OAuthInfo.js'
import Portal from '@arcgis/core/portal/Portal.js'

export interface User {
  readonly fullName: string
  readonly username: string
  readonly privileges: readonly string[]
}

/** The privilege the Places service needs. */
export const PLACES_PRIVILEGE = 'premium:user:places'
export const WALK_AREA_PRIVILEGE = 'premium:user:networkanalysis:servicearea'

export function canUsePlaces(user: User): boolean {
  return user.privileges.includes(PLACES_PRIVILEGE)
}

export type AuthState =
  | { readonly kind: 'test' }
  | { readonly kind: 'not-configured' }
  | { readonly kind: 'signed-out'; readonly error?: string }
  | { readonly kind: 'signed-in'; readonly user: User }

const DEFAULT_PORTAL_URL = 'https://www.arcgis.com'

/** Test mode skips sign-in: `VITE_TEST_MODE=1` at build time, or `?test` in the page URL. */
export function isTestMode(testModeEnv: string | undefined, search: string): boolean {
  return testModeEnv === '1' || new URLSearchParams(search).has('test')
}

export function portalUrl(configured: string | undefined): string {
  return (configured?.trim() || DEFAULT_PORTAL_URL).replace(/\/+$/, '')
}

let oauthInfo: OAuthInfo | undefined

function sharingUrl(info: OAuthInfo): string {
  return `${info.portalUrl}/sharing`
}

/** Registers the OAuth app and finds out whether the user is already signed in. */
export async function startAuth(): Promise<AuthState> {
  if (isTestMode(import.meta.env.VITE_TEST_MODE, window.location.search)) {
    if (new URLSearchParams(window.location.search).get('signedOut') === '1') return { kind: 'signed-out' }
    return { kind: 'test' }
  }

  const appId = import.meta.env.VITE_ARCGIS_CLIENT_ID?.trim()
  if (!appId) return { kind: 'not-configured' }

  esriConfig.portalUrl = portalUrl(import.meta.env.VITE_ARCGIS_PORTAL_URL)
  oauthInfo = new OAuthInfo({ appId, portalUrl: esriConfig.portalUrl, popup: false })
  identityManager.registerOAuthInfos([oauthInfo])

  try {
    await identityManager.checkSignInStatus(sharingUrl(oauthInfo))
  } catch {
    return { kind: 'signed-out' }
  }
  try {
    const portal = new Portal({ url: esriConfig.portalUrl, authMode: 'immediate' })
    await portal.load()
    return {
      kind: 'signed-in',
      user: {
        fullName: portal.user?.fullName ?? '',
        username: portal.user?.username ?? '',
        privileges: portal.user?.privileges ?? [],
      },
    }
  } catch {
    // Signed in, but the account can't be read: sign out rather than half sign in.
    identityManager.destroyCredentials()
    return { kind: 'signed-out', error: "Couldn't load your ArcGIS account. Sign in again." }
  }
}

/** The signed-in user's OAuth token, read fresh for each request. */
export function accessToken(): string {
  return (oauthInfo && identityManager.findCredential(sharingUrl(oauthInfo))?.token) ?? ''
}

/**
 * Sends the user to the portal's sign-in page; they come back to the app's root page signed in.
 * The SDK redirects back to the current URL, so start from the root to match the registered redirect URL.
 */
export async function signIn(): Promise<void> {
  if (!oauthInfo) return
  window.history.replaceState(null, '', '/')
  await identityManager.getCredential(sharingUrl(oauthInfo))
}

export function signOut(): void {
  identityManager.destroyCredentials()
  window.location.reload()
}
