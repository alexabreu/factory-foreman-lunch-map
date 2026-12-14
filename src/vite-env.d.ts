/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ARCGIS_CLIENT_ID?: string
  readonly VITE_ARCGIS_PORTAL_URL?: string
  readonly VITE_TEST_MODE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
