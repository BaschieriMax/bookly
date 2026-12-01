import type { TFunction } from 'i18next'
import type { SelectItem } from '@/components/ui/Select'
import { fromDateKey, weekdayShortOfKey } from '@/lib/format'
import { initials } from '@/lib/initials'
import { toTime } from './newAppointmentModel'

/**
 * Staff members as dropdown items (DEC-050), each with its first free time on the day shown
 * ("Primo orario libero 10:45") or that it has none; no detail while the day is loading.
 */
export function staffItems(
  t: TFunction<'admin'>,
  members: readonly { id: string; displayName: string }[],
  slotsOf: (staffId: string) => readonly number[] | null,
  date: string,
): SelectItem[] {
  return members.map((member) => {
    const slots = slotsOf(member.id)
    return {
      value: member.id,
      label: member.displayName,
      avatar: initials(member.displayName),
      detail:
        slots === null
          ? undefined
          : slots.length > 0
            ? t('calendar.picker.firstFree', { time: toTime(slots[0]!) })
            : t('calendar.picker.noFree', {
                day: `${weekdayShortOfKey(date)} ${fromDateKey(date).getDate()}`,
              }),
    }
  })
}
