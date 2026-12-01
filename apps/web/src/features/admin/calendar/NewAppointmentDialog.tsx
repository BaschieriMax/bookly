import { CircleAlert, TriangleAlert } from 'lucide-react'
import { useId, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { CheckboxField } from '@/components/ui/CheckboxField'
import { Dialog } from '@/components/ui/Dialog'
import { Select } from '@/components/ui/Select'
import { TextAreaField } from '@/components/ui/TextAreaField'
import { TextField } from '@/components/ui/TextField'
import { formatDuration, formatPrice, todayIn } from '@/lib/format'
import { isApiError } from '@/services/apiClient'
import type { CreateBusinessAppointmentRequest, CustomerSearchResult } from '@/types/api'
import { useAdminServices, useAdminStaff } from '../adminApi'
import { QueryState } from '../AdminUi'
import { adminErrorMessage } from '../adminErrors'
import { customerSchema } from '../customers/customerSchema'
import { validationMessage } from '../formHelpers'
import { useActiveMembership } from '../useAdminRole'
import { useCalendar, useCreateAppointment } from './calendarApi'
import { minutesOf, nowMinutesIn } from './calendarModel'
import {
  CustomerPicker,
  type CustomerChoice,
  type NewCustomerErrors,
  type NewCustomerInput,
} from './CustomerPicker'
import { openSlots } from './moveModel'
import { checkSlot, toTime } from './newAppointmentModel'
import { choiceChip, DayStrip, SlotGrid } from './SlotPicker'

/**
 * Where the dialog was opened from: the button (date only), an empty spot of the grid, or
 * "Prenota di nuovo" on a past appointment (service and customer too, DEC-044).
 */
export interface NewAppointmentStart {
  date: string
  time?: string
  staffId?: string
  serviceId?: string
  customer?: CustomerSearchResult
}

interface NewAppointmentDialogProps {
  start: NewAppointmentStart
  timeZone: string
  onClose: () => void
}

const hasValidEmail = (email: string) => z.email().safeParse(email.trim()).success

const listFormat = new Intl.ListFormat('it', { type: 'conjunction' })

/**
 * The business enters an appointment taken by phone or in person (DEC-037): service, staff
 * member, a day and one of its free times (DEC-047). "Altro orario" takes any time, out of
 * hours too after a confirmation; busy times are refused. The API checks again and the
 * database refuses overlaps.
 */
export function NewAppointmentDialog({ start, timeZone, onClose }: NewAppointmentDialogProps) {
  const { t } = useTranslation(['admin', 'common'])
  const staffLegendId = useId()
  const pickerId = useId()
  const { isOwner } = useActiveMembership()
  const servicesQuery = useAdminServices()
  const staffQuery = useAdminStaff()
  const services = servicesQuery.data ?? []
  const allStaff = staffQuery.data ?? []
  const create = useCreateAppointment()

  const activeServices = services
    .filter((s) => s.isActive && s.staffIds.length > 0)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
  const [chosenServiceId, setServiceId] = useState<string | null>(start.serviceId ?? null)
  const service =
    activeServices.find((s) => s.id === chosenServiceId) ??
    activeServices.find((s) => !start.staffId || s.staffIds.includes(start.staffId)) ??
    activeServices[0]

  // "solo Barbiere 2" next to a service only part of the team offers.
  const activeStaff = allStaff.filter((s) => s.isActive)
  const onlyStaff = (staffIds: readonly string[]) => {
    const offering = activeStaff.filter((s) => staffIds.includes(s.id))
    return offering.length > 0 && offering.length < activeStaff.length
      ? t('calendar.new.onlyStaff', {
          names: listFormat.format(offering.map((s) => s.displayName)),
        })
      : null
  }

  // Owners choose anyone offering the service; staff members only themselves.
  const eligibleStaff = activeStaff.filter(
    (s) => (service?.staffIds.includes(s.id) ?? false) && (isOwner || s.isMe),
  )
  const [chosenStaffId, setStaffId] = useState(start.staffId ?? null)
  const staff = eligibleStaff.find((s) => s.id === chosenStaffId) ?? eligibleStaff[0]

  const today = todayIn(timeZone)
  const [date, setDate] = useState(start.date < today ? today : start.date)
  // The time tapped (minutes) or the spot clicked on the grid; null: the first free one.
  const [picked, setPicked] = useState<number | null>(
    start.time === undefined ? null : minutesOf(start.time),
  )
  const [manual, setManual] = useState(false)
  const [manualTime, setManualTime] = useState(start.time ?? '')
  const [note, setNote] = useState('')
  const [customer, setCustomer] = useState<CustomerChoice | null>(
    start.customer ? { kind: 'existing', customer: start.customer } : null,
  )
  const [notify, setNotify] = useState(true)
  const [outsideConfirmed, setOutsideConfirmed] = useState(false)
  const [serverSaysOutside, setServerSaysOutside] = useState(false)
  const [attempted, setAttempted] = useState(false)

  const day = useCalendar({ from: date, to: date, staffId: null, includeCancelled: false })
  // Weekly hours are the same in any range: the previous day's data is enough for the strip.
  const hours = day.data?.workingHours ?? []
  const calendar = day.isPlaceholderData ? undefined : day.data
  const slots =
    !service || !staff
      ? null
      : openSlots({
          calendar,
          staffId: staff.id,
          date,
          durationMinutes: service.durationMinutes,
          bufferMinutes: service.bufferMinutes,
          notAfterNow: date === today ? nowMinutesIn(timeZone) : null,
        })

  // A spot clicked on the grid that is not free (out of hours, taken, past) opens "Altro
  // orario" with that time, once the day is known. State adjusted while rendering, as React
  // recommends for values derived from loaded data.
  const [startChecked, setStartChecked] = useState(start.time === undefined)
  if (!startChecked && slots !== null) {
    setStartChecked(true)
    if (picked !== null && !slots.includes(picked)) setManual(true)
  }

  // The tapped time while it is still free, otherwise the first free one of the day.
  const slotTime =
    slots === null ? null : picked !== null && slots.includes(picked) ? picked : (slots[0] ?? null)
  const time = manual ? manualTime || null : slotTime === null ? null : toTime(slotTime)

  const check = time
    ? checkSlot({
        calendar,
        staffId: staff?.id ?? '',
        date,
        time,
        durationMinutes: service?.durationMinutes ?? 0,
        bufferMinutes: service?.bufferMinutes ?? 0,
      })
    : { clash: null, outsideHours: false }
  const needsConfirmation = check.outsideHours || serverSaysOutside

  const customerCheck = customer?.kind === 'new' ? customerSchema.safeParse(customer.input) : null
  const customerErrors: NewCustomerErrors = {}
  if (attempted && customerCheck && !customerCheck.success) {
    for (const issue of customerCheck.error.issues) {
      const field = issue.path[0] as keyof NewCustomerInput
      customerErrors[field] ??= validationMessage(t, issue.message)
    }
  }
  const email =
    customer?.kind === 'existing'
      ? (customer.customer.email ?? '')
      : customer?.kind === 'new' && hasValidEmail(customer.input.email)
        ? customer.input.email.trim()
        : ''

  // Changing what the warning is about asks for a new confirmation.
  const resetConfirmation = () => {
    setOutsideConfirmed(false)
    setServerSaysOutside(false)
  }

  const toggleManual = () => {
    if (!manual && !manualTime && slotTime !== null) setManualTime(toTime(slotTime))
    setManual(!manual)
    resetConfirmation()
  }

  const save = async () => {
    setAttempted(true)
    if (
      !service ||
      !staff ||
      !time ||
      !customer ||
      check.clash ||
      (needsConfirmation && !outsideConfirmed) ||
      (customerCheck && !customerCheck.success)
    ) {
      return
    }

    const body: CreateBusinessAppointmentRequest = {
      serviceId: service.id,
      staffId: staff.id,
      date,
      time,
      customerAccountId:
        customer.kind === 'existing' && customer.customer.kind === 'Account'
          ? customer.customer.id
          : null,
      tenantCustomerId:
        customer.kind === 'existing' && customer.customer.kind === 'AddressBook'
          ? customer.customer.id
          : null,
      newCustomer:
        customer.kind === 'new'
          ? {
              firstName: customer.input.firstName.trim(),
              lastName: customer.input.lastName.trim(),
              phone: customer.input.phone.trim(),
              email: customer.input.email.trim() || null,
            }
          : null,
      note: note.trim() || null,
      notifyCustomer: notify && email !== '',
      allowOutsideHours: outsideConfirmed,
    }

    try {
      await create.mutateAsync(body)
      toast.success(t('calendar.new.done'))
      onClose()
    } catch (error) {
      // The calendar shown was out of date: show the warning and let the user confirm.
      if (isApiError(error) && error.code === 'admin.outside_working_hours') {
        setServerSaysOutside(true)
      }
      toast.error(adminErrorMessage(t, error))
    }
  }

  const outsideWarning = staff && (
    <div className="flex flex-col gap-1 rounded-control bg-warning-soft p-3 text-sm text-warning">
      <p className="flex gap-2">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {t('calendar.new.outside', { staff: staff.displayName })}
      </p>
      <CheckboxField
        label={t('calendar.new.outsideConfirm')}
        checked={outsideConfirmed}
        onChange={(e) => setOutsideConfirmed(e.target.checked)}
        className="font-semibold text-ink"
      />
    </div>
  )

  const footer = (
    <>
      <Button variant="secondary" onClick={onClose}>
        {t('actions.cancel')}
      </Button>
      <Button
        loading={create.isPending}
        disabled={!service || !staff || !time || check.clash !== null}
        onClick={() => void save()}
      >
        {time ? t('calendar.new.submitAt', { time }) : t('calendar.picker.pick')}
      </Button>
    </>
  )

  return (
    <Dialog
      open
      size="wide"
      title={t('calendar.new.title')}
      closeLabel={t('actions.close')}
      onClose={onClose}
      footer={footer}
    >
      {/* Until services and staff arrive the list is only empty, not missing: no "add a service" hint. */}
      <QueryState
        isPending={servicesQuery.isPending || staffQuery.isPending}
        error={servicesQuery.error ?? staffQuery.error}
      >
        {activeServices.length === 0 ? (
          <p className="text-muted">{t('calendar.new.noServices')}</p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 md:gap-8">
            <div className="flex min-w-0 flex-col gap-5">
              <Select
                label={t('calendar.new.service')}
                value={service?.id ?? ''}
                onValueChange={(id) => {
                  setServiceId(id)
                  resetConfirmation()
                }}
                items={activeServices.map((s) => {
                  const detail = [
                    formatDuration(s.durationMinutes),
                    formatPrice(s.priceCents, s.priceIsFrom),
                    onlyStaff(s.staffIds),
                  ]
                    .filter(Boolean)
                    .join(' · ')
                  return { value: s.id, label: s.name, detail, inline: detail }
                })}
              />

              <fieldset className="flex flex-col gap-2" aria-labelledby={staffLegendId}>
                <legend id={staffLegendId} className="mb-2 text-sm font-semibold">
                  {t('calendar.new.staff')}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {eligibleStaff.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={s.id === staff?.id}
                      onClick={() => {
                        setStaffId(s.id)
                        resetConfirmation()
                      }}
                      className={`min-h-11 rounded-pill px-4 ${choiceChip}`}
                    >
                      {s.displayName}
                    </button>
                  ))}
                </div>
              </fieldset>

              <DayStrip
                headingId={`${pickerId}-day`}
                date={date}
                today={today}
                hours={hours}
                staffId={staff?.id ?? ''}
                onPick={(key) => {
                  setDate(key)
                  resetConfirmation()
                }}
              />

              <SlotGrid
                headingId={`${pickerId}-slots`}
                date={date}
                slots={slots}
                value={slotTime}
                inactive={manual}
                onPick={(minutes) => {
                  setPicked(minutes)
                  setManual(false)
                  resetConfirmation()
                }}
              >
                <button
                  type="button"
                  aria-expanded={manual}
                  aria-controls={`${pickerId}-manual`}
                  onClick={toggleManual}
                  className="-my-1 min-h-11 self-start rounded-control font-semibold text-primary-text underline-offset-4 hover:underline"
                >
                  {manual ? t('calendar.new.manualClose') : t('calendar.new.manualOpen')}
                </button>
                {manual && (
                  <div
                    id={`${pickerId}-manual`}
                    className="flex animate-rise-in flex-col gap-3 rounded-card border border-border bg-subtle p-4"
                  >
                    <TextField
                      type="time"
                      step={300}
                      label={t('calendar.new.time')}
                      className="max-w-40"
                      value={manualTime}
                      onChange={(e) => {
                        setManualTime(e.target.value)
                        resetConfirmation()
                      }}
                    />
                    {check.clash && staff && (
                      <p
                        role="alert"
                        className="flex gap-2 rounded-control bg-danger-soft p-3 text-sm text-danger"
                      >
                        <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                        {t('calendar.new.clash', {
                          staff: staff.displayName,
                          start: toTime(check.clash.start),
                          end: toTime(check.clash.end),
                        })}
                      </p>
                    )}
                    {!check.clash && needsConfirmation && outsideWarning}
                  </div>
                )}
              </SlotGrid>

              {/* The API found the time out of hours while the calendar shown said it was free. */}
              {!manual && serverSaysOutside && outsideWarning}

              {service && staff && time && !check.clash && (
                <p className="text-sm text-muted">
                  {t('calendar.new.summary', {
                    service: service.name,
                    start: time,
                    end: toTime((minutesOf(time) + service.durationMinutes) % (24 * 60)),
                    staff: staff.displayName,
                  })}
                </p>
              )}
            </div>

            <div className="flex min-w-0 flex-col gap-4">
              <CustomerPicker value={customer} onChange={setCustomer} errors={customerErrors} />
              {attempted && !customer && (
                <p role="alert" className="-mt-2 text-sm text-danger">
                  {t('calendar.new.customerRequired')}
                </p>
              )}
              <TextAreaField
                label={t('calendar.new.note')}
                rows={2}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <CheckboxField
                label={t('calendar.new.notify')}
                description={customer && email === '' ? t('calendar.new.noEmail') : undefined}
                checked={notify && email !== ''}
                disabled={email === ''}
                onChange={(e) => setNotify(e.target.checked)}
              />
            </div>
          </div>
        )}
      </QueryState>
    </Dialog>
  )
}
