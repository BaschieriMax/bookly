import { lazy, Suspense } from 'react'
import type { MonthCalendarProps } from './MonthCalendar'

const MonthCalendar = lazy(() =>
  import('./MonthCalendar').then((module) => ({ default: module.MonthCalendar })),
)

/**
 * The month calendar loaded only when a date pop-up opens (DEC-050): react-day-picker and its
 * locale stay out of the pages that only show a date field.
 */
export function LazyMonthCalendar(props: MonthCalendarProps) {
  return (
    <Suspense fallback={<div aria-hidden="true" className="h-72 skeleton rounded-control" />}>
      <MonthCalendar {...props} />
    </Suspense>
  )
}
