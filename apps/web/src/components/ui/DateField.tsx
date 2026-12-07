import * as Popover from '@radix-ui/react-popover'
import { CalendarDays, ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { dateKey, fromDateKey } from '@/lib/format'
import type { DayMarkKind, DayMarks } from './dayMarks'
import { DayMarksLegend } from './DayMarksLegend'
import { fieldClass, fieldLabelClass } from './fieldStyles'
import { LazyMonthCalendar } from './LazyMonthCalendar'
import { usePortalContainer } from './portalContainer'

interface DateFieldProps {
  label: string
  /** "YYYY-MM-DD", or "" for no date yet. */
  value: string
  onValueChange: (value: string) => void
  /** First and last day that can be chosen ("YYYY-MM-DD"). */
  min?: string
  max?: string
  /** Period coloured in the calendar, e.g. the absence from its first day to this one. */
  band?: { from: string; to: string }
  /** "YYYY-MM-DD" of today in the business's time zone; the browser's by default. */
  today?: string
  placeholder?: string
  /** Shown next to «Oggi» under the calendar ("6 giorni"). */
  footerNote?: string
  /** Closed, full or absent days (DEC-056). */
  marks?: DayMarks
  /** Key under the calendar for the marks. */
  legend?: readonly { kind: DayMarkKind; label: string }[]
  /** Month shown by the open calendar: the caller loads its marks. */
  onMonthChange?: (month: Date) => void
  hint?: string
  error?: string
  hideLabel?: boolean
  className?: string
  id?: string
}

const formatter = new Intl.DateTimeFormat('it-IT', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** "mer 16 dic 2026" */
const shortDateLabel = (key: string) => formatter.format(fromDateKey(key)).replace(/\./g, '')

/**
 * Date field of Turnora (DEC-050): the trigger looks like the dropdowns, the calendar opens
 * in a pop-up (Radix Popover) instead of the browser's own picker, the same on every phone
 * and computer. "Oggi" jumps to today when it can be chosen.
 */
export function DateField({
  label,
  value,
  onValueChange,
  min,
  max,
  band,
  today,
  placeholder,
  footerNote,
  marks,
  legend,
  onMonthChange,
  hint,
  error,
  hideLabel,
  className = '',
  id,
}: DateFieldProps) {
  const { t } = useTranslation('common')
  const generatedId = useId()
  const triggerId = id ?? generatedId
  const labelId = `${triggerId}-label`
  const valueId = `${triggerId}-value`
  const describedBy = error ? `${triggerId}-error` : hint ? `${triggerId}-hint` : undefined
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(() => fromDateKey(value || today || dateKey(new Date())))
  const container = usePortalContainer()
  const todayKey = today ?? dateKey(new Date())
  const canPickToday = (!min || todayKey >= min) && (!max || todayKey <= max)

  const pick = (key: string) => {
    onValueChange(key)
    setOpen(false)
  }

  const showMonth = (next: Date) => {
    setMonth(next)
    onMonthChange?.(next)
  }

  // Every opening starts from the chosen day's month (or today's).
  const toggle = (next: boolean) => {
    if (next) showMonth(fromDateKey(value || todayKey))
    setOpen(next)
  }

  return (
    <div className={`group flex flex-col gap-1.5 ${className}`}>
      <label id={labelId} htmlFor={triggerId} className={hideLabel ? 'sr-only' : fieldLabelClass}>
        {label}
      </label>
      <Popover.Root open={open} onOpenChange={toggle}>
        <Popover.Trigger
          id={triggerId}
          type="button"
          // Named "Dal giorno mer 16 dic 2026": the label and the date shown.
          aria-labelledby={`${labelId} ${valueId}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`flex min-h-11 items-center gap-2 px-3 text-left ${fieldClass(!!error)}`}
        >
          <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-muted" />
          <span id={valueId} className={`min-w-0 flex-1 truncate ${value ? '' : 'text-muted'}`}>
            {value ? shortDateLabel(value) : (placeholder ?? t('date.placeholder'))}
          </span>
          <ChevronDown
            aria-hidden="true"
            className="size-4 shrink-0 text-muted transition-transform group-has-data-[state=open]:rotate-180"
          />
        </Popover.Trigger>
        <Popover.Portal container={container}>
          <Popover.Content
            align="start"
            sideOffset={6}
            collisionPadding={12}
            aria-label={label}
            className="z-[60] w-[min(20rem,calc(100vw-1.5rem))] animate-pop-in rounded-card border border-border bg-surface p-3 shadow-xl"
          >
            <LazyMonthCalendar
              autoFocus
              selected={value ? fromDateKey(value) : undefined}
              onSelect={(date) => pick(dateKey(date))}
              today={fromDateKey(todayKey)}
              startMonth={min ? fromDateKey(min) : undefined}
              endMonth={max ? fromDateKey(max) : undefined}
              disabled={[
                ...(min ? [{ before: fromDateKey(min) }] : []),
                ...(max ? [{ after: fromDateKey(max) }] : []),
              ]}
              band={band ? { from: fromDateKey(band.from), to: fromDateKey(band.to) } : undefined}
              bandEndsFilled
              month={month}
              onMonthChange={showMonth}
              marks={marks}
            />
            {legend && legend.length > 0 && (
              <DayMarksLegend items={legend} className="mt-1 px-1.5" />
            )}
            <div className="-mx-3 mt-2 flex items-center justify-between gap-2 border-t border-border px-3 pt-2">
              <button
                type="button"
                disabled={!canPickToday}
                onClick={() => pick(todayKey)}
                className="min-h-9 rounded-control bg-primary-soft px-3 text-sm font-semibold text-primary-text transition-colors hover:bg-subtle disabled:opacity-50"
              >
                {t('date.today')}
              </button>
              {footerNote && <span className="text-sm text-muted">{footerNote}</span>}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {hint && !error && (
        <p id={`${triggerId}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${triggerId}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
