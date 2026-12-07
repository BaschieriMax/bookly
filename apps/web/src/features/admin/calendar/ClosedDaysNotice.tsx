import { CalendarX2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { shortDateOfKey } from '@/lib/format'
import type { CalendarClosure } from '@/types/api'
import type { ClosureKind } from '@/features/tenant/closureNotice'
import { closureOn } from './calendarModel'

/**
 * The business is closed on a day the calendar shows (DEC-054): no online bookings and no free
 * times there. Appointments already booked stay where they are, so the grid stays below.
 */
export function ClosedDaysNotice({
  closures,
  days,
}: {
  closures: readonly CalendarClosure[]
  days: readonly string[]
}) {
  const { t } = useTranslation('admin')
  const shown = closures.filter((c) => days.some((day) => closureOn([c], day)))
  if (shown.length === 0) return null

  const single = days.length === 1
  return (
    <div className="flex flex-col gap-2">
      {shown.map((closure) => {
        const period =
          closure.startDate === closure.endDate
            ? shortDateOfKey(closure.startDate)
            : `${shortDateOfKey(closure.startDate)} – ${shortDateOfKey(closure.endDate)}`
        return (
          <div
            key={closure.startDate}
            role="note"
            className="flex gap-3 rounded-card border border-border bg-subtle p-4"
          >
            <CalendarX2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary-text" />
            <div className="flex flex-col gap-1">
              <span className="font-semibold">
                {t('closures.calendarTitle', {
                  kind: t(`closures.kinds.${closure.kind as ClosureKind}`),
                })}
              </span>
              <span className="text-sm text-muted first-letter:uppercase">
                {[single ? null : period, closure.label].filter(Boolean).join(' · ') || null}
              </span>
              <span className="text-sm text-muted">{t('closures.calendarLead')}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
