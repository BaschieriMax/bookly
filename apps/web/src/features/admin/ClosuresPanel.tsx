import { CalendarX2, Plus, Sun, Trash2 } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { DateField } from '@/components/ui/DateField'
import { Dialog } from '@/components/ui/Dialog'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { TextField } from '@/components/ui/TextField'
import { longDayOfKey, rangeOfKeys, type ClosureKind } from '@/features/tenant/closureNotice'
import { dateKey, shortDateOfKey } from '@/lib/format'
import type { Closure } from '@/types/api'
import { daysBetween } from './calendar/calendarModel'
import { useAddClosure, useClosures, useDeleteClosure } from './closuresApi'
import { adminErrorMessage } from './adminErrors'
import { EmptyState, Panel, QueryState } from './AdminUi'

const KINDS: readonly ClosureKind[] = ['Vacation', 'Holiday', 'Other']
const LABEL_MAX = 60

/** "Chiuso per ferie dal 10 al 23 agosto": the same words as the public page (DEC-054). */
function usePublicTitle() {
  const { t } = useTranslation('booking')
  return (kind: ClosureKind, from: string, to: string) =>
    from === to
      ? t(`closure.upcomingDay${kind}`, { day: longDayOfKey(from) })
      : t(`closure.upcoming${kind}`, { range: rangeOfKeys(from, to) })
}

function AddClosureDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common'])
  const add = useAddClosure()
  const publicTitle = usePublicTitle()
  const today = dateKey(new Date())
  const [kind, setKind] = useState<ClosureKind>('Vacation')
  const [startDate, setStartDate] = useState(today)
  const [endDate, setEndDate] = useState(today)
  const [label, setLabel] = useState('')
  const formId = 'closure-form'

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    try {
      const created = await add.mutateAsync({
        startDate,
        endDate,
        kind,
        label: label.trim() || null,
      })
      toast.success(t('closures.added'))
      if (created.conflictingAppointments > 0) {
        toast(t('closures.conflicts', { count: created.conflictingAppointments }), {
          icon: '⚠️',
          duration: 8000,
        })
      }
      onClose()
    } catch (error) {
      toast.error(adminErrorMessage(t, error))
    }
  }

  const preview = publicTitle(kind, startDate, endDate)
  const trimmed = label.trim()

  return (
    <Dialog
      open
      title={t('closures.newTitle')}
      closeLabel={t('actions.close')}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('actions.cancel')}
          </Button>
          <Button type="submit" form={formId} loading={add.isPending}>
            {t('closures.add')}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">{t('closures.kindLabel')}</span>
          <SegmentedControl
            label={t('closures.kindLabel')}
            value={kind}
            fullWidth
            onChange={setKind}
            options={KINDS.map((value) => ({ value, label: t(`closures.kinds.${value}`) }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <DateField
            label={t('schedule.startDate')}
            value={startDate}
            today={today}
            min={today}
            onValueChange={(value) => {
              setStartDate(value)
              // A closure ends on or after its first day.
              if (endDate < value) setEndDate(value)
            }}
          />
          <DateField
            label={t('schedule.endDate')}
            value={endDate}
            today={today}
            min={startDate}
            band={{ from: startDate, to: endDate }}
            footerNote={t('schedule.dayCount', { count: daysBetween(startDate, endDate).length })}
            onValueChange={setEndDate}
          />
        </div>
        <TextField
          label={t('closures.label')}
          hint={t('closures.labelHint')}
          maxLength={LABEL_MAX}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <div className="flex flex-col gap-1 rounded-card bg-primary-soft p-3">
          <span className="text-xs font-semibold tracking-wide text-primary-text uppercase">
            {t('closures.preview')}
          </span>
          <span className="font-semibold">{preview}</span>
          {trimmed && <span className="text-sm text-muted">{trimmed}</span>}
        </div>
      </form>
    </Dialog>
  )
}

function periodOf(closure: Closure) {
  return closure.startDate === closure.endDate
    ? shortDateOfKey(closure.startDate)
    : `${shortDateOfKey(closure.startDate)} – ${shortDateOfKey(closure.endDate)}`
}

/** Closures of the whole business, for the owner (DEC-054): list, add and delete. */
export function ClosuresPanel() {
  const { t } = useTranslation(['admin', 'common'])
  const { data: items, isPending, error } = useClosures()
  const remove = useDeleteClosure()
  const [adding, setAdding] = useState(false)

  const onDelete = async (id: string) => {
    try {
      await remove.mutateAsync(id)
      toast.success(t('deleted'))
    } catch (error) {
      toast.error(adminErrorMessage(t, error))
    }
  }

  return (
    <Panel title={t('closures.title')}>
      <p className="-mt-2 text-muted">{t('closures.lead')}</p>
      <QueryState isPending={isPending} error={error}>
        {items?.length === 0 && <EmptyState>{t('closures.empty')}</EmptyState>}
        <ul className="flex animate-stagger flex-col gap-2">
          {items?.map((item) => {
            const period = periodOf(item)
            const kind = item.kind as ClosureKind
            const Icon = kind === 'Vacation' ? Sun : CalendarX2
            return (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-control border border-border p-3"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-primary-soft text-primary-text">
                  <Icon aria-hidden="true" className="size-[18px]" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium first-letter:uppercase">{period}</span>
                  <span className="text-sm text-muted">
                    {[t(`closures.kinds.${kind}`), item.label].filter(Boolean).join(' · ')}
                  </span>
                </div>
                <Button
                  variant="ghostDanger"
                  className="px-3"
                  onClick={() => void onDelete(item.id)}
                  aria-label={t('closures.delete', { period })}
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                </Button>
              </li>
            )
          })}
        </ul>
      </QueryState>
      <Button variant="secondary" className="self-start" onClick={() => setAdding(true)}>
        <Plus aria-hidden="true" className="size-4" />
        {t('closures.add')}
      </Button>
      {adding && <AddClosureDialog onClose={() => setAdding(false)} />}
    </Panel>
  )
}
