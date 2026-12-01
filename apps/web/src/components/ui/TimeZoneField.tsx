import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { europeanTimeZones } from '@/lib/timeZones'
import { Combobox } from './Combobox'

interface TimeZoneFieldProps {
  label: string
  value: string
  onValueChange: (value: string) => void
  hint?: string
  error?: string
  className?: string
}

/**
 * Time zone picker (DEC-046): European zones by Italian city and country, searchable, with
 * today's UTC offset. The stored value stays the IANA id.
 */
export function TimeZoneField({ value, ...props }: TimeZoneFieldProps) {
  const { t } = useTranslation()
  // The current zone is listed even when it is outside Europe; recomputed only when it changes.
  const items = useMemo(
    () =>
      europeanTimeZones(value).map((zone) => ({
        value: zone.value,
        label: zone.label,
        detail: zone.offset,
        keywords: zone.keywords,
      })),
    [value],
  )
  return (
    <Combobox
      {...props}
      value={value}
      items={items}
      searchPlaceholder={t('timeZone.search')}
      empty={t('timeZone.empty')}
    />
  )
}
