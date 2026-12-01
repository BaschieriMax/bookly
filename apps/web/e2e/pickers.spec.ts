import { demo, expect, expectAccessible, login, test } from './fixtures'

/** Turnora's date pop-ups and the staff dropdowns (DEC-050), opened and checked with axe. */

test('the calendar date opens a month calendar and jumps to the day picked', async ({ page }) => {
  await login(page, demo.owner)
  await page.goto('/admin?data=2099-03-04&vista=settimana')

  await page.getByRole('heading', { level: 2 }).getByRole('button').click()
  const month = page.getByRole('grid', { name: 'marzo 2099' })
  await expect(month).toBeVisible()
  await expect(page.getByText('Settimana 2 – 8 mar')).toBeVisible()
  await expectAccessible(page)

  await month.getByRole('button', { name: /giovedì 12 marzo 2099/ }).click()
  await expect(month).toBeHidden()
  await expect(page).toHaveURL(/data=2099-03-12/)
  await expect(page.getByRole('heading', { level: 2 })).toContainText('9 marzo')
})

test('an absence is chosen from–to with the same calendar', async ({ page, browserName }) => {
  await login(page, demo.owner)
  await page.goto('/admin/orari')
  await page.getByRole('button', { name: 'Aggiungi assenza' }).click()
  const dialog = page.getByRole('dialog', { name: 'Aggiungi assenza' })

  await dialog.getByRole('button', { name: /^Al giorno/ }).click()
  await expect(page.getByRole('grid')).toBeVisible()
  // Firefox under Playwright crashes when axe reads the DOM with a dialog open (see
  // business-appointment.spec.ts): the check runs on Chromium and WebKit.
  if (browserName !== 'firefox') await expectAccessible(page)
  await page.keyboard.press('Escape')
  // Escape closes the calendar only, not the dialog under it.
  await expect(page.getByRole('grid')).toBeHidden()
  await expect(dialog).toBeVisible()
})

test('the customer picks the staff member from a dropdown', async ({ page, browserName }) => {
  await login(page, demo.customer)
  await page.goto(`/b/${demo.slug}/prenota`)
  await page
    .getByRole('button', { name: /Taglio/ })
    .first()
    .click()

  const staff = page.getByRole('combobox', { name: 'OPERATORE' })
  await expect(staff).toHaveText(/Qualsiasi operatore/)
  await staff.click()
  await expect(page.getByRole('option')).toHaveCount(3)
  // An open Select is modal (Radix, as in shadcn/ui): the page behind is aria-hidden while
  // the focus stays in the list, which axe reports as aria-hidden-focus. Everything else holds.
  // Not on Firefox, which crashes under Playwright when axe reads the page with the list open.
  if (browserName !== 'firefox') await expectAccessible(page, ['aria-hidden-focus'])
  await page.getByRole('option', { name: /Barbiere 2/ }).click()
  await expect(staff).toHaveText(/Barbiere 2/)
  await expect(page).toHaveURL(/operatore=/)
})
