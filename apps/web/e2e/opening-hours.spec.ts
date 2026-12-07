import { demo, expect, expectAccessible, login, test } from './fixtures'

/** Opening hours of the business (DEC-051): copied into every new staff member and shown to customers. */

test('a new staff member starts with the opening hours', async ({ page, browserName }) => {
  const name = `Prova orari ${browserName} ${Date.now() % 100_000}`
  await login(page, demo.owner)
  await page.goto('/admin/staff')

  await page.getByRole('button', { name: 'Nuovo operatore' }).click()
  const dialog = page.getByRole('dialog', { name: 'Nuovo operatore' })
  const hours = dialog.getByRole('region', { name: "Parte con l'orario di apertura" })
  await expect(hours).toContainText('Lun – Sab')
  await expect(hours).toContainText('09:00–13:00 · 14:30–19:00')
  await dialog.getByLabel('Nome visibile ai clienti').fill(name)
  await dialog.getByRole('button', { name: 'Salva' }).click()
  await expect(dialog).toBeHidden()

  await page.goto('/admin/orari')
  await page.getByRole('combobox', { name: 'Operatore' }).click()
  await page.getByRole('option', { name: new RegExp(name) }).click()
  await expect(page.getByText("Uguale all'orario di apertura")).toBeVisible()
  await expect(page.getByLabel('Sabato Dalle')).toHaveCount(2)

  // The demo database is shared by the other specs: the new staff member goes away.
  await page.goto('/admin/staff')
  await page.getByRole('button', { name: `Elimina ${name}` }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Elimina' }).click()
  await expect(page.getByRole('heading', { name })).toBeHidden()
})

test('the owner picks the days to copy the hours of a day onto', async ({ page, browserName }) => {
  await login(page, demo.owner)
  await page.goto('/admin/impostazioni')

  const copy = page.getByRole('button', { name: 'Copia gli orari di lunedì' })
  await copy.click()
  const popover = page.getByRole('dialog', { name: 'Copia gli orari di lunedì' })
  await expect(popover.getByRole('checkbox', { name: /^Sabato/ })).toBeChecked()
  await expect(popover.getByRole('checkbox', { name: /^Domenica/ })).not.toBeChecked()
  // Firefox under Playwright crashes when axe reads the DOM with a pop-up open (pickers.spec.ts).
  if (browserName !== 'firefox') await expectAccessible(page)

  // Nothing is copied or saved: Escape closes the choice and gives the focus back.
  await page.keyboard.press('Escape')
  await expect(popover).toBeHidden()
  await expect(copy).toBeFocused()
  await expect(page.getByText('Modifiche non salvate')).toBeHidden()
})

test("customers see today's opening hours and the whole week", async ({ page, browserName }) => {
  await page.goto(`/b/${demo.slug}`)

  const today = page.getByRole('button', { name: /^(Aperto|Chiuso) oggi · / })
  await expect(today).toHaveAttribute('aria-expanded', 'false')
  await today.click()

  const week = page.getByLabel('Orario di apertura')
  await expect(week).toContainText('(oggi)')
  await expect(week).toContainText('Domenica')
  await expect(week).toContainText('14:30–19:00')
  // Firefox under Playwright crashed here twice in CI while axe read the page ("Page crashed"),
  // as on the landing page: the check runs on Chromium and WebKit.
  if (browserName !== 'firefox') await expectAccessible(page)
})

test('a change of the opening hours goes to the staff the owner ticks (DEC-053)', async ({
  page,
  browserName,
}) => {
  const name = `Prova apertura ${browserName} ${Date.now() % 100_000}`
  await login(page, demo.owner)
  await page.goto('/admin/staff')
  await page.getByRole('button', { name: 'Nuovo operatore' }).click()
  const dialog = page.getByRole('dialog', { name: 'Nuovo operatore' })
  await dialog.getByLabel('Nome visibile ai clienti').fill(name)
  await dialog.getByRole('button', { name: 'Salva' }).click()
  await expect(dialog).toBeHidden()

  await page.goto('/admin/impostazioni')
  await page.getByRole('button', { name: 'Aggiungi fascia Domenica' }).click()
  const group = page.getByRole('group', { name: 'Applica anche agli operatori' })
  await expect(group.getByRole('checkbox', { name })).not.toBeChecked()
  await group.getByRole('checkbox', { name }).check()
  await expect(page.getByText("L'orario andrà anche a 1 operatore")).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Salva e applica' }).click()
  await expect(page.getByText('Orario applicato a 1 operatore.')).toBeVisible()
  await expect(group).toBeHidden()

  await page.goto('/admin/orari')
  await page.getByRole('combobox', { name: 'Operatore' }).click()
  await page.getByRole('option', { name: new RegExp(name) }).click()
  await expect(page.getByText("Uguale all'orario di apertura")).toBeVisible()
  await expect(page.getByLabel('Domenica Dalle')).toHaveCount(1)

  // The demo database is shared by the other specs: the opening hours go back and the staff member goes away.
  await page.goto('/admin/impostazioni')
  await page.getByRole('button', { name: /^Rimuovi fascia Domenica/ }).click()
  await page.getByRole('button', { name: 'Salva modifiche' }).click()
  await expect(page.getByText('Modifiche salvate.')).toBeVisible()
  await page.goto('/admin/staff')
  await page.getByRole('button', { name: `Elimina ${name}` }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Elimina' }).click()
  await expect(page.getByRole('heading', { name })).toBeHidden()
})
