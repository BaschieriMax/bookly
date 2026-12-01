import * as Popover from '@radix-ui/react-popover'
import { Copy, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { CheckboxField } from '@/components/ui/CheckboxField'
import { fieldClass } from '@/components/ui/fieldStyles'
import { usePortalContainer } from '@/components/ui/portalContainer'
import {
  copyDay,
  dayRanges,
  defaultCopyTargets,
  invalidDays,
  newKey,
  WEEK_DAYS,
  type EditableInterval,
  type WeekDay,
} from './scheduleModel'

interface CopyDayButtonProps {
  day: WeekDay
  intervals: EditableInterval[]
  onChange: (intervals: EditableInterval[]) => void
}

/** «Copia»: copies the intervals of one day onto the days the owner ticks (miglioramento 20). */
function CopyDayButton({ day, intervals, onChange }: CopyDayButtonProps) {
  const { t } = useTranslation('admin')
  const container = usePortalContainer()
  const [open, setOpen] = useState(false)
  const [targets, setTargets] = useState<Set<WeekDay>>(() => defaultCopyTargets(day))
  const dayName = t(`schedule.days.${day}`)
  const title = t('schedule.copyTitle', { day: dayName.toLowerCase() })
  const others = WEEK_DAYS.filter((d) => d !== day)
  const all = targets.size === others.length

  const onOpenChange = (next: boolean) => {
    if (next) setTargets(defaultCopyTargets(day))
    setOpen(next)
  }

  const toggle = (target: WeekDay) =>
    setTargets((current) => {
      const next = new Set(current)
      if (next.has(target)) next.delete(target)
      else next.add(target)
      return next
    })

  const apply = () => {
    onChange(copyDay(intervals, day, targets))
    setOpen(false)
  }

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <Button variant="ghost" className="px-2 text-sm" aria-label={title}>
          <Copy aria-hidden="true" className="size-4" />
          {t('schedule.copy')}
        </Button>
      </Popover.Trigger>
      <Popover.Portal container={container}>
        <Popover.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          aria-label={title}
          className="z-[60] flex max-h-[var(--radix-popover-content-available-height)] w-[min(20rem,calc(100vw-1.5rem))] animate-pop-in flex-col gap-3 overflow-y-auto rounded-card border border-border bg-surface p-4 shadow-xl"
        >
          <div className="flex flex-col">
            <p className="font-semibold">{title}</p>
            <p className="text-sm text-muted">{dayRanges(intervals, day)}</p>
          </div>
          <fieldset className="flex min-w-0 flex-col">
            <legend className="sr-only">{t('schedule.copyTargets')}</legend>
            <CheckboxField
              label={t('schedule.copyAll')}
              className="border-b border-border"
              checked={all}
              ref={(input) => {
                if (input) input.indeterminate = targets.size > 0 && !all
              }}
              onChange={() => setTargets(all ? new Set() : new Set(others))}
            />
            {others.map((target) => (
              <CheckboxField
                key={target}
                label={t(`schedule.days.${target}`)}
                description={dayRanges(intervals, target) || t('schedule.closedShort')}
                checked={targets.has(target)}
                onChange={() => toggle(target)}
              />
            ))}
          </fieldset>
          <p className="text-sm text-muted">{t('schedule.copyReplaces')}</p>
          <Button disabled={targets.size === 0} onClick={apply}>
            {t('schedule.copySubmit', { count: targets.size })}
          </Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

interface WeeklyHoursFieldsProps {
  intervals: EditableInterval[]
  onChange: (intervals: EditableInterval[]) => void
}

/**
 * The seven days of a week with their intervals, controlled by the parent: used for a staff
 * member's hours (Orari e assenze) and for the business opening hours (Impostazioni, DEC-051).
 * On phones the actions sit beside the day name and the intervals below; from 640 px day,
 * intervals and actions are three columns.
 */
export function WeeklyHoursFields({ intervals, onChange }: WeeklyHoursFieldsProps) {
  const { t } = useTranslation(['admin', 'common'])
  const invalid = invalidDays(intervals)

  const update = (key: string, patch: Partial<EditableInterval>) =>
    onChange(intervals.map((i) => (i.key === key ? { ...i, ...patch } : i)))

  const add = (dayOfWeek: number) => {
    const last = intervals.filter((i) => i.dayOfWeek === dayOfWeek).at(-1)
    const start = last ? last.end : '09:00'
    const end = last ? (last.end < '18:00' ? '19:00' : '23:59') : '13:00'
    onChange([...intervals, { key: newKey(), dayOfWeek, start, end }])
  }

  const remove = (key: string) => onChange(intervals.filter((i) => i.key !== key))

  return (
    <ul className="flex flex-col divide-y divide-border">
      {WEEK_DAYS.map((day) => {
        const dayName = t(`schedule.days.${day}`)
        const dayIntervals = intervals.filter((i) => i.dayOfWeek === day)
        const dayInvalid = invalid.has(day)
        return (
          <li
            key={day}
            className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-2 py-3 sm:grid-cols-[8rem_minmax(0,1fr)_auto] sm:gap-x-4"
          >
            <h3 className="self-center font-semibold sm:col-start-1 sm:row-start-1 sm:self-start sm:pt-2.5">
              {dayName}
            </h3>
            <div className="flex items-center gap-1 sm:col-start-3 sm:row-start-1 sm:self-start">
              <Button
                variant="ghost"
                className="px-2 text-sm"
                onClick={() => add(day)}
                aria-label={`${t('schedule.addInterval')} ${dayName}`}
              >
                <Plus aria-hidden="true" className="size-4" />
                {t('schedule.addShort')}
              </Button>
              {dayIntervals.length > 0 && !dayInvalid && (
                <CopyDayButton day={day} intervals={intervals} onChange={onChange} />
              )}
            </div>
            <div className="col-span-2 flex min-w-0 flex-col gap-2 sm:col-span-1 sm:col-start-2 sm:row-start-1">
              {dayIntervals.length === 0 && (
                <p className="text-muted sm:pt-2.5">{t('schedule.closed')}</p>
              )}
              {dayIntervals.map((interval) => (
                <div key={interval.key} className="flex max-w-md items-center gap-2">
                  <input
                    type="time"
                    aria-label={`${dayName} ${t('schedule.from')}`}
                    aria-invalid={dayInvalid || undefined}
                    value={interval.start}
                    onChange={(e) => update(interval.key, { start: e.target.value })}
                    className={`min-h-11 w-full min-w-0 px-2 ${fieldClass(dayInvalid)}`}
                  />
                  <span aria-hidden="true" className="text-muted">
                    –
                  </span>
                  <input
                    type="time"
                    aria-label={`${dayName} ${t('schedule.to')}`}
                    aria-invalid={dayInvalid || undefined}
                    value={interval.end}
                    onChange={(e) => update(interval.key, { end: e.target.value })}
                    className={`min-h-11 w-full min-w-0 px-2 ${fieldClass(dayInvalid)}`}
                  />
                  <Button
                    variant="ghostDanger"
                    className="shrink-0 px-3"
                    onClick={() => remove(interval.key)}
                    aria-label={t('schedule.removeInterval', {
                      day: dayName,
                      start: interval.start,
                      end: interval.end,
                    })}
                  >
                    <X aria-hidden="true" className="size-4" />
                  </Button>
                </div>
              ))}
              {dayInvalid && (
                <p role="alert" className="text-sm text-danger">
                  {t('schedule.invalidDay')}
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
