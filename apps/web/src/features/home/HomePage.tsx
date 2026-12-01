import {
  ArrowDown,
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Clock,
  Globe,
  Mail,
  Phone,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { paths, tenantPath } from '@/app/paths'
import { NewTabHint } from '@/components/ui/NewTabHint'
import { telHref } from '@/lib/tel'
import { DemoRequestForm } from './DemoRequestForm'
import { demoBrandStyle } from './demoBrand'
import { HeroMock } from './HeroMock'
import { contact, exampleTenantSlug, web3formsKey } from './homeConfig'

const FEATURES: {
  key: 'page' | 'calendar' | 'phone' | 'email' | 'hours' | 'safe'
  icon: LucideIcon
}[] = [
  { key: 'page', icon: Globe },
  { key: 'calendar', icon: CalendarDays },
  { key: 'phone', icon: Phone },
  { key: 'email', icon: Mail },
  { key: 'hours', icon: Clock },
  { key: 'safe', icon: ShieldCheck },
]

/**
 * The tab shows the landing's title also when the page is reached inside the app (the server
 * writes it, with description and Open Graph tags, when "/" is opened directly), and the shell's
 * "Turnora" again on leaving.
 */
function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title
    return () => {
      document.title = 'Turnora'
    }
  }, [title])
}

const wrap = 'mx-auto w-full max-w-[1160px] px-5'
const sectionTitle = 'font-heading text-[clamp(28px,3.4vw,40px)] font-semibold tracking-[-0.01em]'
const primaryLink =
  'inline-flex min-h-12 items-center gap-2 rounded-control bg-primary px-5 font-semibold text-primary-fg transition-[background-color,transform] duration-150 hover:bg-primary-hover active:scale-[0.97]'
const secondaryLink =
  'inline-flex min-h-12 items-center gap-2 rounded-control border border-border-strong bg-surface px-[18px] font-semibold text-ink transition-[background-color,border-color,transform] duration-150 hover:border-ink/60 hover:bg-subtle active:scale-[0.97]'

/**
 * Turnora's landing page (DEC-049), for businesses: what it does, how it starts, the features,
 * an example page, the questions they ask and "Richiedi una demo". Customers who booked
 * somewhere find the way to their appointments at the bottom.
 */
export default function HomePage() {
  const { t } = useTranslation('home')
  const example = exampleTenantSlug()
  const hasForm = web3formsKey() !== null
  const steps = t('how.steps', { returnObjects: true })
  const faqs = t('faq.items', { returnObjects: true })
  useDocumentTitle(t('meta.title'))

  return (
    <main id="top" className="flex-1">
      <section
        className={`${wrap} flex flex-wrap items-center gap-12 pt-[clamp(40px,7vw,88px)] pb-[clamp(48px,6vw,80px)]`}
      >
        <div className="flex min-w-0 flex-[1_1_440px] animate-rise-in flex-col gap-5">
          <p className="self-start rounded-pill bg-primary-soft px-3 py-1 text-sm font-semibold text-primary-text">
            {t('hero.eyebrow')}
          </p>
          <h1 className="font-heading text-[clamp(36px,5.2vw,60px)] leading-[1.05] font-semibold tracking-[-0.02em]">
            {t('hero.title')}
          </h1>
          <p className="max-w-[520px] text-lg text-muted">{t('hero.lead')}</p>
          <div className="flex flex-wrap gap-2.5">
            <a href="#demo" className={primaryLink}>
              {t('requestDemo')}
              <ArrowDown aria-hidden="true" className="size-4" />
            </a>
            {example && (
              <a href="#esempio" className={secondaryLink}>
                {t('hero.example')}
                <ArrowDown aria-hidden="true" className="size-4" />
              </a>
            )}
          </div>
          <p className="text-sm text-muted">{t('hero.audience')}</p>
        </div>
        <HeroMock />
      </section>

      <section
        id="come"
        aria-labelledby="come-title"
        className="scroll-mt-16 border-y border-border bg-surface"
      >
        <div className={`${wrap} flex flex-col gap-8 py-[clamp(48px,6vw,80px)]`}>
          <h2 id="come-title" className={sectionTitle}>
            {t('how.title')}
          </h2>
          <ol className="grid animate-stagger gap-5 sm:grid-cols-3">
            {steps.map((step, i) => (
              <li key={step.title} className="flex flex-col gap-2">
                <span
                  aria-hidden="true"
                  className="flex size-10 items-center justify-center rounded-pill bg-primary font-heading font-bold text-primary-fg"
                >
                  {i + 1}
                </span>
                <h3 className="text-[19px] font-semibold">{step.title}</h3>
                <p className="text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        id="funzioni"
        aria-labelledby="funzioni-title"
        className={`${wrap} flex scroll-mt-16 flex-col gap-8 py-[clamp(48px,6vw,88px)]`}
      >
        <div className="flex max-w-[640px] flex-col gap-2">
          <h2 id="funzioni-title" className={sectionTitle}>
            {t('features.title')}
          </h2>
          <p className="text-[17px] text-muted">{t('features.lead')}</p>
        </div>
        <ul className="grid animate-stagger gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ key, icon: Icon }) => (
            <li
              key={key}
              className="flex flex-col gap-2.5 rounded-[16px] border border-border bg-surface p-[22px] transition-[border-color,box-shadow] duration-150 hover:border-border-strong hover:shadow-md"
            >
              <span
                aria-hidden="true"
                className="flex size-11 items-center justify-center rounded-card bg-primary-soft text-primary-text"
              >
                <Icon className="size-[22px]" />
              </span>
              <h3 className="text-lg font-semibold">{t(`features.${key}.title`)}</h3>
              <p className="text-muted">{t(`features.${key}.text`)}</p>
            </li>
          ))}
        </ul>
      </section>

      {example && (
        <section id="esempio" aria-labelledby="esempio-title" className={`${wrap} scroll-mt-16`}>
          {/* In the demo business's colours: this is what its customers see. */}
          <div
            style={demoBrandStyle}
            className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-[16px] bg-bg p-6 text-ink"
          >
            <div className="flex flex-[1_1_420px] flex-col gap-1">
              <h2 id="esempio-title" className="font-heading text-[22px] font-semibold">
                {t('example.title')}
              </h2>
              <p className="text-muted">{t('example.text')}</p>
            </div>
            <Link
              to={tenantPath(example)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center gap-2 rounded-control bg-primary px-[18px] font-bold text-primary-fg transition-[background-color,transform] duration-150 hover:bg-primary-hover active:scale-[0.97]"
            >
              {t('example.open')}
              <ArrowRight aria-hidden="true" className="size-4" />
              <NewTabHint />
            </Link>
          </div>
        </section>
      )}

      <section
        id="domande"
        aria-labelledby="domande-title"
        className="mx-auto flex w-full max-w-[820px] scroll-mt-16 flex-col gap-5 px-5 py-[clamp(48px,6vw,88px)]"
      >
        <h2 id="domande-title" className={sectionTitle}>
          {t('faq.title')}
        </h2>
        <div className="flex flex-col border-t border-border">
          {faqs.map((faq) => (
            <details key={faq.q} className="group border-b border-border">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-2 text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
                {faq.q}
                <ChevronDown
                  aria-hidden="true"
                  className="ml-auto size-5 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <p className="mb-[18px] max-w-[680px] animate-rise-in text-muted">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section
        id="demo"
        aria-labelledby="demo-title"
        className="scroll-mt-16 border-t border-border bg-surface"
      >
        <div className={`${wrap} flex flex-wrap gap-10 py-[clamp(48px,6vw,88px)]`}>
          <div className="flex flex-[1_1_340px] flex-col gap-4">
            <h2 id="demo-title" className={sectionTitle}>
              {t('demo.title')}
            </h2>
            <p className="text-[17px] text-muted">{t('demo.lead')}</p>
            <div className="mt-2 flex flex-col gap-2.5">
              <a
                href={`mailto:${contact.email}`}
                aria-label={t('demo.emailLabel', { email: contact.email })}
                className="inline-flex min-h-11 items-center gap-2.5 self-start font-semibold [overflow-wrap:anywhere] text-primary-text underline-offset-4 hover:underline"
              >
                <Mail aria-hidden="true" className="size-5 shrink-0" />
                {contact.email}
              </a>
              <a
                href={telHref(contact.phone)}
                aria-label={t('demo.phoneLabel', { phone: contact.phone })}
                className="inline-flex min-h-11 items-center gap-2.5 self-start font-semibold text-primary-text underline-offset-4 hover:underline"
              >
                <Phone aria-hidden="true" className="size-5 shrink-0" />
                {contact.phone}
              </a>
            </div>
          </div>
          <div className="min-w-0 flex-[1_1_520px]">
            {hasForm ? (
              <DemoRequestForm />
            ) : (
              <div className="flex flex-col items-start gap-4 rounded-[16px] border border-border bg-bg p-8">
                <p className="text-lg">{t('demo.contactOnly')}</p>
                <div className="flex flex-wrap gap-2.5">
                  <a href={`mailto:${contact.email}`} className={primaryLink}>
                    <Mail aria-hidden="true" className="size-4" />
                    {t('demo.writeEmail')}
                  </a>
                  <a href={telHref(contact.phone)} className={secondaryLink}>
                    <Phone aria-hidden="true" className="size-4" />
                    {t('demo.call')}
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="clienti-title" className={`${wrap} py-10`}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[16px] border border-dashed border-border-strong px-6 py-5">
          <p className="flex-[1_1_380px]">
            <b id="clienti-title">{t('customers.title')}</b>{' '}
            <span className="text-muted">{t('customers.text')}</span>
          </p>
          <Link to={paths.myAppointments} className={secondaryLink}>
            {t('customers.link')}
          </Link>
        </div>
      </section>
    </main>
  )
}
