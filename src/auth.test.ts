import { describe, expect, it, vi } from 'vitest'

vi.mock('@arcgis/core/config.js', () => ({ default: {} }))
vi.mock('@arcgis/core/identity/IdentityManager.js', () => ({ default: {} }))
vi.mock('@arcgis/core/identity/OAuthInfo.js', () => ({ default: vi.fn() }))
vi.mock('@arcgis/core/portal/Portal.js', () => ({ default: vi.fn() }))

const { canUsePlaces, isTestMode, portalUrl } = await import('./auth')

describe('isTestMode', () => {
  it('is on when VITE_TEST_MODE is 1', () => {
    expect(isTestMode('1', '')).toBe(true)
  })

  it('is on with a ?test parameter', () => {
    expect(isTestMode(undefined, '?test')).toBe(true)
    expect(isTestMode(undefined, '?foo=1&test=1')).toBe(true)
  })

  it('is off otherwise', () => {
    expect(isTestMode(undefined, '')).toBe(false)
    expect(isTestMode('0', '?testing')).toBe(false)
  })
})

describe('portalUrl', () => {
  it('defaults to ArcGIS Online', () => {
    expect(portalUrl(undefined)).toBe('https://www.arcgis.com')
    expect(portalUrl('  ')).toBe('https://www.arcgis.com')
  })

  it('drops a trailing slash', () => {
    expect(portalUrl('https://example.maps.arcgis.com/')).toBe('https://example.maps.arcgis.com')
  })
})

describe('canUsePlaces', () => {
  const user = { fullName: 'A', username: 'a' }

  it('needs the premium:user:places privilege', () => {
    expect(canUsePlaces({ ...user, privileges: ['portal:user:createItem', 'premium:user:places'] })).toBe(true)
    expect(canUsePlaces({ ...user, privileges: ['portal:user:createItem'] })).toBe(false)
  })
})
