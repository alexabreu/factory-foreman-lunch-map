import esriConfig from '@arcgis/core/config.js'
import identityManager from '@arcgis/core/identity/IdentityManager.js'
import OAuthInfo from '@arcgis/core/identity/OAuthInfo.js'
import Portal from '@arcgis/core/portal/Portal.js'

export interface User {
  readonly fullName: string
  readonly username: string
}

export type AuthState =
  | { readonly kind: 'test' }
  | { readonly kind: 'not-configured' }
  | { readonly kind: 'signed-out' }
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
  if (isTestMode(import.meta.env.VITE_TEST_MODE, window.location.search)) return { kind: 'test' }

  const appId = import.meta.env.VITE_ARCGIS_CLIENT_ID?.trim()
  if (!appId) return { kind: 'not-configured' }

  esriConfig.portalUrl = portalUrl(import.meta.env.VITE_ARCGIS_PORTAL_URL)
  oauthInfo = new OAuthInfo({ appId, portalUrl: esriConfig.portalUrl, popup: false })
  identityManager.registerOAuthInfos([oauthInfo])

  try {
    await identityManager.checkSignInStatus(sharingUrl(oauthInfo))
    const portal = new Portal({ url: esriConfig.portalUrl, authMode: 'immediate' })
    await portal.load()
    return {
      kind: 'signed-in',
      user: { fullName: portal.user?.fullName ?? '', username: portal.user?.username ?? '' },
    }
  } catch {
    return { kind: 'signed-out' }
  }
}

/** Sends the user to the portal's sign-in page; they come back to this page signed in. */
export function signIn(): void {
  if (oauthInfo) void identityManager.getCredential(sharingUrl(oauthInfo))
}

export function signOut(): void {
  identityManager.destroyCredentials()
  window.location.reload()
}
