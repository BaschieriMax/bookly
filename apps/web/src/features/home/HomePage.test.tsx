import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/test/server'
import { renderApp } from '@/test/renderApp'

const WEB3FORMS = 'https://api.web3forms.com/submit'
/** Web3Forms answers cross-origin calls; jsdom checks CORS like a browser. */
const cors = { headers: { 'Access-Control-Allow-Origin': '*' } }

afterEach(() => {
  vi.unstubAllEnvs()
})

async function openHome() {
  renderApp('/')
  return screen.findByRole('heading', {
    level: 1,
    name: 'I clienti prenotano da soli. Tu guardi il calendario.',
  })
}

function demoSection() {
  return screen.getByRole('region', { name: 'Richiedi una demo' })
}

async function fillRequiredFields(section: HTMLElement) {
  await userEvent.type(within(section).getByLabelText('Nome e cognome'), 'Giulia Bianchi')
  await userEvent.type(within(section).getByLabelText("Nome dell'attività"), 'Studio Giulia')
  await userEvent.click(within(section).getByRole('radio', { name: 'Estetista' }))
  await userEvent.type(within(section).getByLabelText('Telefono'), '347 222 3344')
  await userEvent.type(within(section).getByLabelText('Email'), 'giulia@example.test')
  await userEvent.click(within(section).getByRole('checkbox', { name: /Acconsento/ }))
}

describe('HomePage (DEC-049)', () => {
  it('presents Turnora to businesses: how it works, features, questions', async () => {
    await openHome()

    expect(screen.getByRole('heading', { level: 2, name: 'Come funziona' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Calendario per operatore' })).toBeInTheDocument()
    expect(screen.getByText('Devo installare qualcosa?')).toBeInTheDocument()
    // No price question until there is a price.
    expect(screen.queryByText(/Quanto costa/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'I tuoi appuntamenti' })).toHaveAttribute(
      'href',
      '/account/appuntamenti',
    )
    // Set by an effect, which may run after the heading is already on screen (slow CI runners).
    await waitFor(() =>
      expect(document.title).toBe(
        'Turnora · Prenotazioni online per barbieri, parrucchieri ed estetiste',
      ),
    )
  })

  it('links the example business, opening in a new tab', async () => {
    vi.stubEnv('VITE_EXAMPLE_TENANT_SLUG', 'sfumo-barber')
    await openHome()

    expect(
      screen.getByRole('link', {
        name: 'Apri la pagina di esempio (si apre in una nuova scheda)',
      }),
    ).toHaveAttribute('href', '/b/sfumo-barber')
    expect(screen.getByRole('link', { name: 'Guarda una pagina di esempio' })).toHaveAttribute(
      'href',
      '#esempio',
    )
  })

  it('leaves the example out when no business is set in production', async () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_EXAMPLE_TENANT_SLUG', '')
    await openHome()

    expect(screen.queryByRole('region', { name: 'Prova come la vede un cliente' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Guarda una pagina di esempio' })).toBeNull()
  })

  it('shows only email and phone without a Web3Forms key', async () => {
    vi.stubEnv('VITE_WEB3FORMS_KEY', '')
    await openHome()

    const section = demoSection()
    expect(within(section).queryByRole('textbox')).not.toBeInTheDocument()
    expect(within(section).getByRole('link', { name: "Scrivi un'email" })).toHaveAttribute(
      'href',
      'mailto:baschieri.massimo007@gmail.com',
    )
    expect(within(section).getByRole('link', { name: 'Chiama' })).toHaveAttribute(
      'href',
      'tel:3339471911',
    )
  })

  it('checks the demo request and sends it to Web3Forms', async () => {
    vi.stubEnv('VITE_WEB3FORMS_KEY', 'test-key')
    const sent: Record<string, unknown>[] = []
    server.use(
      http.post(WEB3FORMS, async ({ request }) => {
        sent.push((await request.json()) as Record<string, unknown>)
        return HttpResponse.json({ success: true, message: 'Email sent' }, cors)
      }),
    )
    await openHome()
    const section = demoSection()

    await userEvent.click(within(section).getByRole('button', { name: 'Invia la richiesta' }))
    expect(within(section).getAllByText('Campo obbligatorio.')).toHaveLength(4)
    expect(
      within(section).getByText('Serve il consenso per poterti ricontattare.'),
    ).toBeInTheDocument()
    expect(sent).toHaveLength(0)

    await fillRequiredFields(section)
    await userEvent.type(within(section).getByLabelText('Messaggio'), 'Siamo in due.')
    await userEvent.click(within(section).getByRole('button', { name: 'Invia la richiesta' }))

    expect(await within(section).findByText('Grazie, Giulia!')).toBeInTheDocument()
    expect(sent).toEqual([
      expect.objectContaining({
        access_key: 'test-key',
        subject: 'Richiesta demo Turnora: Studio Giulia',
        name: 'Giulia Bianchi',
        email: 'giulia@example.test',
        Telefono: '347 222 3344',
        'Tipo di attività': 'Estetista',
        Messaggio: 'Siamo in due.',
        botcheck: false,
      }),
    ])

    await userEvent.click(within(section).getByRole('button', { name: "Invia un'altra richiesta" }))
    expect(within(section).getByLabelText('Nome e cognome')).toHaveValue('')
  })

  it('keeps the form and offers the contacts when sending fails', async () => {
    vi.stubEnv('VITE_WEB3FORMS_KEY', 'test-key')
    server.use(
      http.post(WEB3FORMS, () =>
        HttpResponse.json({ success: false, message: 'Invalid access key' }, cors),
      ),
    )
    await openHome()
    const section = demoSection()

    await fillRequiredFields(section)
    await userEvent.click(within(section).getByRole('button', { name: 'Invia la richiesta' }))

    expect(await within(section).findByRole('alert')).toHaveTextContent(
      'Invio non riuscito. Riprova, oppure scrivimi o chiamami.',
    )
    expect(within(section).getByLabelText('Nome e cognome')).toHaveValue('Giulia Bianchi')
    expect(
      within(section).getByRole('link', { name: 'Scrivi a baschieri.massimo007@gmail.com' }),
    ).toBeInTheDocument()
  })
})
