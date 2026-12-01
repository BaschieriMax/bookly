import { Mail } from 'lucide-react'
import { useEffect, useId, useState, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { SheetBody, SheetFooter } from '@/components/ui/Sheet'
import {
  compactDate,
  compactDateOfKey,
  fromDateKey,
  todayIn,
  weekdayShortOfKey,
} from '@/lib/format'
import type { AdminAppointment } from '@/types/api'
import { useAdminStaff } from '../adminApi'
import { StepHeader } from './AppointmentParts'
import { useCalendar } from './calendarApi'
import { dateOf, nowMinutesIn, timeOf } from './calendarModel'
import { freeSlots, lengthOf, type MovePreview } from './moveModel'
import { toTime } from './newAppointmentModel'
import { choiceChip, DayStrip, SlotGrid } from './SlotPicker'

export interface MoveTarget {
  date: string
  time: string
  staffId: string
  /** "ven 28 nov, 15:30" for the confirmation toast. */
  when: string
}

interface MoveAppointmentStepProps {
  appointment: AdminAppointment
  timeZone: string
  canChooseStaff: boolean
  headingId: string
  headingRef: Ref<HTMLHeadingElement>
  submitting: boolean
  onBack: () => void
  onClose: () => void
  onSubmit: (target: MoveTarget) => void
  onPreview?: (preview: MovePreview | null) => void
}

/**
 * "Sposta" step (DEC-044): day, staff member and one of the free times, worked out from that
 * day's calendar. The button says where the appointment goes; the API checks everything again.
 */
export function MoveAppointmentStep({
  appointment,
  timeZone,
  canChooseStaff,
  headingId,
  headingRef,
  submitting,
  onBack,
  onClose,
  onSubmit,
  onPreview,
}: MoveAppointmentStepProps) {
  const { t } = useTranslation('admin')
  const staffLegendId = useId()
  const today = todayIn(timeZone)
  const { data: allStaff = [] } = useAdminStaff()

  // Owners move to anyone offering the service; staff members only within their own diary.
  const eligible = allStaff.filter(
    (s) => s.isActive && s.serviceIds.includes(appointment.serviceId) && (canChooseStaff || s.isMe),
  )
  const [chosenStaffId, setStaffId] = useState(appointment.staffId)
  const staff = eligible.find((s) => s.id === chosenStaffId) ?? eligible[0]
  const staffId = staff?.id ?? appointment.staffId

  const initialDate = dateOf(appointment.start) < today ? today : dateOf(appointment.start)
  const [date, setDate] = useState(initialDate)
  const [time, setTime] = useState<number | null>(null)

  const day = useCalendar({ from: date, to: date, staffId: null, includeCancelled: false })
  // Weekly hours are the same in any range: the previous day's data is enough for the strip.
  const hours = day.data?.workingHours ?? []
  const slots = day.isPlaceholderData
    ? null
    : freeSlots({
        calendar: day.data,
        appointment,
        staffId,
        date,
        notAfterNow: date === today ? nowMinutesIn(timeZone) : null,
      })

  const { durationMinutes } = lengthOf(appointment)
  useEffect(() => {
    onPreview?.(
      time === null
        ? null
        : {
            appointmentId: appointment.id,
            staffId,
            date,
            start: time,
            end: time + durationMinutes,
          },
    )
  }, [onPreview, appointment.id, staffId, date, time, durationMinutes])
  useEffect(() => () => onPreview?.(null), [onPreview])

  const customerName = appointment.customer.firstName
  const shortWhen =
    time === null
      ? ''
      : `${weekdayShortOfKey(date)} ${fromDateKey(date).getDate()} · ${toTime(time)}`

  const pickDay = (key: string) => {
    setDate(key)
    setTime(null)
  }

  return (
    <>
      <StepHeader
        headingId={headingId}
        headingRef={headingRef}
        title={t('calendar.move.title')}
        onBack={onBack}
        onClose={onClose}
      />
      <SheetBody>
        <p className="text-sm text-muted">
          {appointment.serviceName} · {appointment.customer.firstName}{' '}
          {appointment.customer.lastName} ·{' '}
          {t('calendar.move.now', {
            when: `${compactDate(appointment.start)}, ${timeOf(appointment.start)}`,
          })}
        </p>

        <DayStrip
          headingId={`${headingId}-day`}
          date={date}
          today={today}
          hours={hours}
          staffId={staffId}
          onPick={pickDay}
        />

        {eligible.length > 1 && (
          <fieldset className="flex flex-col gap-2" aria-labelledby={staffLegendId}>
            <legend id={staffLegendId} className="mb-2 text-sm font-semibold">
              {t('calendar.move.staff')}
            </legend>
            <div className="flex flex-wrap gap-2">
              {eligible.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={s.id === staffId}
                  onClick={() => {
                    setStaffId(s.id)
                    setTime(null)
                  }}
                  className={`min-h-11 rounded-pill px-4 ${choiceChip}`}
                >
                  {s.displayName}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <SlotGrid
          headingId={`${headingId}-slots`}
          date={date}
          slots={slots}
          value={time}
          onPick={setTime}
        />

        {appointment.customer.email && (
          <p className="flex gap-2 text-sm text-muted">
            <Mail aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {t('calendar.move.hint', { name: customerName })}
          </p>
        )}
      </SheetBody>
      <SheetFooter className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2 md:flex md:justify-end">
        <Button variant="secondary" onClick={onBack}>
          {t('calendar.actions.back')}
        </Button>
        <Button
          loading={submitting}
          disabled={time === null}
          onClick={() =>
            time !== null &&
            onSubmit({
              date,
              time: toTime(time),
              staffId,
              when: `${compactDateOfKey(date)}, ${toTime(time)}`,
            })
          }
        >
          {time === null
            ? t('calendar.picker.pick')
            : t('calendar.move.submit', { when: shortWhen })}
        </Button>
      </SheetFooter>
    </>
  )
}
