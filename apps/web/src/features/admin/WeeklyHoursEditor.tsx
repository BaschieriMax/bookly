import { Check, Store } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { SaveBar } from '@/components/ui/SaveBar'
import type { WorkingInterval } from '@/types/api'
import { useOpeningHours, useSaveWorkingHours } from './adminApi'
import { adminErrorMessage } from './adminErrors'
import { Panel } from './AdminUi'
import {
  invalidDays,
  toEditable,
  toIntervals,
  weekSignature,
  type EditableInterval,
} from './scheduleModel'
import { WeeklyHoursFields } from './WeeklyHoursFields'

interface WeeklyHoursEditorProps {
  staffId: string
  staffName: string
  initial: WorkingInterval[]
}

/**
 * Weekly working intervals of one staff member, saved as a whole week (PUT). «Usa l'orario di
 * apertura» loads the business opening hours into the editor without saving them (DEC-051):
 * the save bar confirms, «Annulla» goes back.
 */
export function WeeklyHoursEditor({ staffId, staffName, initial }: WeeklyHoursEditorProps) {
  const { t } = useTranslation(['admin', 'common'])
  const save = useSaveWorkingHours(staffId)
  const { data: opening } = useOpeningHours()
  const [intervals, setIntervals] = useState<EditableInterval[]>(() => toEditable(initial))
  // Last saved week: the save bar appears only when the edited week differs from it.
  const [saved, setSaved] = useState<EditableInterval[]>(() => toEditable(initial))
  const [loadedOpening, setLoadedOpening] = useState(false)
  const invalid = invalidDays(intervals)
  const dirty = weekSignature(intervals) !== weekSignature(saved)
  const hasOpening = (opening?.length ?? 0) > 0
  const sameAsOpening = hasOpening && weekSignature(intervals) === weekSignature(opening ?? [])

  const edit = (next: EditableInterval[]) => {
    setIntervals(next)
    setLoadedOpening(false)
  }

  const loadOpening = () => {
    setIntervals(toEditable(opening ?? []))
    setLoadedOpening(true)
  }

  const onSave = async () => {
    try {
      await save.mutateAsync(toIntervals(intervals))
      setSaved(intervals)
      setLoadedOpening(false)
      toast.success(t('schedule.hoursSaved'))
    } catch (error) {
      toast.error(adminErrorMessage(t, error))
    }
  }

  const action = !hasOpening ? undefined : sameAsOpening ? (
    <span className="inline-flex min-h-8 items-center gap-1.5 rounded-pill bg-primary-soft px-3 text-sm font-semibold text-primary-text">
      <Check aria-hidden="true" className="size-4" />
      {t('schedule.sameAsOpening')}
    </span>
  ) : (
    <Button variant="secondary" className="w-full px-3 sm:w-auto" onClick={loadOpening}>
      <Store aria-hidden="true" className="size-4" />
      {t('schedule.useOpening')}
    </Button>
  )

  return (
    <Panel title={t('schedule.weekTitle')} action={action}>
      <WeeklyHoursFields intervals={intervals} onChange={edit} />
      <SaveBar
        visible={dirty || save.isPending}
        message={loadedOpening ? t('schedule.openingLoaded', { name: staffName }) : undefined}
        saveLabel={t('schedule.saveHours')}
        saving={save.isPending}
        saveDisabled={invalid.size > 0}
        onSave={() => void onSave()}
        onDiscard={() => edit(saved)}
      />
    </Panel>
  )
}
