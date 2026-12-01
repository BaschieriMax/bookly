import { demo, expect, test } from './fixtures'

/** The landing page for businesses (DEC-049). CI builds it with the demo business as example. */

test('the landing page presents Turnora and leads to a demo request', async ({ page }) => {
  await page.goto('/')

  // Title written by the server (search engines, shared links) and kept by the app.
  await expect(page).toHaveTitle(
    'Turnora · Prenotazioni online per barbieri, parrucchieri ed estetiste',
  )
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'I clienti prenotano da soli. Tu guardi il calendario.',
    }),
  ).toBeVisible()

  await page.getByRole('main').getByRole('link', { name: 'Richiedi una demo' }).click()
  await expect(page).toHaveURL(/#demo$/)
  await expect(page.getByRole('heading', { level: 2, name: 'Richiedi una demo' })).toBeInViewport()
  await expect(page.getByRole('link', { name: /baschieri\.massimo007@gmail\.com/ })).toBeVisible()
})

test('the example business opens from the landing page', async ({ page }) => {
  await page.goto('/')

  const example = page.getByRole('link', { name: /Apri la pagina di esempio/ })
  await expect(example).toHaveAttribute('href', `/b/${demo.slug}`)
  await expect(example).toHaveAttribute('target', '_blank')
})

test('customers find their appointments from the landing page', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('link', { name: 'I tuoi appuntamenti' }).click()
  // Not signed in: the login page, then back to the appointments.
  await expect(page).toHaveURL(/\/login\?redirect=/)
})
