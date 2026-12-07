import type { Page } from '@playwright/test'
import { demo, expect, expectAccessible, login, test } from './fixtures'

/** A day well inside the booking horizon (60 days) that the other specs do not use. */
function closedDay(): string {
  const day = new Date()
  day.setDate(day.getDate() + 50)
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

/** Through the API the panel uses: picking a day 50 days ahead in the calendar is slow. */
async function addClosure(page: Page, date: string) {
  return page.evaluate(async (date) => {
    const xsrf = decodeURIComponent(
      document.cookie
        .split('; ')
        .find((c) => c.startsWith('XSRF-TOKEN='))!
        .slice('XSRF-TOKEN='.length),
    )
    const response = await fetch('/api/admin/closures', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
      body: JSON.stringify({
        startDate: date,
        endDate: date,
        kind: 'Holiday',
        label: 'Patrono E2E',
      }),
    })
    return response.status
  }, date)
}

test('a closure of the whole business shows on the public page (DEC-054)', async ({
  page,
  browserName,
}) => {
  const date = closedDay()
  await login(page, demo.owner)
  await page.goto('/admin/orari')
  // 409 when a previous browser left it there: the test goes on with that one.
  expect([201, 409]).toContain(await addClosure(page, date))

  await page.reload()
  await expect(page.getByText('Festività · Patrono E2E')).toBeVisible()
  await expectAccessible(page)

  await page.getByRole('button', { name: 'Aggiungi chiusura' }).click()
  const dialog = page.getByRole('dialog', { name: 'Nuova chiusura' })
  await expect(dialog.getByText(/^Chiuso per ferie /)).toBeVisible()
  // Firefox under Playwright crashes when axe reads the DOM with a dialog open.
  if (browserName !== 'firefox') await expectAccessible(page)
  await dialog.getByRole('button', { name: 'Annulla' }).click()

  await page.goto(`/b/${demo.slug}`)
  const notice = page.getByRole('note', { name: /^Chiuso per festività / })
  await expect(notice).toContainText('Patrono E2E. Prenota un altro giorno.')
  await expectAccessible(page)

  // The calendar's date picker crosses the day out and names it (DEC-056).
  await page.goto(`/admin?data=${date}`)
  await page.getByRole('heading', { level: 2 }).getByRole('button').first().click()
  await expect(page.getByRole('button', { name: /, chiuso · Patrono E2E$/ })).toBeVisible()
  await expect(page.getByText('Chiuso · Patrono E2E')).toBeVisible()
  await expectAccessible(page)
  await page.keyboard.press('Escape')

  // Leave the day open for the other specs and browsers.
  await page.goto('/admin/orari')
  await page
    .getByRole('button', { name: /^Elimina la chiusura / })
    .first()
    .click()
  await expect(page.getByText('Festività · Patrono E2E')).toBeHidden()
})
