/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Browser-only mode: where the local API runs (default http://127.0.0.1:8765). */
  readonly VITE_API_URL?: string
  /** Browser-only mode: bearer token, if the API was started with LEXI_API_TOKEN. */
  readonly VITE_API_TOKEN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
