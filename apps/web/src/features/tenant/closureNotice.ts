import { addDays, fromDateKey } from '@/lib/format'
import type { PublicClosures } from '@/types/api'

export type ClosureKind = 'Vacation' | 'Holiday' | 'Other'

/**
 * What the public pages say about closures (DEC-054): the business is closed today ("Chiuso per
 * ferie fino a domenica 23 agosto"), or a closure is coming within the booking horizon ("Chiuso
 * per ferie dal 10 al 23 agosto"). Adjacent closures already come joined from the API.
 */
export type ClosureNotice =
  | { state: 'closed'; kind: ClosureKind; label: string | null; until: string; reopens: string }
  | { state: 'upcoming'; kind: ClosureKind; label: string | null; from: string; to: string }

export function closureNotice(data: PublicClosures | undefined): ClosureNotice | null {
  const next = data?.closures.find((c) => c.endDate >= data.today)
  if (!next) return null
  const kind = next.kind as ClosureKind
  return next.startDate <= data!.today
    ? {
        state: 'closed',
        kind,
        label: next.label,
        until: next.endDate,
        reopens: addDays(next.endDate, 1),
      }
    : { state: 'upcoming', kind, label: next.label, from: next.startDate, to: next.endDate }
}

const longDay = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
const dayMonth = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long' })

/** "domenica 23 agosto" for a yyyy-MM-dd key. */
export const longDayOfKey = (key: string) => longDay.format(fromDateKey(key))

/** "10 al 23 agosto", or "28 dicembre al 6 gennaio" across two months (after "dal"). */
export function rangeOfKeys(from: string, to: string): string {
  const start = fromDateKey(from)
  const end = fromDateKey(to)
  return start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()
    ? `${start.getDate()} al ${dayMonth.format(end)}`
    : `${dayMonth.format(start)} al ${dayMonth.format(end)}`
}
