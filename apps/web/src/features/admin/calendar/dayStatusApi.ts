import { useQuery } from '@tanstack/react-query'
import type { TFunction } from 'i18next'
import type { DayMarks } from '@/components/ui/dayMarks'
import { apiClient } from '@/services/apiClient'
import { useActiveTenantStore } from '@/stores/activeTenantStore'
import type { DayStatus, DayStatuses } from '@/types/api'
import { calendarKeys } from './calendarApi'

export interface DayStatusQuery {
  /** "YYYY-MM-DD", both inclusive (at most 62 days). */
  from: string
  to: string
  staffId?: string | null
  serviceId?: string | null
  /** The appointment being moved: its own length, and it does not fill its day. */
  ignoreAppointmentId?: string | null
}

/**
 * Free, full and closed days for the date pickers (DEC-056). Under the calendar's key, so a new,
 * moved or cancelled appointment and a new closure refresh it too.
 */
export function useDayStatuses(query: DayStatusQuery, enabled = true) {
  const tenantId = useActiveTenantStore((s) => s.tenantId)
  return useQuery({
    queryKey: [...calendarKeys.all(tenantId), 'days', query] as const,
    queryFn: async () =>
      (
        await apiClient.get<DayStatuses>('/admin/availability/days', {
          params: {
            from: query.from,
            to: query.to,
            staffId: query.staffId ?? undefined,
            serviceId: query.serviceId ?? undefined,
            ignoreAppointmentId: query.ignoreAppointmentId ?? undefined,
          },
        })
      ).data,
    enabled: enabled && tenantId !== null,
    staleTime: 0,
  })
}

/** What a closed day is called: its label ("Natale") or its kind ("Ferie"). */
const closureName = (day: DayStatus, t: TFunction<'admin'>) =>
  day.closureLabel ??
  (day.closureKind ? t(`closures.kinds.${day.closureKind as 'Vacation'}`) : null)

/**
 * Marks of the calendar's date picker and of the day strips: closed (business closure, nobody
 * working, everybody away) and full. `oneStaff` words the days off for a single person.
 */
export function bookingMarks(
  days: readonly DayStatus[] | undefined,
  t: TFunction<'admin'>,
  oneStaff = false,
) {
  const marks: Record<string, { kind: 'closed' | 'full'; label: string }> = {}
  for (const day of days ?? []) {
    const name = closureName(day, t)
    if (day.status === 'Closed') {
      marks[day.date] = {
        kind: 'closed',
        label: name ? t('dayMarks.closedFor', { name }) : t('dayMarks.closed'),
      }
    } else if (day.status === 'Off') {
      marks[day.date] = {
        kind: 'closed',
        label: t(oneStaff ? 'dayMarks.staffOff' : 'dayMarks.nobody'),
      }
    } else if (day.status === 'Absent') {
      marks[day.date] = { kind: 'closed', label: t('dayMarks.absent') }
    } else if (day.status === 'Full') {
      marks[day.date] = { kind: 'full', label: t('dayMarks.full') }
    }
  }
  return marks as DayMarks
}

/**
 * Marks of the absence dates of one staff member: their days off and the business's closures
 * crossed out, the days they are already away on the amber band. Full days do not matter here.
 */
export function absenceMarks(
  days: readonly DayStatus[] | undefined,
  t: TFunction<'admin'>,
): DayMarks {
  const marks: Record<string, { kind: 'closed' | 'absent'; label: string }> = {}
  for (const day of days ?? []) {
    const name = closureName(day, t)
    if (day.status === 'Closed') {
      marks[day.date] = {
        kind: 'closed',
        label: name ? t('dayMarks.absence.closedFor', { name }) : t('dayMarks.absence.closed'),
      }
    } else if (day.status === 'Off') {
      marks[day.date] = { kind: 'closed', label: t('dayMarks.absence.off') }
    } else if (day.status === 'Absent') {
      marks[day.date] = { kind: 'absent', label: t('dayMarks.absence.absent') }
    }
  }
  return marks
}
