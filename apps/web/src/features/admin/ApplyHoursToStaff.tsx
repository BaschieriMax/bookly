import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckboxField } from '@/components/ui/CheckboxField'
import type { AdminStaff } from '@/types/api'

interface ApplyHoursToStaffProps {
  staff: AdminStaff[]
  selected: ReadonlySet<string>
  onChange: (selected: Set<string>) => void
}

/**
 * «Applica anche agli operatori» (DEC-053): shown under the opening hours while they have unsaved
 * changes. The ticked staff members get a copy of the new week in the same save, replacing their
 * own weekly hours. Nobody is ticked by default, because their hours may differ on purpose.
 */
export function ApplyHoursToStaff({ staff, selected, onChange }: ApplyHoursToStaffProps) {
  const { t } = useTranslation('admin')
  const hintId = useId()
  const all = selected.size === staff.length

  const toggle = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    onChange(next)
  }

  return (
    <fieldset
      aria-describedby={hintId}
      className="flex min-w-0 animate-fade-in flex-col rounded-card border border-border bg-bg px-4 pt-3 pb-2"
    >
      <legend className="float-left w-full font-semibold">{t('settings.applyTo.legend')}</legend>
      <p id={hintId} className="text-sm text-muted">
        {t('settings.applyTo.hint')}
      </p>
      {staff.length > 1 && (
        <CheckboxField
          label={t('settings.applyTo.all')}
          className="border-b border-border"
          checked={all}
          ref={(input) => {
            if (input) input.indeterminate = selected.size > 0 && !all
          }}
          onChange={() => onChange(all ? new Set() : new Set(staff.map((s) => s.id)))}
        />
      )}
      {staff.map((member) => (
        <CheckboxField
          key={member.id}
          label={member.displayName}
          description={member.isActive ? undefined : t('settings.applyTo.inactive')}
          checked={selected.has(member.id)}
          onChange={() => toggle(member.id)}
        />
      ))}
    </fieldset>
  )
}
