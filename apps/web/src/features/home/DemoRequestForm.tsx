import { zodResolver } from '@hookform/resolvers/zod'
import { Check } from 'lucide-react'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { z } from 'zod'
import { paths } from '@/app/paths'
import { Button } from '@/components/ui/Button'
import { NewTabHint } from '@/components/ui/NewTabHint'
import { TextAreaField } from '@/components/ui/TextAreaField'
import { TextField } from '@/components/ui/TextField'
import { useSendDemoRequest } from './demoRequestApi'

const KINDS = ['barber', 'hairdresser', 'beautician', 'wellness', 'other'] as const
const ERRORS = ['required', 'email', 'phone', 'consent'] as const
type ErrorKey = (typeof ERRORS)[number]
const isErrorKey = (key: string): key is ErrorKey => (ERRORS as readonly string[]).includes(key)

const schema = z.object({
  name: z.string().trim().min(1, { error: 'required' }).max(120),
  business: z.string().trim().min(1, { error: 'required' }).max(120),
  kind: z.enum(KINDS).optional(),
  phone: z
    .string()
    .trim()
    .min(1, { error: 'required' })
    .regex(/^(?=(?:\D*\d){6})\+?[0-9\s./()-]{6,30}$/, { error: 'phone' }),
  email: z
    .string()
    .trim()
    .min(1, { error: 'required' })
    .pipe(z.email({ error: 'email' })),
  message: z.string().trim().max(1000),
  consent: z.literal(true, { error: 'consent' }),
  botcheck: z.boolean(),
})

type FormInput = z.input<typeof schema>

const chip =
  'inline-flex min-h-11 cursor-pointer items-center rounded-pill border border-border-strong bg-surface px-4 text-[15px] font-semibold transition-colors hover:bg-subtle has-checked:border-primary has-checked:bg-primary has-checked:text-primary-fg has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus'

/**
 * "Richiedi una demo" (DEC-049): a business leaves its contacts and Web3Forms emails them to
 * Turnora. No account and nothing stored in Turnora's database.
 */
export function DemoRequestForm() {
  const { t } = useTranslation('home')
  const kindLegendId = useId()
  const send = useSendDemoRequest()
  const [sentTo, setSentTo] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      business: '',
      phone: '',
      email: '',
      message: '',
      botcheck: false,
    },
  })
  const message = (key: string | undefined) =>
    key === undefined ? undefined : t(`demo.errors.${isErrorKey(key) ? key : 'required'}`)

  const onSubmit = handleSubmit(async (values) => {
    const request = {
      name: values.name.trim(),
      business: values.business.trim(),
      kind: values.kind ? t(`demo.kinds.${values.kind}`) : '—',
      phone: values.phone.trim(),
      email: values.email.trim(),
      message: values.message.trim(),
      botcheck: values.botcheck,
    }
    try {
      await send.mutateAsync({
        request,
        subject: t('demo.subject', { business: request.business }),
      })
      setSentTo(request.name.split(/\s+/)[0] ?? request.name)
    } catch {
      // The error stays on the page next to the button, with the email and the phone beside it.
    }
  })

  if (sentTo !== null) {
    return (
      <div
        role="status"
        className="flex animate-rise-in flex-col items-start gap-3 rounded-card border border-border bg-primary-soft p-8"
      >
        <span
          aria-hidden="true"
          className="flex size-13 animate-pop items-center justify-center rounded-pill bg-primary text-primary-fg"
        >
          <Check className="size-7" strokeWidth={2.5} />
        </span>
        <p className="font-heading text-2xl font-semibold">
          {t('demo.thanksTitle', { name: sentTo })}
        </p>
        <p className="text-ink/80">{t('demo.thanksText')}</p>
        <Button
          variant="secondary"
          onClick={() => {
            reset()
            send.reset()
            setSentTo(null)
          }}
        >
          {t('demo.again')}
        </Button>
      </div>
    )
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <TextField
        label={t('demo.fields.name')}
        autoComplete="name"
        maxLength={120}
        error={message(errors.name?.message)}
        {...register('name')}
      />
      <TextField
        label={t('demo.fields.business')}
        autoComplete="organization"
        maxLength={120}
        error={message(errors.business?.message)}
        {...register('business')}
      />
      <fieldset className="flex flex-col gap-2 sm:col-span-2" aria-labelledby={kindLegendId}>
        <legend id={kindLegendId} className="mb-2 text-sm font-semibold">
          {t('demo.fields.kind')}
        </legend>
        <div className="flex flex-wrap gap-2">
          {KINDS.map((kind) => (
            <label key={kind} className={chip}>
              <input type="radio" value={kind} className="sr-only" {...register('kind')} />
              {t(`demo.kinds.${kind}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <TextField
        type="tel"
        autoComplete="tel"
        label={t('demo.fields.phone')}
        error={message(errors.phone?.message)}
        {...register('phone')}
      />
      <TextField
        type="email"
        autoComplete="email"
        label={t('demo.fields.email')}
        error={message(errors.email?.message)}
        {...register('email')}
      />
      <TextAreaField
        label={t('demo.fields.message')}
        hint={t('demo.fields.messageHint')}
        rows={3}
        maxLength={1000}
        className="sm:col-span-2"
        {...register('message')}
      />
      {/* Honeypot (Web3Forms "botcheck"): hidden from people and from screen readers. */}
      <input
        type="checkbox"
        tabIndex={-1}
        aria-hidden="true"
        autoComplete="off"
        className="hidden"
        {...register('botcheck')}
      />
      <div className="flex flex-col gap-1 sm:col-span-2">
        <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
          <input
            type="checkbox"
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={errors.consent ? 'demo-consent-error' : undefined}
            className="mt-0.5 size-5 shrink-0 accent-primary"
            {...register('consent')}
          />
          {/* The sentence is written once: the link is part of it (DEC-045). */}
          <span>
            {t('demo.fields.consentBefore')}
            <Link
              to={paths.privacy}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary-text underline hover:no-underline"
            >
              {t('demo.fields.consentLink')}
              <NewTabHint />
            </Link>
          </span>
        </label>
        {errors.consent && (
          <p id="demo-consent-error" className="text-sm text-danger">
            {message(errors.consent.message)}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={send.isPending} className="min-h-12 px-6">
          {send.isPending ? t('demo.sending') : t('demo.submit')}
        </Button>
        <span className="text-sm text-muted">{t('demo.note')}</span>
      </div>
      {send.isError && (
        <p
          role="alert"
          className="rounded-control bg-danger-soft p-3 text-sm text-danger sm:col-span-2"
        >
          {t('demo.errors.send')}
        </p>
      )}
    </form>
  )
}
