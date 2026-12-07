import { DayPicker, type Matcher } from 'react-day-picker'
import { it } from 'react-day-picker/locale'
import { dateKey } from '@/lib/format'
import type { DayMarkKind, DayMarks } from './dayMarks'

export interface MonthCalendarProps {
  selected: Date | undefined
  onSelect: (date: Date) => void
  /** Controlled month; leave out to let the calendar keep its own. */
  month?: Date
  onMonthChange?: (month: Date) => void
  /** First month shown when the month is not controlled. */
  defaultMonth?: Date
  startMonth?: Date
  endMonth?: Date
  disabled?: Matcher[]
  /** Days coloured as a period: an absence from–to, or the week the calendar shows. */
  band?: { from: Date; to: Date }
  /** The period's first and last day are filled like the chosen one (an absence from–to). */
  bandEndsFilled?: boolean
  /** "md": 40 px days, for the pop-up picker; "lg": up to 44 px, for the booking page. */
  size?: 'md' | 'lg'
  /** Moves the focus to the chosen day (or today) when the calendar appears. */
  autoFocus?: boolean
  /** Today in the business's time zone; the browser's by default. */
  today?: Date
  /** Closed, full and absent days (DEC-056), by "YYYY-MM-DD". */
  marks?: DayMarks
}

const NO_MARKS: DayMarks = {}

const longDay = (date: Date) =>
  new Intl.DateTimeFormat('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)

const markOf = (marks: DayMarks, kind: DayMarkKind) => (date: Date) =>
  marks[dateKey(date)]?.kind === kind

const filled =
  '[&>button]:bg-primary [&>button]:font-bold [&>button]:text-primary-fg [&>button]:hover:bg-primary-hover'

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

/**
 * Month calendar of Turnora (DEC-050), on react-day-picker (the library behind shadcn/ui's
 * Calendar) with the colours of the dropdowns: chosen day filled with the primary colour,
 * today ringed, hover grey, a period in the soft primary. Used by the pop-up DateField and,
 * larger, by the booking page, where the tokens are the business's own.
 */
export function MonthCalendar({
  selected,
  onSelect,
  month,
  onMonthChange,
  defaultMonth,
  startMonth,
  endMonth,
  disabled,
  band,
  bandEndsFilled = false,
  size = 'md',
  autoFocus,
  today = new Date(),
  marks = NO_MARKS,
}: MonthCalendarProps) {
  const navButton =
    'flex items-center justify-center rounded-control text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus disabled:opacity-30 disabled:hover:bg-transparent [&_svg]:size-4 [&_svg]:fill-current'
  const navSize = size === 'lg' ? 'size-11' : 'size-9'

  return (
    <DayPicker
      mode="single"
      required
      locale={it}
      weekStartsOn={1}
      selected={selected}
      onSelect={onSelect}
      month={month}
      onMonthChange={onMonthChange}
      defaultMonth={defaultMonth ?? selected}
      startMonth={startMonth}
      endMonth={endMonth}
      disabled={disabled}
      showOutsideDays={false}
      autoFocus={autoFocus}
      today={today}
      labels={{
        // "martedì 24 dicembre 2026, chiuso · Natale": the mark is read after the date.
        labelDayButton: (date, modifiers, options, dateLib) => {
          const base = it.labels?.labelDayButton
          const label =
            typeof base === 'function' ? base(date, modifiers, options, dateLib) : longDay(date)
          const mark = marks[dateKey(date)]
          return mark ? `${label}, ${mark.label}` : label
        },
      }}
      modifiers={{
        closed: markOf(marks, 'closed'),
        full: markOf(marks, 'full'),
        absent: markOf(marks, 'absent'),
        // Today keeps its ring only while it is not the chosen day (filled wins).
        todayRing: (date: Date) => sameDay(date, today) && !(selected && sameDay(date, selected)),
        band: band ? { from: band.from, to: band.to } : [],
        bandStart: band ? band.from : [],
        bandEnd: band ? band.to : [],
      }}
      modifiersClassNames={{
        todayRing:
          '[&>button]:font-bold [&>button]:text-primary-text [&>button]:ring-2 [&>button]:ring-primary [&>button]:ring-inset',
        band: 'bg-primary-soft first:rounded-l-control last:rounded-r-control',
        bandStart: `rounded-l-control ${bandEndsFilled ? filled : ''}`,
        bandEnd: `rounded-r-control ${bandEndsFilled ? filled : ''}`,
        // Crossed out, not dimmed: an enabled day must keep its contrast (axe).
        closed: '[&>button]:font-normal [&>button]:text-muted [&>button]:line-through',
        // A dot under the number, white on the chosen day.
        full: "[&>button]:relative [&>button]:after:absolute [&>button]:after:bottom-1 [&>button]:after:left-1/2 [&>button]:after:size-1.5 [&>button]:after:-translate-x-1/2 [&>button]:after:rounded-pill [&>button]:after:bg-warning [&>button]:after:content-[''] [&[data-selected]>button]:after:bg-primary-fg",
        absent: 'bg-warning-soft first:rounded-l-control last:rounded-r-control',
      }}
      classNames={{
        root: 'w-full',
        months: 'relative',
        month: 'flex flex-col gap-2',
        month_caption: `flex items-center px-1.5 ${size === 'lg' ? 'h-11' : 'h-9'}`,
        caption_label: 'font-semibold capitalize',
        nav: 'absolute top-0 right-0 flex gap-0.5',
        button_previous: `${navButton} ${navSize}`,
        button_next: `${navButton} ${navSize}`,
        // Fixed layout: seven equal columns that shrink with the screen.
        month_grid: 'w-full table-fixed border-collapse',
        weekdays: 'text-xs text-muted',
        weekday: 'pb-1 font-semibold capitalize',
        week: '',
        day: 'p-0 py-px text-center',
        day_button: `mx-auto flex aspect-square w-full items-center justify-center rounded-control text-[15px] font-medium text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus disabled:cursor-not-allowed disabled:font-normal disabled:text-muted disabled:line-through disabled:opacity-50 disabled:hover:bg-transparent ${
          size === 'lg' ? 'max-w-11' : 'max-w-10'
        }`,
        selected: filled,
        today: '',
        disabled: '',
        outside: 'invisible',
      }}
    />
  )
}
