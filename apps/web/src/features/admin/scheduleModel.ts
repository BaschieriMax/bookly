import { addDays } from '@/lib/format'
import type { TimeOff, WorkingInterval } from '@/types/api'

/** Monday first, as in Italian calendars. Values are .NET DayOfWeek (0 = Sunday). */
export const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 0] as const

export type WeekDay = (typeof WEEK_DAYS)[number]

export interface EditableInterval {
  key: string
  dayOfWeek: number
  start: string
  end: string
}

let nextKey = 0
export const newKey = () => `interval-${++nextKey}`

/** "09:00:00" → "09:00" (what <input type="time"> uses). */
export const hhmm = (time: string) => time.slice(0, 5)

export function toEditable(intervals: WorkingInterval[]): EditableInterval[] {
  return intervals.map((i) => ({
    key: newKey(),
    dayOfWeek: i.dayOfWeek,
    start: hhmm(i.start),
    end: hhmm(i.end),
  }))
}

/** Back to the API shape, sorted by day (Monday first) and start. */
export function toIntervals(intervals: readonly EditableInterval[]): WorkingInterval[] {
  return WEEK_DAYS.flatMap((day) =>
    intervals
      .filter((i) => i.dayOfWeek === day)
      .sort((a, b) => a.start.localeCompare(b.start))
      .map(({ dayOfWeek, start, end }) => ({ dayOfWeek, start, end })),
  )
}

/** Order-independent fingerprint of a week, to compare two weeks (saved vs edited, staff vs opening hours). */
export function weekSignature(
  intervals: readonly { dayOfWeek: number; start: string; end: string }[],
): string {
  return intervals
    .map((i) => `${i.dayOfWeek} ${hhmm(i.start)}-${hhmm(i.end)}`)
    .sort()
    .join('|')
}

/** "09:00–13:00 · 14:30–19:00" for the intervals of one day, in order; '' when closed. */
export function dayRanges(
  intervals: readonly { dayOfWeek: number; start: string; end: string }[],
  day: number,
): string {
  return intervals
    .filter((i) => i.dayOfWeek === day)
    .map((i) => `${hhmm(i.start)}–${hhmm(i.end)}`)
    .sort()
    .join(' · ')
}

export interface WeekGroup {
  /** First and last day of a run of consecutive days (Monday first) with the same hours. */
  from: WeekDay
  to: WeekDay
  /** '' when closed. */
  ranges: string
}

/**
 * The week in runs of consecutive days with the same hours, Monday first:
 * "Lun – Ven 09:00–13:00 · 14:30–19:00", "Sab 09:00–13:00", "Dom" closed.
 */
export function weekGroups(
  intervals: readonly { dayOfWeek: number; start: string; end: string }[],
): WeekGroup[] {
  const groups: WeekGroup[] = []
  for (const day of WEEK_DAYS) {
    const ranges = dayRanges(intervals, day)
    const last = groups.at(-1)
    if (last && last.ranges === ranges) last.to = day
    else groups.push({ from: day, to: day, ranges })
  }
  return groups
}

/** Days preselected by "Copia su…": every other day except Sunday, the usual day off. */
export function defaultCopyTargets(from: WeekDay): Set<WeekDay> {
  return new Set(WEEK_DAYS.filter((day) => day !== from && day !== 0))
}

/** Replaces the intervals of the target days with copies of those of `from`. */
export function copyDay(
  intervals: readonly EditableInterval[],
  from: number,
  targets: ReadonlySet<number>,
): EditableInterval[] {
  const source = intervals.filter((i) => i.dayOfWeek === from)
  const kept = intervals.filter((i) => !targets.has(i.dayOfWeek) || i.dayOfWeek === from)
  const copies = [...targets]
    .filter((day) => day !== from)
    .flatMap((day) => source.map((i) => ({ ...i, key: newKey(), dayOfWeek: day })))
  return [...kept, ...copies]
}

/** Days whose intervals are invalid: empty times, end not after start, or overlapping. */
export function invalidDays(intervals: EditableInterval[]): Set<number> {
  const invalid = new Set<number>()
  for (const day of WEEK_DAYS) {
    const sorted = intervals
      .filter((i) => i.dayOfWeek === day)
      .sort((a, b) => a.start.localeCompare(b.start))
    sorted.forEach((interval, index) => {
      const previous = sorted[index - 1]
      if (
        !interval.start ||
        !interval.end ||
        interval.end <= interval.start ||
        (previous && previous.end > interval.start)
      ) {
        invalid.add(day)
      }
    })
  }
  return invalid
}

export interface TimeOffPeriod {
  wholeDays: boolean
  startDate: string
  endDate: string
  startTime: string
  endTime: string
}

/**
 * Reads a time off returned by the API (instants with the tenant offset, so the wall-clock
 * fields are already local). Whole days end at 00:00 of the following day.
 */
export function periodOf(timeOff: TimeOff): TimeOffPeriod {
  const startDate = timeOff.start.slice(0, 10)
  const startTime = timeOff.start.slice(11, 16)
  const endDate = timeOff.end.slice(0, 10)
  const endTime = timeOff.end.slice(11, 16)
  const wholeDays = startTime === '00:00' && endTime === '00:00'
  return {
    wholeDays,
    startDate,
    endDate: wholeDays ? addDays(endDate, -1) : endDate,
    startTime,
    endTime,
  }
}
