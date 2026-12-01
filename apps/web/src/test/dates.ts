import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const MONTHS = [
  'gennaio',
  'febbraio',
  'marzo',
  'aprile',
  'maggio',
  'giugno',
  'luglio',
  'agosto',
  'settembre',
  'ottobre',
  'novembre',
  'dicembre',
]

const longLabel = new Intl.DateTimeFormat('it-IT', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

/**
 * Opens a DateField or the calendar's date button (DEC-050), moves to the month of `key`
 * ("YYYY-MM-DD") with the arrows and picks that day, as a person would.
 */
export async function pickDate(trigger: HTMLElement, key: string) {
  await userEvent.click(trigger)
  const [year, month, day] = key.split('-').map(Number) as [number, number, number]
  const target = year * 12 + month - 1

  for (let step = 0; step < 36; step++) {
    // The calendar is loaded on the first opening: the first time can take a moment.
    const grid = await screen.findByRole('grid', {}, { timeout: 5000 })
    const [name = '', shownYear = '0'] = (grid.getAttribute('aria-label') ?? '').split(' ')
    const shown = Number(shownYear) * 12 + MONTHS.indexOf(name.toLowerCase())
    if (shown === target) break
    await userEvent.click(
      screen.getByRole('button', {
        name: shown < target ? 'Vai al mese successivo' : 'Vai al mese precedente',
      }),
    )
  }

  const label = longLabel.format(new Date(year, month - 1, day))
  await userEvent.click(screen.getByRole('button', { name: new RegExp(label, 'i') }))
}
