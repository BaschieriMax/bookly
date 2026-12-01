import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { demoTenant } from '@/test/server'
import { OpeningHoursItem } from './OpeningHoursItem'

// Monday–Friday 09:00–13:00 and 14:30–19:00, Saturday morning, closed on Sunday.
const hours = demoTenant.openingHours

const renderOn = (iso: string) =>
  render(
    <ul>
      <OpeningHoursItem hours={hours} timeZone="Europe/Rome" now={new Date(iso)} />
    </ul>,
  )

describe('OpeningHoursItem', () => {
  it("shows today's hours and opens the whole week", async () => {
    // Tuesday 1 December 2026, 23:30 in Rome (22:30 UTC).
    renderOn('2026-12-01T22:30:00Z')

    const toggle = screen.getByRole('button', {
      name: 'Aperto oggi · 09:00–13:00, 14:30–19:00',
    })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(toggle)

    const week = screen.getByLabelText('Orario di apertura')
    expect(within(week).getByText('Martedì (oggi)')).toBeInTheDocument()
    expect(within(week).getByText('Domenica').nextElementSibling).toHaveTextContent('Chiuso')
    expect(within(week).getByText('Sabato').nextElementSibling).toHaveTextContent('09:00–13:00')
  })

  it('says when it reopens on a closed day, in the time zone of the business', () => {
    // Sunday 6 December 2026, 00:30 in Rome: still Saturday in UTC.
    renderOn('2026-12-05T23:30:00Z')

    expect(
      screen.getByRole('button', { name: 'Chiuso oggi · riapre domani alle 09:00' }),
    ).toBeInTheDocument()
  })

  it('names the day when the business reopens later than tomorrow', () => {
    // Closed on Sunday and Monday.
    render(
      <ul>
        <OpeningHoursItem
          hours={hours.filter((h) => h.dayOfWeek !== 1)}
          timeZone="Europe/Rome"
          now={new Date('2026-12-06T10:00:00Z')}
        />
      </ul>,
    )

    expect(
      screen.getByRole('button', { name: 'Chiuso oggi · riapre martedì alle 09:00' }),
    ).toBeInTheDocument()
  })

  it('shows nothing when the business has no opening hours', () => {
    const { container } = render(
      <ul>
        <OpeningHoursItem hours={[]} timeZone="Europe/Rome" />
      </ul>,
    )
    expect(container.querySelector('li')).toBeNull()
  })
})
