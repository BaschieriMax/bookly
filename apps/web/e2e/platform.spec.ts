import { demo, expect, expectAccessible, login, test } from './fixtures'

// DEC-039: the suspension dialog shows only how many future appointments there are and, when
// there are some, makes the super-admin choose. The test never confirms: the demo tenant must
// stay active for the other specs.
test('the suspension dialog asks what to do with the future appointments', async ({
  page,
  browserName,
}) => {
  await login(page, demo.superAdmin)
  await page.goto('/platform/tenant')
  const card = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name: 'Barberia Demo', exact: true }) })
  await card.getByRole('button', { name: 'Sospendi', exact: true }).click()

  const dialog = page.getByRole('dialog', { name: 'Sospendere «Barberia Demo»?' })
  await expect(dialog.getByText(/appuntament[oi] futur[oi]/).first()).toBeVisible()

  if ((await dialog.getByRole('radio').count()) > 0) {
    await expect(dialog.getByRole('radio', { name: 'Sospendi soltanto' })).not.toBeChecked()
    await dialog.getByRole('button', { name: 'Sospendi', exact: true }).click()
    await expect(dialog.getByRole('alert')).toHaveText('Scegli cosa fare con gli appuntamenti.')
  }

  // Same precaution as the "Nuovo appuntamento" dialog: Firefox under Playwright can crash when
  // axe reads the DOM with a dialog open.
  if (browserName !== 'firefox') await expectAccessible(page)

  await dialog.getByRole('button', { name: 'Annulla' }).click()
  await expect(dialog).toBeHidden()
  await expect(card.getByText('Attiva', { exact: true })).toBeVisible()
})

// Miglioramento 35: the super-admin sets the opening hours while creating the business, and
// customers see them on its public page right away.
test('a new business starts with the opening hours set on the platform', async ({
  page,
  browserName,
}) => {
  const slug = `orari-${browserName}-${Date.now() % 1_000_000}`
  await login(page, demo.superAdmin)
  await page.goto('/platform/tenant')

  await page.getByRole('button', { name: 'Nuova attività' }).click()
  const dialog = page.getByRole('dialog', { name: 'Nuova attività' })
  await dialog.getByLabel("Nome dell'attività").fill('Prova orari')
  await dialog.getByLabel('Indirizzo della pagina').fill(slug)
  await dialog.getByLabel('Email del titolare').fill(`${slug}@example.test`)
  await dialog.getByLabel('Nome', { exact: true }).fill('Gianni')
  await dialog.getByLabel('Cognome').fill('Prova')

  // Monday 09:00–13:00, copied onto every other day except Sunday.
  await dialog.getByRole('button', { name: 'Aggiungi fascia Lunedì' }).click()
  await dialog.getByRole('button', { name: 'Copia gli orari di lunedì' }).click()
  const popover = page.getByRole('dialog', { name: 'Copia gli orari di lunedì' })
  await popover.getByRole('button', { name: 'Copia su 5 giorni' }).click()
  await expect(dialog.getByLabel('Sabato Dalle')).toHaveValue('09:00')
  if (browserName !== 'firefox') await expectAccessible(page)

  await dialog.getByRole('button', { name: 'Nuova attività' }).click()
  await expect(dialog).toBeHidden()

  await page.goto(`/b/${slug}`)
  await page.getByRole('button', { name: /^(Aperto|Chiuso) oggi · / }).click()
  const week = page.getByLabel('Orario di apertura')
  await expect(week).toContainText('Sabato')
  await expect(week).toContainText('09:00–13:00')
})
