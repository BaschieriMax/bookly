/**
 * Days marked in the month calendar and the day strips (DEC-056): closed days crossed out,
 * full days with a dot, days of an absence already taken on a soft amber band. The label is
 * added to the day's accessible name ("martedì 24 dicembre 2026, chiuso · Natale").
 */
export type DayMarkKind = 'closed' | 'full' | 'absent'

export interface DayMark {
  kind: DayMarkKind
  /** Read after the date and shown under the calendar for the chosen day. */
  label: string
}

/** Marks by day ("YYYY-MM-DD"); a day that is not listed is a normal day. */
export type DayMarks = Readonly<Record<string, DayMark>>

/** First and last day ("YYYY-MM-DD") of the month that contains `month`. */
export function monthRange(month: Date): { from: string; to: string } {
  const pad = (n: number) => String(n).padStart(2, '0')
  const y = month.getFullYear()
  const m = month.getMonth() + 1
  const last = new Date(y, m, 0).getDate()
  return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(last)}` }
}
