import { CalendarX2, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { closureNotice, longDayOfKey, rangeOfKeys } from './closureNotice'
import { useClosures } from './tenantApi'

/**
 * "Chiuso per ferie fino a domenica 23 agosto" on the public page and in the booking flow
 * (DEC-054). Nothing while loading or when no closure is coming.
 */
export function ClosureNotice({ slug, className = '' }: { slug: string; className?: string }) {
  const { t } = useTranslation('booking')
  const { data } = useClosures(slug)
  const notice = closureNotice(data)
  if (!notice || !data) return null

  const lead = (text: string) => (notice.label ? `${notice.label}. ${text}` : text)

  if (notice.state === 'closed') {
    const title =
      notice.until === data.today
        ? t(`closure.closedToday${notice.kind}`)
        : t(`closure.closed${notice.kind}`, { until: longDayOfKey(notice.until) })
    return (
      <section
        role="status"
        aria-labelledby="closure-title"
        className={`flex gap-3 rounded-card border border-primary/40 bg-primary-soft p-4 text-ink ${className}`}
      >
        <Sun aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary-text" />
        <div className="flex flex-col gap-1">
          <h2 id="closure-title" className="text-[17px] font-bold">
            {title}
          </h2>
          <p className="text-sm">
            {lead(t('closure.reopens', { day: longDayOfKey(notice.reopens) }))}
          </p>
        </div>
      </section>
    )
  }

  const oneDay = notice.from === notice.to
  const title = oneDay
    ? t(`closure.upcomingDay${notice.kind}`, { day: longDayOfKey(notice.from) })
    : t(`closure.upcoming${notice.kind}`, { range: rangeOfKeys(notice.from, notice.to) })
  return (
    <section
      role="note"
      aria-labelledby="closure-title"
      className={`flex gap-3 rounded-card border border-border bg-subtle p-4 ${className}`}
    >
      <CalendarX2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary-text" />
      <div className="flex flex-col gap-1">
        <h2 id="closure-title" className="font-bold">
          {title}
        </h2>
        <p className="text-sm text-muted">
          {lead(t(oneDay ? 'closure.upcomingDayLead' : 'closure.upcomingLead'))}
        </p>
      </div>
    </section>
  )
}
