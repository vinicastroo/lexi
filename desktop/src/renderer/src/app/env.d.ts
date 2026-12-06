interface ImportMetaEnv {
  /** Exposes the state gallery (`#/__boards`) outside dev builds. */
  readonly VITE_ENABLE_BOARDS?: string
  /** Browser-only mode: the version shown in the sidebar. */
  readonly VITE_APP_VERSION?: string
}
