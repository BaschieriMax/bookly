import * as Popover from '@radix-ui/react-popover'
import { ChevronDown, ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { CheckboxField } from '@/components/ui/CheckboxField'
import { Dialog } from '@/components/ui/Dialog'
import { LazyMonthCalendar } from '@/components/ui/LazyMonthCalendar'
import { Select, type SelectItem } from '@/components/ui/Select'
import { DayMarksLegend } from '@/components/ui/DayMarksLegend'
import { monthRange } from '@/components/ui/dayMarks'
import { addDays, capitalize, dateKey, fromDateKey, weekdayShortOfKey } from '@/lib/format'
import { weekStart, type CalendarView } from './calendarModel'
import { bookingMarks, useDayStatuses } from './dayStatusApi'

interface DateNavigatorProps {
  date: string
  /** Full title, read by screen readers and shown from 640 px ("Martedì 24 novembre 2026"). */
  title: string
  /** Shorter title for phones ("Mar 24 nov", "23 – 29 nov"). */
  shortTitle: string
  view: CalendarView
  isToday: boolean
  /** Today in the business's time zone ("YYYY-MM-DD"). */
  today: string
  onMove: (direction: -1 | 1) => void
  onToday: () => void
  onPick: (date: string) => void
  /** Staff filter of the calendar: closed and full days are theirs (DEC-056). */
  staffId?: string | null
}

const dayMonth = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' })
const monthName = new Intl.DateTimeFormat('it-IT', { month: 'long' })

/** "14 – 20 dic", "29 dic – 4 gen" */
function weekRange(monday: string) {
  const [from, to] = [fromDateKey(monday), fromDateKey(addDays(monday, 6))]
  return {
    from: from.getMonth() === to.getMonth() ? String(from.getDate()) : dayMonth.format(from),
    to: dayMonth.format(to),
  }
}

/**
 * ‹ date › Oggi (DEC-041). The date is the heading and also the "Vai alla data" button: a tap
 * opens Turnora's month calendar (DEC-050) instead of the browser's date picker; in the week
 * view the week shown is coloured.
 */
export function DateNavigator({
  date,
  title,
  shortTitle,
  view,
  isToday,
  today,
  onMove,
  onToday,
  onPick,
  staffId = null,
}: DateNavigatorProps) {
  const { t } = useTranslation(['admin', 'common'])
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(() => fromDateKey(date))
  const monday = weekStart(date)
  const pick = (key: string) => {
    onPick(key)
    setOpen(false)
  }
  // Each opening starts from the month of the date shown.
  const toggle = (next: boolean) => {
    if (next) setMonth(fromDateKey(date))
    setOpen(next)
  }
  // Closed and full days of the month shown, loaded only while the calendar is open.
  const days = useDayStatuses({ ...monthRange(month), staffId }, open)
  const marks = bookingMarks(days.data?.days, t, staffId !== null)
  const dateMark = marks[date]
  return (
    <div className="flex items-center gap-1 xl:gap-2">
      <Button
        variant="ghost"
        className="shrink-0 px-2.5 sm:px-3"
        aria-label={t('calendar.previous')}
        onClick={() => onMove(-1)}
      >
        <ChevronLeft aria-hidden="true" className="size-5" />
      </Button>
      <Popover.Root open={open} onOpenChange={toggle}>
        <h2 aria-live="polite" className="group min-w-0 flex-1 xl:flex-none">
          <Popover.Trigger className="flex min-h-11 w-full items-center justify-center gap-1 rounded-control border border-border bg-surface px-2 text-[15px] font-semibold transition-colors hover:border-ink/60 data-[state=open]:border-primary data-[state=open]:ring-3 data-[state=open]:ring-primary/25 sm:gap-1.5 sm:px-3 sm:text-base xl:border-transparent xl:bg-transparent xl:text-lg xl:hover:border-transparent xl:hover:bg-subtle">
            <span aria-hidden="true" className="min-w-0 truncate sm:hidden">
              {shortTitle}
            </span>
            <span className="sr-only sm:not-sr-only sm:min-w-0 sm:truncate">{title}</span>
            <ChevronDown
              aria-hidden="true"
              className="size-4 shrink-0 text-muted transition-transform group-has-data-[state=open]:rotate-180"
            />
          </Popover.Trigger>
        </h2>
        <Popover.Portal>
          <Popover.Content
            align="center"
            sideOffset={6}
            collisionPadding={12}
            aria-label={t('calendar.goToDate')}
            className="z-[60] w-[min(20rem,calc(100vw-1.5rem))] animate-pop-in rounded-card border border-border bg-surface p-3 shadow-xl"
          >
            <LazyMonthCalendar
              autoFocus
              selected={fromDateKey(date)}
              onSelect={(day) => pick(dateKey(day))}
              today={fromDateKey(today)}
              month={month}
              onMonthChange={setMonth}
              marks={marks}
              band={
                view === 'week'
                  ? { from: fromDateKey(monday), to: fromDateKey(addDays(monday, 6)) }
                  : undefined
              }
            />
            <DayMarksLegend
              className="mt-1 px-1.5"
              items={[
                { kind: 'full', label: t('dayMarks.legendFull') },
                { kind: 'closed', label: t('dayMarks.legendClosed') },
              ]}
            />
            <div className="-mx-3 mt-2 flex items-center justify-between gap-2 border-t border-border px-3 pt-2">
              <button
                type="button"
                onClick={() => pick(today)}
                className="min-h-9 rounded-control bg-primary-soft px-3 text-sm font-semibold text-primary-text transition-colors hover:bg-subtle"
              >
                {t('common:date.today')}
              </button>
              {view === 'week' ? (
                <span className="text-sm text-muted">
                  {t('calendar.weekOf', weekRange(monday))}
                </span>
              ) : (
                // What the day shown has: "Chiuso · Natale", "Pieno".
                dateMark && <span className="text-sm text-muted">{capitalize(dateMark.label)}</span>
              )}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <Button
        variant="ghost"
        className="shrink-0 px-2.5 sm:px-3"
        aria-label={t('calendar.next')}
        onClick={() => onMove(1)}
      >
        <ChevronRight aria-hidden="true" className="size-5" />
      </Button>
      <Button
        variant="secondary"
        className="shrink-0 px-3 sm:px-3.5"
        onClick={onToday}
        disabled={isToday && view === 'day'}
      >
        {t('calendar.today')}
      </Button>
    </div>
  )
}

interface ViewSwitchProps {
  view: CalendarView
  onChange: (view: CalendarView) => void
}

/** Giorno / Settimana: full width on phones, compact beside the filters from 640 px. */
export function ViewSwitch({ view, onChange }: ViewSwitchProps) {
  const { t } = useTranslation('admin')
  return (
    <div
      role="radiogroup"
      aria-label={t('calendar.viewLabel')}
      className="grid grid-cols-2 gap-1 rounded-card bg-subtle p-1"
    >
      {(['day', 'week'] as const).map((value) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={view === value}
          onClick={() => onChange(value)}
          className="min-h-11 rounded-control px-3.5 text-sm font-semibold text-muted transition-colors not-aria-checked:hover:bg-surface/60 not-aria-checked:hover:text-ink aria-checked:bg-surface aria-checked:text-ink aria-checked:shadow-sm"
        >
          {t(`calendar.views.${value}`)}
        </button>
      ))}
    </div>
  )
}

export interface CalendarFilters {
  staffId: string | null
  includeCancelled: boolean
}

interface FiltersProps {
  filters: CalendarFilters
  /** Owner with more than one operator: the staff filter is offered. */
  staffOptions: SelectItem[] | null
  onChange: (filters: CalendarFilters) => void
}

/** Value of «Tutto lo staff» in the staff filter: Radix keeps "" for «nothing chosen». */
export const ALL_STAFF = 'all'

/** Filters inline in the toolbar from 1280 px. */
export function InlineFilters({ filters, staffOptions, onChange }: FiltersProps) {
  const { t } = useTranslation('admin')
  return (
    <div className="flex items-center gap-2">
      {staffOptions && (
        <Select
          label={t('calendar.staffLabel')}
          hideLabel
          className="w-52"
          value={filters.staffId ?? ALL_STAFF}
          onValueChange={(value) =>
            onChange({ ...filters, staffId: value === ALL_STAFF ? null : value })
          }
          items={staffOptions}
        />
      )}
      <CheckboxField
        label={t('calendar.showCancelled')}
        className="whitespace-nowrap"
        checked={filters.includeCancelled}
        onChange={(event) => onChange({ ...filters, includeCancelled: event.target.checked })}
      />
    </div>
  )
}

/**
 * Below 1280 px: a "Filtri" button with the number of active filters, which opens a sheet, and
 * the active filters as chips that remove themselves on tap (DEC-041).
 */
export function FiltersButton({ filters, staffOptions, onChange }: FiltersProps) {
  const { t } = useTranslation('admin')
  const [open, setOpen] = useState(false)
  const staffName = staffOptions?.find((o) => o.value === filters.staffId)?.label
  const chips: { key: string; label: string; remove: () => void }[] = []
  if (staffName) {
    chips.push({
      key: 'staff',
      label: staffName,
      remove: () => onChange({ ...filters, staffId: null }),
    })
  }
  if (filters.includeCancelled) {
    chips.push({
      key: 'cancelled',
      label: t('calendar.filters.cancelled'),
      remove: () => onChange({ ...filters, includeCancelled: false }),
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <SlidersHorizontal aria-hidden="true" className="size-4" />
        {t('calendar.filters.open')}
        {chips.length > 0 && (
          <>
            <span
              aria-hidden="true"
              className="inline-flex size-5 items-center justify-center rounded-pill bg-primary text-xs font-bold text-primary-fg"
            >
              {chips.length}
            </span>
            <span className="sr-only">
              , {t('calendar.filters.active', { count: chips.length })}
            </span>
          </>
        )}
      </Button>
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.remove}
          aria-label={t('calendar.filters.remove', { name: chip.label })}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-pill bg-primary-soft pr-3 pl-3.5 text-sm font-semibold text-primary-text transition-colors hover:bg-primary/15"
        >
          {chip.label}
          <X aria-hidden="true" className="size-4" />
        </button>
      ))}
      {open && (
        <FiltersDialog
          filters={filters}
          staffOptions={staffOptions}
          onApply={(next) => {
            onChange(next)
            setOpen(false)
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  )
}

function FiltersDialog({
  filters,
  staffOptions,
  onApply,
  onClose,
}: {
  filters: CalendarFilters
  staffOptions: SelectItem[] | null
  onApply: (filters: CalendarFilters) => void
  onClose: () => void
}) {
  const { t } = useTranslation('admin')
  // A draft: nothing changes on the calendar until "Applica".
  const [draft, setDraft] = useState(filters)
  return (
    <Dialog
      open
      title={t('calendar.filters.title')}
      closeLabel={t('actions.close')}
      onClose={onClose}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => setDraft({ staffId: null, includeCancelled: false })}
          >
            {t('calendar.filters.reset')}
          </Button>
          <Button onClick={() => onApply(draft)}>{t('calendar.filters.apply')}</Button>
        </>
      }
    >
      {staffOptions && (
        <Select
          label={t('calendar.staffLabel')}
          value={draft.staffId ?? ALL_STAFF}
          onValueChange={(value) =>
            setDraft({ ...draft, staffId: value === ALL_STAFF ? null : value })
          }
          items={staffOptions}
        />
      )}
      <CheckboxField
        label={t('calendar.showCancelled')}
        checked={draft.includeCancelled}
        onChange={(event) => setDraft({ ...draft, includeCancelled: event.target.checked })}
      />
    </Dialog>
  )
}

interface WeekStripProps {
  days: string[]
  selected: string
  today: string
  /** Appointments shown per day (after the filters). */
  countOf: (day: string) => number
  onSelect: (day: string) => void
  /** Days the whole business is closed (DEC-054): "chiuso" instead of the dot. */
  closedDays?: ReadonlySet<string>
}

/**
 * Phones, week view: the seven days in a row, a dot under the days with appointments; the list
 * below shows the chosen day instead of seven "Nessun appuntamento" blocks (DEC-041).
 */
export function WeekStrip({
  days,
  selected,
  today,
  countOf,
  onSelect,
  closedDays,
}: WeekStripProps) {
  const { t } = useTranslation('admin')
  return (
    <div role="group" aria-label={t('calendar.weekDays')} className="grid grid-cols-7 gap-1">
      {days.map((day) => {
        const count = countOf(day)
        const isSelected = day === selected
        // Named by its visible text plus the rest: "mer 4 marzo, 1 appuntamento". No
        // aria-label, which axe flags when it does not contain the visible "mer 4".
        const month = monthName.format(fromDateKey(day))
        return (
          <button
            key={day}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(day)}
            className={`flex min-h-15 flex-col items-center justify-center gap-0.5 rounded-control border transition-colors ${
              isSelected
                ? 'border-primary bg-primary text-primary-fg'
                : `bg-surface hover:bg-subtle ${day === today ? 'border-primary text-primary-text' : 'border-border text-ink'}`
            }`}
          >
            <span className="text-xs font-medium capitalize">{weekdayShortOfKey(day)}</span>{' '}
            <span className="text-base leading-none font-bold">{Number(day.slice(8))}</span>{' '}
            <span className="sr-only">
              {count > 0
                ? t('calendar.dayCount', { date: month, count })
                : t('calendar.dayEmpty', { date: month })}
            </span>
            {closedDays?.has(day) ? (
              <span className="text-[10px] leading-none font-semibold">
                {t('closures.closedShort')}
              </span>
            ) : (
              <span
                aria-hidden="true"
                className={`size-1.5 rounded-pill ${count > 0 ? (isSelected ? 'bg-primary-fg' : 'bg-primary') : 'bg-transparent'}`}
              />
            )}
          </button>
        )
      })}
    </div>
  )
}
