import { ChevronDown, Clock } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fromDateKey, todayIn } from '@/lib/format'
import type { PublicTenant } from '@/types/api'

type OpeningInterval = PublicTenant['openingHours'][number]

/** Monday first, as in Italian calendars. Values are .NET DayOfWeek (0 = Sunday). */
const WEEK = [1, 2, 3, 4, 5, 6, 0] as const
type Day = (typeof WEEK)[number]

const hhmm = (time: string) => time.slice(0, 5)

function rangesOf(hours: readonly OpeningInterval[], day: number): string {
  return hours
    .filter((h) => h.dayOfWeek === day)
    .map((h) => `${hhmm(h.start)}–${hhmm(h.end)}`)
    .sort()
    .join(', ')
}

interface OpeningHoursItemProps {
  hours: readonly OpeningInterval[]
  timeZone: string
  /** Today's date for tests; by default the current day in the business' time zone. */
  now?: Date
}

/**
 * Row of the public page with today's opening hours (DEC-051): «Aperto oggi · 09:00–13:00» or
 * «Chiuso oggi · riapre lunedì alle 09:00». It opens the whole week. These are the usual hours
 * of the business: time off of single staff members does not show here.
 */
export function OpeningHoursItem({ hours, timeZone, now }: OpeningHoursItemProps) {
  const { t } = useTranslation('booking')
  const [open, setOpen] = useState(false)
  const listId = useId()
  if (hours.length === 0) return null

  const today = fromDateKey(todayIn(timeZone, now)).getDay() as Day
  const todayRanges = rangesOf(hours, today)
  const dayName = (day: Day) => t(`weekdays.${day}`)

  let state = t('openToday')
  let detail = todayRanges
  if (!todayRanges) {
    state = t('closedToday')
    for (let offset = 1; offset <= 7; offset++) {
      const day = ((today + offset) % 7) as Day
      const first = hours
        .filter((h) => h.dayOfWeek === day)
        .map((h) => hhmm(h.start))
        .sort()[0]
      if (first) {
        detail =
          offset === 1
            ? t('reopensTomorrow', { time: first })
            : t('reopens', { day: dayName(day).toLowerCase(), time: first })
        break
      }
    }
  }

  return (
    <li className="flex flex-col">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 items-center gap-2.5 text-left"
      >
        <Clock aria-hidden="true" className="size-[18px] shrink-0 text-primary-text" />
        <span className="min-w-0 flex-1">
          <span className="font-semibold">{state}</span>
          {detail && ` · ${detail}`}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-[18px] shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <dl
          id={listId}
          aria-label={t('openingHours')}
          className="mb-2 ml-7 grid animate-fade-in grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5"
        >
          {WEEK.map((day) => {
            const isToday = day === today
            const ranges = rangesOf(hours, day)
            return (
              <div key={day} className={`contents ${isToday ? 'font-semibold' : ''}`}>
                <dt className={isToday ? '' : 'text-muted'}>
                  {dayName(day)}
                  {isToday && ` ${t('todaySuffix')}`}
                </dt>
                <dd className={ranges || isToday ? '' : 'text-muted'}>{ranges || t('closed')}</dd>
              </div>
            )
          })}
        </dl>
      )}
    </li>
  )
}
