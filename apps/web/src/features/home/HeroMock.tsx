import '@fontsource/great-vibes/latin-400.css'
import { useTranslation } from 'react-i18next'
import { demoBrandStyle } from './demoBrand'

/** One appointment block of the calendar sketch. */
function Block({
  top,
  height,
  title,
  customer,
  tone = 'primary',
}: {
  top: string
  height: string
  title: string
  customer?: string
  tone?: 'primary' | 'warm'
}) {
  return (
    <div
      className={`absolute inset-x-1.5 overflow-hidden rounded-[6px] border-l-[3px] px-2 py-1 leading-snug ${top} ${height} ${
        tone === 'primary' ? 'border-primary bg-primary-soft' : 'border-warning bg-warning-soft'
      }`}
    >
      <b>{title}</b>
      {customer && (
        <>
          <br />
          {customer}
        </>
      )}
    </div>
  )
}

const HOURS = ['09', '10', '11', '12', '15', '16']
const TIMES = ['09:00', '09:30', '10:00', '11:15', '14:30', '15:00']
const SERVICES = [
  ['Taglio', '25 €'],
  ['Taglio + Barba', '35 €'],
] as const

/**
 * Hero picture of the landing (DEC-049): the business calendar behind, the customer's booking
 * page in front, as Turnora shows them. Decorative and hidden from screen readers; the names
 * are made up.
 */
export function HeroMock() {
  const { t } = useTranslation('home')
  return (
    <div
      aria-hidden="true"
      className="relative h-[400px] min-w-0 flex-[1_1_440px] animate-rise-in-late select-none sm:h-[440px]"
    >
      <div className="absolute inset-y-[30px] right-[60px] left-0 flex flex-col overflow-hidden rounded-[16px] border border-border bg-surface shadow-xl sm:right-[70px]">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <span className="font-heading font-semibold">{t('mock.calendar')}</span>
          <span className="ml-auto text-[13px] font-semibold text-muted">
            {t('mock.calendarDay')}
          </span>
        </div>
        <div className="grid flex-1 grid-cols-[44px_repeat(2,minmax(0,1fr))] text-[11px]">
          <div className="flex flex-col justify-between px-1.5 py-2 text-muted">
            {HOURS.map((hour) => (
              <span key={hour}>{hour}</span>
            ))}
          </div>
          <div className="relative border-l border-subtle">
            <Block top="top-2" height="h-[38px]" title="09:00 Taglio" customer="Marco Ferri" />
            <Block
              top="top-[98px]"
              height="h-[58px]"
              title="11:00 Taglio + Barba"
              customer="Paolo Neri"
            />
            <div className="absolute inset-x-0 top-[176px] h-[46px] bg-subtle" />
            <Block top="top-[236px]" height="h-[30px]" title="15:00 Barba" />
          </div>
          <div className="relative border-l border-subtle">
            <Block
              top="top-[30px]"
              height="h-[38px]"
              title="09:30 Taglio"
              customer="Luca Bianchi"
            />
            <div className="absolute inset-x-0 top-[176px] h-[46px] bg-subtle" />
            <Block
              top="top-[250px]"
              height="h-[50px]"
              title="15:30 Colore"
              customer="Elena Ferraris"
              tone="warm"
            />
          </div>
        </div>
      </div>

      {/* The customer's side, in the demo business's own colours and script font. */}
      <div
        style={demoBrandStyle}
        className="absolute top-0 right-0 flex h-[360px] w-44 flex-col gap-2.5 overflow-hidden rounded-[30px] border-[6px] border-bg bg-bg px-3 py-[18px] text-ink shadow-2xl sm:h-[400px] sm:w-[196px]"
      >
        <span className="font-tenant-heading text-2xl text-primary-text">{t('mock.business')}</span>
        <span className="text-[11px] text-muted">{t('mock.chooseService')}</span>
        {SERVICES.map(([name, price]) => (
          <span
            key={name}
            className="flex justify-between rounded-[10px] bg-surface px-2.5 py-2 text-xs"
          >
            <b>{name}</b>
            <b className="text-primary-text">{price}</b>
          </span>
        ))}
        <span className="mt-1 text-[11px] text-muted">{t('mock.bookingDay')}</span>
        <span className="grid grid-cols-3 gap-[5px] text-center text-[11px] font-semibold">
          {TIMES.map((time) => (
            <span
              key={time}
              className={
                time === '09:30'
                  ? 'rounded-control bg-primary py-1.5 text-primary-fg'
                  : 'rounded-control border border-border py-1.5'
              }
            >
              {time}
            </span>
          ))}
        </span>
        <span className="mt-auto rounded-[10px] bg-primary p-2.5 text-center text-[13px] font-bold text-primary-fg">
          {t('mock.book')}
        </span>
      </div>
    </div>
  )
}
