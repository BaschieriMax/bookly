import { zodResolver } from '@hookform/resolvers/zod'
import { ExternalLink } from 'lucide-react'
import { useId, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { z } from 'zod'
import { CheckboxField } from '@/components/ui/CheckboxField'
import { SaveBar } from '@/components/ui/SaveBar'
import { Select } from '@/components/ui/Select'
import { TextField } from '@/components/ui/TextField'
import { TimeZoneField } from '@/components/ui/TimeZoneField'
import type { AdminStaff, TenantSettings, WorkingInterval } from '@/types/api'
import { ApplyHoursToStaff } from './ApplyHoursToStaff'
import {
  useAdminStaff,
  useOpeningHours,
  useSaveOpeningHours,
  useSaveTenantSettings,
  useTenantSettings,
} from './adminApi'
import { adminErrorMessage } from './adminErrors'
import { AdminPageHeader, Panel, QueryState } from './AdminUi'
import { intField, optionalText, requiredText, validationMessage } from './formHelpers'
import {
  invalidDays,
  toEditable,
  toIntervals,
  weekSignature,
  type EditableInterval,
} from './scheduleModel'
import { WeeklyHoursFields } from './WeeklyHoursFields'
import { tenantPath } from '@/app/paths'
import { NewTabHint } from '@/components/ui/NewTabHint'

const SLOT_INTERVALS = [5, 10, 15, 20, 30, 45, 60, 90, 120] as const

const schema = z.object({
  name: requiredText(120),
  phone: optionalText(30).regex(/^([+\d][\d\s./-]{5,29})?$/, { error: 'phone' }),
  address: optionalText(200),
  timeZone: z.string().min(1, { error: 'required' }),
  cancellationWindowHours: intField(0, 168),
  slotIntervalMinutes: intField(5, 120),
  minNoticeMinutes: intField(0, 10_080),
  bookingHorizonDays: intField(1, 365),
  notifyOnOnlineBooking: z.boolean(),
  notifyOnCustomerCancellation: z.boolean(),
})

type FormValues = z.infer<typeof schema>

interface SettingsFormProps {
  settings: TenantSettings
  openingHours: WorkingInterval[]
  /** Staff the new opening hours can be applied to (DEC-053); empty while loading or on error. */
  staff: AdminStaff[]
}

function SettingsForm({ settings, openingHours, staff }: SettingsFormProps) {
  const { t } = useTranslation(['admin', 'common'])
  const save = useSaveTenantSettings()
  const saveHours = useSaveOpeningHours()
  // Opening hours (DEC-051) are saved by the same bar as the other settings, with their own request.
  const [hours, setHours] = useState<EditableInterval[]>(() => toEditable(openingHours))
  const [savedHours, setSavedHours] = useState<EditableInterval[]>(() => toEditable(openingHours))
  const hoursDirty = weekSignature(hours) !== weekSignature(savedHours)
  const [applyTo, setApplyTo] = useState<Set<string>>(() => new Set())
  // Ticks count only while the opening hours have changed: undoing the change hides the list.
  const applyToIds = hoursDirty ? staff.filter((s) => applyTo.has(s.id)).map((s) => s.id) : []
  const hoursInvalid = invalidDays(hours).size > 0
  const saving = save.isPending || saveHours.isPending
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { ...settings, phone: settings.phone ?? '', address: settings.address ?? '' },
  })
  const message = (key: string | undefined) => validationMessage(t, key)
  const notificationsHintId = useId()

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (isDirty) {
        const saved = await save.mutateAsync({
          ...values,
          phone: values.phone || null,
          address: values.address || null,
        })
        reset({ ...saved, phone: saved.phone ?? '', address: saved.address ?? '' })
      }
      if (hoursDirty) {
        await saveHours.mutateAsync({ intervals: toIntervals(hours), applyToStaffIds: applyToIds })
        setSavedHours(hours)
        setApplyTo(new Set())
      }
      toast.success(
        applyToIds.length > 0
          ? t('settings.applyTo.saved', { count: applyToIds.length })
          : t('saved'),
      )
    } catch (error) {
      toast.error(adminErrorMessage(t, error))
    }
  })

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      <Panel title={t('settings.business')}>
        <TextField
          label={t('settings.fields.name')}
          error={message(errors.name?.message)}
          {...register('name')}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            type="tel"
            autoComplete="tel"
            label={t('settings.fields.phone')}
            error={message(errors.phone?.message)}
            {...register('phone')}
          />
          <Controller
            control={control}
            name="timeZone"
            render={({ field }) => (
              <TimeZoneField
                label={t('settings.fields.timeZone')}
                value={field.value}
                onValueChange={field.onChange}
              />
            )}
          />
        </div>
        <TextField
          autoComplete="street-address"
          label={t('settings.fields.address')}
          error={message(errors.address?.message)}
          {...register('address')}
        />
      </Panel>

      <Panel title={t('settings.openingHours')}>
        <p className="-mt-2 text-sm text-muted">{t('settings.openingHoursHint')}</p>
        <WeeklyHoursFields intervals={hours} onChange={setHours} />
        {hoursDirty && staff.length > 0 && (
          <ApplyHoursToStaff staff={staff} selected={applyTo} onChange={setApplyTo} />
        )}
      </Panel>

      <Panel title={t('settings.rules')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            type="number"
            inputMode="numeric"
            label={t('settings.fields.cancellationWindowHours')}
            hint={t('settings.fields.cancellationWindowHint')}
            error={message(errors.cancellationWindowHours?.message)}
            {...register('cancellationWindowHours', { valueAsNumber: true })}
          />
          <Controller
            control={control}
            name="slotIntervalMinutes"
            render={({ field }) => (
              <Select
                label={t('settings.fields.slotIntervalMinutes')}
                value={String(field.value)}
                onValueChange={(value) => field.onChange(Number(value))}
                items={SLOT_INTERVALS.map((m) => ({
                  value: String(m),
                  label: t('settings.minutes', { count: m }),
                }))}
              />
            )}
          />
          <TextField
            type="number"
            inputMode="numeric"
            label={t('settings.fields.minNoticeMinutes')}
            hint={t('settings.fields.minNoticeHint')}
            error={message(errors.minNoticeMinutes?.message)}
            {...register('minNoticeMinutes', { valueAsNumber: true })}
          />
          <TextField
            type="number"
            inputMode="numeric"
            label={t('settings.fields.bookingHorizonDays')}
            error={message(errors.bookingHorizonDays?.message)}
            {...register('bookingHorizonDays', { valueAsNumber: true })}
          />
        </div>
      </Panel>

      <Panel title={t('settings.notifications')}>
        <p id={notificationsHintId} className="-mt-2 text-sm text-muted">
          {t('settings.notificationsHint')}
        </p>
        <fieldset aria-describedby={notificationsHintId} className="flex min-w-0 flex-col gap-1">
          <legend className="sr-only">{t('settings.notificationsLegend')}</legend>
          <CheckboxField
            label={t('settings.fields.notifyOnOnlineBooking')}
            description={t('settings.fields.notifyOnOnlineBookingHint')}
            {...register('notifyOnOnlineBooking')}
          />
          <CheckboxField
            label={t('settings.fields.notifyOnCustomerCancellation')}
            description={t('settings.fields.notifyOnCustomerCancellationHint')}
            {...register('notifyOnCustomerCancellation')}
          />
        </fieldset>
      </Panel>

      <SaveBar
        visible={isDirty || hoursDirty || saving}
        saveLabel={applyToIds.length > 0 ? t('settings.applyTo.save') : t('actions.saveChanges')}
        message={
          applyToIds.length > 0
            ? t('settings.applyTo.pending', { count: applyToIds.length })
            : undefined
        }
        saving={saving}
        saveDisabled={hoursInvalid}
        onDiscard={() => {
          reset()
          setHours(savedHours)
          setApplyTo(new Set())
        }}
      />
    </form>
  )
}

export default function SettingsPage() {
  const { t } = useTranslation(['admin', 'common'])
  const { data: settings, isPending, error } = useTenantSettings()
  const opening = useOpeningHours()
  // Not awaited: without the staff list the page still works, only the ticks are missing.
  const { data: staff = [] } = useAdminStaff()

  return (
    <section className="flex flex-col gap-6">
      <AdminPageHeader
        title={t('settings.title')}
        lead={t('settings.lead')}
        action={
          settings && (
            <Link
              to={tenantPath(settings.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary-text underline-offset-4 hover:underline"
            >
              {t('settings.publicLink')}
              <ExternalLink aria-hidden="true" className="size-4" />
              <NewTabHint />
            </Link>
          )
        }
      />
      <QueryState isPending={isPending || opening.isPending} error={error ?? opening.error}>
        {settings && opening.data && (
          <SettingsForm settings={settings} openingHours={opening.data} staff={staff} />
        )}
      </QueryState>
    </section>
  )
}
