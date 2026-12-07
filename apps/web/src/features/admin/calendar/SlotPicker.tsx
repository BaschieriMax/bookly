import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { addDays, capitalize, fromDateKey, longDate, weekdayShortOfKey } from '@/lib/format'
import type { CalendarHours } from '@/types/api'
import { bookingMarks, useDayStatuses } from './dayStatusApi'
import { AFTERNOON_FROM, STRIP_DAYS, stripStartFor, worksOn } from './moveModel'
import { toTime } from './newAppointmentModel'

/**
 * Day strip and free-time grid shared by "Sposta" (DEC-044) and "Nuovo appuntamento" (DEC-047):
 * the business taps a day, then one of the free times, instead of typing a time.
 */

/** Chip look of days, times and staff members: outlined, filled when chosen. */
export const choiceChip =
  'border border-border bg-surface font-semibold text-ink transition-[background-color,border-color,transform] duration-150 enabled:hover:border-ink/60 enabled:active:scale-[0.97] aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-fg disabled:cursor-not-allowed disabled:opacity-40'

const dayLabel = (key: string) => capitalize(longDate(`${key}T12:00:00Z`, 'UTC'))

const monthOf = (key: string) =>
  new Intl.DateTimeFormat('it-IT', { month: 'long' }).format(fromDateKey(key))

const monthsOf = (from: string, to: string) => {
  const [first, last] = [monthOf(from), monthOf(to)]
  return first === last ? first : `${first} – ${last}`
}

interface DayStripProps {
  headingId: string
  /** "YYYY-MM-DD" */
  date: string
  today: string
  /** Weekly hours: days the staff member does not work are crossed out. */
  hours: readonly CalendarHours[]
  staffId: string
  /** Length of the free times looked for (DEC-056): the service's, or the moved appointment's. */
  serviceId?: string | null
  /** The appointment being moved: it does not fill its own day. */
  ignoreAppointmentId?: string | null
  onPick: (date: string) => void
}

/**
 * Two weeks from today, scrollable on phones and a 7-column grid from 768 px. Closed days
 * (closure, day off, away all day) cannot be chosen; full days can, and say so (DEC-056).
 */
export function DayStrip({
  headingId,
  date,
  today,
  hours,
  staffId,
  serviceId,
  ignoreAppointmentId,
  onPick,
}: DayStripProps) {
  const { t } = useTranslation('admin')
  const [stripStart, setStripStart] = useState(() => stripStartFor(date, today))
  const days = Array.from({ length: STRIP_DAYS }, (_, i) => addDays(stripStart, i))
  const statuses = useDayStatuses(
    { from: days[0]!, to: days.at(-1)!, staffId, serviceId, ignoreAppointmentId },
    staffId !== '',
  )
  const marks = bookingMarks(statuses.data?.days, t, true)

  // Phones scroll the strip: bring the chosen day into view when it opens.
  const selectedDayRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    selectedDayRef.current?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
  }, [])

  return (
    <section className="flex flex-col gap-2" aria-labelledby={headingId}>
      <div className="flex items-center gap-2">
        <h3 id={headingId} className="text-sm font-semibold">
          {t('calendar.picker.day')}
        </h3>
        <span className="text-sm text-muted">{monthsOf(days[0]!, days.at(-1)!)}</span>
        <div className="ml-auto flex">
          <button
            type="button"
            aria-label={t('calendar.picker.earlier')}
            disabled={stripStart <= today}
            onClick={() => {
              const earlier = addDays(stripStart, -STRIP_DAYS)
              setStripStart(earlier < today ? today : earlier)
            }}
            className="inline-flex size-11 items-center justify-center rounded-control text-ink transition-colors enabled:hover:bg-subtle disabled:opacity-40"
          >
            <ChevronLeft aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            aria-label={t('calendar.picker.later')}
            onClick={() => setStripStart(addDays(stripStart, STRIP_DAYS))}
            className="inline-flex size-11 items-center justify-center rounded-control text-ink transition-colors hover:bg-subtle"
          >
            <ChevronRight aria-hidden="true" className="size-5" />
          </button>
        </div>
      </div>
      <div className="-mx-6 flex gap-1.5 overflow-x-auto px-6 pt-0.5 pb-1 md:mx-0 md:grid md:grid-cols-7 md:overflow-visible md:px-0">
        {days.map((key) => {
          // Until a day's status arrives, the weekly hours already tell the days off.
          const mark = marks[key]
          const known = statuses.data?.days.some((d) => d.date === key) ?? false
          const closed = known
            ? mark?.kind === 'closed'
            : hours.length > 0 && !worksOn(hours, staffId, key)
          const full = mark?.kind === 'full'
          const tag = closed ? t('calendar.picker.closed') : full ? t('dayMarks.full') : null
          const selected = key === date
          return (
            <button
              key={key}
              ref={selected ? selectedDayRef : undefined}
              type="button"
              disabled={closed}
              aria-pressed={selected}
              onClick={() => onPick(key)}
              className={`flex h-17 w-13 shrink-0 flex-col items-center justify-center rounded-card md:h-16 md:w-auto ${choiceChip}`}
            >
              {/* Named by its visible text plus the month: "mar 16 febbraio, chiuso". The
                  spaces are text nodes of their own, or the name would read "mar16". */}
              <span className="text-xs font-medium first-letter:uppercase">
                {weekdayShortOfKey(key)}
              </span>{' '}
              <span className={`text-base font-bold ${closed ? 'line-through' : ''}`}>
                {fromDateKey(key).getDate()}
              </span>{' '}
              <span className="sr-only">
                {monthOf(key)}
                {tag && ','}
              </span>
              {/* The tag line is kept empty, so every chip has the same height. */}
              {tag ? ' ' : null}
              <span
                className={`min-h-3 text-[11px] leading-3 font-semibold ${
                  selected ? 'text-primary-fg' : closed ? 'text-muted' : 'text-warning'
                }`}
              >
                {tag}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

interface SlotGridProps {
  headingId: string
  date: string
  /** Free start times in minutes; null while the day is loading. */
  slots: readonly number[] | null
  /** Chosen start time in minutes. */
  value: number | null
  onPick: (minutes: number) => void
  /** Times not chosen look dimmer, e.g. while a manual time is typed. */
  inactive?: boolean
  /** Below the times, e.g. the link to a time of one's own. */
  children?: ReactNode
}

/** Free times of a day in "Mattina" and "Pomeriggio", with a skeleton while loading. */
export function SlotGrid({
  headingId,
  date,
  slots,
  value,
  onPick,
  inactive = false,
  children,
}: SlotGridProps) {
  const { t } = useTranslation('admin')
  const morning = slots?.filter((m) => m < AFTERNOON_FROM) ?? []
  const afternoon = slots?.filter((m) => m >= AFTERNOON_FROM) ?? []
  const grid = 'grid grid-cols-4 gap-1.5 sm:grid-cols-5 md:grid-cols-4 lg:grid-cols-5'

  const group = (label: string, times: number[]) =>
    times.length > 0 && (
      <div role="group" aria-label={label} className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</span>
        {/* A new day plays the cascade again (DEC-048). */}
        <div key={date} className={`${grid} animate-stagger`}>
          {times.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={!inactive && m === value}
              onClick={() => onPick(m)}
              className={`h-11 rounded-control text-sm tabular-nums ${choiceChip}`}
            >
              {toTime(m)}
            </button>
          ))}
        </div>
      </div>
    )

  return (
    <section className="flex flex-col gap-3" aria-labelledby={headingId} aria-busy={slots === null}>
      <h3 id={headingId} className="text-sm font-semibold">
        {t('calendar.picker.slots')}{' '}
        <span className="font-normal text-muted">· {dayLabel(date)}</span>
      </h3>
      {slots === null ? (
        <>
          <p className="sr-only">{t('calendar.picker.loading')}</p>
          <div aria-hidden="true" className={grid}>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="h-11 skeleton rounded-control" />
            ))}
          </div>
        </>
      ) : slots.length === 0 ? (
        <p
          role="status"
          className="rounded-card border border-dashed border-border-strong p-4 text-center text-sm text-muted"
        >
          {t('calendar.picker.noSlots')}
        </p>
      ) : (
        <>
          {group(t('calendar.picker.morning'), morning)}
          {group(t('calendar.picker.afternoon'), afternoon)}
        </>
      )}
      {children}
    </section>
  )
}
