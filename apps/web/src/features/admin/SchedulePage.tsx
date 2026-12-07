import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PageSpinner } from '@/components/ui/PageSpinner'
import { Select } from '@/components/ui/Select'
import { initials } from '@/lib/initials'
import { useAdminStaff, useOpeningHours, useWorkingHours } from './adminApi'
import { AdminPageHeader, EmptyState, QueryState } from './AdminUi'
import { ClosuresPanel } from './ClosuresPanel'
import { TimeOffPanel } from './TimeOffPanel'
import { useActiveMembership } from './useAdminRole'
import { WeeklyHoursEditor } from './WeeklyHoursEditor'

function StaffSchedule({ staffId, staffName }: { staffId: string; staffName: string }) {
  const { data: hours, isPending, error } = useWorkingHours(staffId)
  return (
    <QueryState isPending={isPending} error={error}>
      {/* Keyed by staff: switching operator resets the local editing state. */}
      {hours && (
        <WeeklyHoursEditor key={staffId} staffId={staffId} staffName={staffName} initial={hours} />
      )}
    </QueryState>
  )
}

/** Weekly hours and time off. The owner manages everyone; staff only themselves. */
export default function SchedulePage() {
  const { t } = useTranslation('admin')
  const { isOwner } = useActiveMembership()
  const { data: staff, isPending, error } = useAdminStaff()
  const [selected, setSelected] = useState<string | null>(null)

  const editable = (staff ?? []).filter((s) => isOwner || s.isMe)
  const staffId = editable.some((s) => s.id === selected) ? selected : (editable[0]?.id ?? null)
  const staffName = editable.find((s) => s.id === staffId)?.displayName ?? ''
  // Loaded with the page, so «Usa l'orario di apertura» is there as soon as the hours are.
  useOpeningHours()

  return (
    <section className="flex flex-col gap-6">
      <AdminPageHeader title={t('schedule.title')} lead={t('schedule.lead')} />
      {/* The whole business, before the single staff member (DEC-054). */}
      {isOwner && <ClosuresPanel />}
      <QueryState isPending={isPending} error={error}>
        {editable.length === 0 && <EmptyState>{t('schedule.noStaff')}</EmptyState>}
        {editable.length > 1 && (
          <Select
            label={t('schedule.staffLabel')}
            className="max-w-sm"
            value={staffId ?? ''}
            onValueChange={setSelected}
            items={editable.map((s) => ({
              value: s.id,
              label: s.displayName,
              avatar: initials(s.displayName),
              detail: s.isActive ? undefined : t('schedule.inactive'),
            }))}
          />
        )}
        {staffId ? (
          <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:items-start">
            <StaffSchedule staffId={staffId} staffName={staffName} />
            <TimeOffPanel key={staffId} staffId={staffId} />
          </div>
        ) : (
          isPending && <PageSpinner />
        )}
      </QueryState>
    </section>
  )
}
