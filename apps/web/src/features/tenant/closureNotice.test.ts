import { describe, expect, it } from 'vitest'
import { closureNotice, longDayOfKey, rangeOfKeys } from './closureNotice'

const closure = (
  startDate: string,
  endDate: string,
  kind = 'Vacation',
  label: string | null = null,
) => ({
  startDate,
  endDate,
  kind,
  label,
})

describe('closureNotice', () => {
  it('says nothing without closures', () => {
    expect(closureNotice(undefined)).toBeNull()
    expect(closureNotice({ today: '2026-08-12', closures: [] })).toBeNull()
  })

  it('is closed today until the last day and reopens the day after', () => {
    expect(
      closureNotice({
        today: '2026-08-12',
        closures: [closure('2026-08-10', '2026-08-23', 'Vacation', 'Ferie estive')],
      }),
    ).toEqual({
      state: 'closed',
      kind: 'Vacation',
      label: 'Ferie estive',
      until: '2026-08-23',
      reopens: '2026-08-24',
    })
  })

  it('announces the next closure when open today', () => {
    expect(
      closureNotice({
        today: '2026-08-01',
        closures: [closure('2026-08-10', '2026-08-23'), closure('2026-09-01', '2026-09-01')],
      }),
    ).toMatchObject({ state: 'upcoming', from: '2026-08-10', to: '2026-08-23' })
  })
})

describe('closure dates', () => {
  it('writes the days in Italian', () => {
    expect(longDayOfKey('2026-08-23')).toBe('domenica 23 agosto')
    expect(rangeOfKeys('2026-08-10', '2026-08-23')).toBe('10 al 23 agosto')
    expect(rangeOfKeys('2026-12-28', '2027-01-06')).toBe('28 dicembre al 6 gennaio')
  })
})
