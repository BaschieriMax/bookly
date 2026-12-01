/**
 * Settings of the landing page (DEC-049), baked into the build like VITE_SENTRY_DSN. Read on
 * each call so tests can change them with vi.stubEnv.
 */

/** Who answers demo requests: shown on the page and in the contact links. */
export const contact = {
  email: 'baschieri.massimo007@gmail.com',
  phone: '333 947 1911',
} as const

/**
 * Web3Forms access key: the form posts to Web3Forms, which forwards the request by email. The
 * key is public by design (it only lets someone send to the inbox it was made for). Without it
 * the demo section shows the email and the phone only.
 */
export const web3formsKey = (): string | null => import.meta.env.VITE_WEB3FORMS_KEY || null

/** Business whose public page the landing links as an example; in development the demo data's. */
export const exampleTenantSlug = (): string | null =>
  import.meta.env.VITE_EXAMPLE_TENANT_SLUG || (import.meta.env.DEV ? 'barberia-demo' : null)
