/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Sentry DSN for frontend error tracking; empty = disabled (DEC-031). */
  readonly VITE_SENTRY_DSN?: string
  /** Web3Forms access key of the landing's demo form; empty = email and phone only (DEC-049). */
  readonly VITE_WEB3FORMS_KEY?: string
  /** Business linked as an example from the landing; empty = no example (DEC-049). */
  readonly VITE_EXAMPLE_TENANT_SLUG?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
