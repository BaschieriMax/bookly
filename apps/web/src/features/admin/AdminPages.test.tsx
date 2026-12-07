import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { MeResponse } from '@/types/api'
import { adminStaff, ownerMe, server, TENANT_ID } from '@/test/server'
import { renderApp } from '@/test/renderApp'
import { chooseOption } from '@/test/select'
import { pickDate } from '@/test/dates'

const asOwner = () => server.use(http.get('/api/auth/me', () => HttpResponse.json(ownerMe)))

const staffMe: MeResponse = {
  ...ownerMe,
  id: '01a1eeca-0000-7000-8000-0000000057af',
  email: 'staff@bookly.local',
  memberships: [{ ...ownerMe.memberships[0]!, role: 'Staff' }],
}

/** Toasts may be briefly rendered twice while react-hot-toast measures them. */
const expectToast = async (text: string | RegExp) =>
  expect((await screen.findAllByText(text))[0]).toBeInTheDocument()

const forbidden = () => HttpResponse.json({ title: 'Forbidden', status: 403 }, { status: 403 })

describe('ServicesPage', () => {
  it('lists services with who offers them and creates a new one', async () => {
    asOwner()
    let body: unknown = null
    server.use(
      http.post('/api/admin/services', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ id: 'new', ...(body as object), staffIds: [] }, { status: 201 })
      }),
    )
    renderApp('/admin/servizi')

    expect(await screen.findByText('Lo offrono: Barbiere 1')).toBeInTheDocument()
    expect(screen.getByText(/30 min \+ 10 min di pausa · 25 €/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Nuovo servizio' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuovo servizio' })
    expect(within(dialog).getByLabelText('Nome')).toHaveFocus()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Salva' }))
    expect(await within(dialog).findByText('Campo obbligatorio.')).toBeInTheDocument()

    await userEvent.type(within(dialog).getByLabelText('Nome'), 'Barba')
    await userEvent.type(within(dialog).getByLabelText('Prezzo (€)'), '12,50')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salva' }))

    await expectToast('Modifiche salvate.')
    expect(body).toMatchObject({ name: 'Barba', priceCents: 1250, durationMinutes: 30 })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('explains why a service with appointments cannot be deleted', async () => {
    asOwner()
    server.use(
      http.delete('/api/admin/services/:id', () =>
        HttpResponse.json({ title: 'In use', status: 409, code: 'admin.in_use' }, { status: 409 }),
      ),
    )
    renderApp('/admin/servizi')

    await userEvent.click(await screen.findByRole('button', { name: 'Elimina Taglio' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Eliminare il servizio?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Elimina' }))

    expect(await screen.findByText(/invece di eliminarlo, disattivalo/)).toBeInTheDocument()
  })
})

describe('StaffPage', () => {
  it('saves the services a staff member offers', async () => {
    asOwner()
    let body: { serviceIds?: string[] } = {}
    server.use(
      http.put('/api/admin/staff/:id', async ({ request }) => {
        body = (await request.json()) as typeof body
        return HttpResponse.json({ ...adminStaff[0], ...body })
      }),
    )
    renderApp('/admin/staff')

    await userEvent.click(await screen.findByRole('button', { name: 'Modifica Barbiere 1' }))
    const dialog = await screen.findByRole('dialog', { name: 'Modifica operatore' })
    const service = within(dialog).getByRole('checkbox', { name: 'Taglio' })
    expect(service).toBeChecked()
    await userEvent.click(service)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salva' }))

    await expectToast('Modifiche salvate.')
    expect(body.serviceIds).toEqual([])
  })

  it('starts a new staff member with the opening hours (DEC-051)', async () => {
    asOwner()
    server.use(
      http.post('/api/admin/staff', async ({ request }) =>
        HttpResponse.json(
          { id: 'new', hasLogin: false, isMe: false, ...((await request.json()) as object) },
          { status: 201 },
        ),
      ),
    )
    renderApp('/admin/staff')

    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo operatore' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuovo operatore' })
    const hours = await within(dialog).findByRole('region', {
      name: "Parte con l'orario di apertura",
    })
    expect(within(hours).getByText('Lun – Sab').nextElementSibling).toHaveTextContent(
      '09:00–13:00 · 14:30–19:00',
    )
    expect(within(hours).getByText('Dom').nextElementSibling).toHaveTextContent('chiuso')
    expect(within(hours).getByRole('link', { name: 'Orari e assenze' })).toHaveAttribute(
      'href',
      '/admin/orari',
    )

    await userEvent.type(within(dialog).getByLabelText('Nome visibile ai clienti'), 'Giulia')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salva' }))

    await expectToast("Operatore aggiunto: parte con l'orario di apertura.")
  })

  it('warns that without opening hours a new staff member starts closed', async () => {
    asOwner()
    server.use(http.get('/api/admin/opening-hours', () => HttpResponse.json([])))
    renderApp('/admin/staff')

    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo operatore' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuovo operatore' })
    const warning = await within(dialog).findByRole('region', {
      name: "Manca l'orario di apertura",
    })
    expect(
      within(warning).getByRole('link', { name: "Imposta l'orario di apertura" }),
    ).toHaveAttribute('href', '/admin/impostazioni')
  })

  it('shows the starting hours only when creating a staff member', async () => {
    asOwner()
    renderApp('/admin/staff')

    await userEvent.click(await screen.findByRole('button', { name: 'Modifica Barbiere 1' }))
    const dialog = await screen.findByRole('dialog', { name: 'Modifica operatore' })
    expect(within(dialog).queryByRole('region')).not.toBeInTheDocument()
  })
})

describe('SchedulePage', () => {
  it('edits weekly hours, blocking overlapping intervals', async () => {
    asOwner()
    let saved: unknown = null
    server.use(
      http.put('/api/admin/staff/:id/working-hours', async ({ request }) => {
        saved = await request.json()
        return HttpResponse.json((saved as { intervals: unknown[] }).intervals)
      }),
    )
    renderApp('/admin/orari')

    const mondayStarts = await screen.findAllByLabelText('Lunedì Dalle')
    expect(mondayStarts.map((i) => (i as HTMLInputElement).value)).toEqual(['09:00', '15:00'])
    expect(screen.getAllByText('Chiuso')).toHaveLength(6)

    // 15:00 → 12:00 overlaps the morning interval.
    const afternoon = mondayStarts[1]!
    await userEvent.clear(afternoon)
    await userEvent.type(afternoon, '12:00')
    expect(await screen.findByText(/Fasce non valide/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salva orari' })).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: 'Rimuovi fascia Lunedì 12:00–19:00' }))
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi fascia Martedì' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva orari' }))

    expect(await screen.findByText('Orari salvati.')).toBeInTheDocument()
    expect(saved).toEqual({
      intervals: [
        { dayOfWeek: 1, start: '09:00', end: '13:00' },
        { dayOfWeek: 2, start: '09:00', end: '13:00' },
      ],
    })
  })

  it("loads the opening hours into a staff member's week (DEC-051)", async () => {
    asOwner()
    let saved: { intervals: unknown[] } | null = null
    server.use(
      http.put('/api/admin/staff/:id/working-hours', async ({ request }) => {
        saved = (await request.json()) as { intervals: unknown[] }
        return HttpResponse.json(saved.intervals)
      }),
    )
    renderApp('/admin/orari')

    await userEvent.click(await screen.findByRole('button', { name: "Usa l'orario di apertura" }))

    expect(screen.getAllByLabelText('Sabato Dalle')).toHaveLength(2)
    expect(screen.getByText("Uguale all'orario di apertura")).toBeInTheDocument()
    expect(
      screen.getByText("Caricato l'orario di apertura: salva per darlo a Barbiere 1"),
    ).toBeInTheDocument()

    // «Annulla» goes back to the saved week.
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(screen.queryAllByLabelText('Sabato Dalle')).toHaveLength(0)

    await userEvent.click(screen.getByRole('button', { name: "Usa l'orario di apertura" }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva orari' }))

    await expectToast('Orari salvati.')
    expect(saved!.intervals).toHaveLength(12)
  })

  it('copies the hours of a day onto the days the owner ticks', async () => {
    asOwner()
    renderApp('/admin/orari')

    await userEvent.click(await screen.findByRole('button', { name: 'Copia gli orari di lunedì' }))
    const popover = await screen.findByRole('dialog', { name: 'Copia gli orari di lunedì' })
    expect(within(popover).getByText('09:00–13:00 · 15:00–19:00')).toBeInTheDocument()
    // Every other day except Sunday, which is left as it is.
    expect(within(popover).getByRole('checkbox', { name: /^Sabato/ })).toBeChecked()
    expect(within(popover).getByRole('checkbox', { name: /^Domenica/ })).not.toBeChecked()
    expect(
      within(popover).getByRole('checkbox', { name: 'Tutti gli altri giorni' }),
    ).toHaveProperty('indeterminate', true)

    await userEvent.click(within(popover).getByRole('checkbox', { name: /^Sabato/ }))
    await userEvent.click(within(popover).getByRole('button', { name: 'Copia su 4 giorni' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getAllByLabelText('Venerdì Dalle')).toHaveLength(2)
    expect(screen.queryAllByLabelText('Sabato Dalle')).toHaveLength(0)
    expect(screen.getByText('Modifiche non salvate')).toBeInTheDocument()
  })

  it('shows days off, closures and absences already taken in the absence dates (DEC-056)', async () => {
    asOwner()
    let asked = ''
    server.use(
      http.get('/api/admin/availability/days', ({ request }) => {
        asked = new URL(request.url).search
        return HttpResponse.json({
          today: '2027-03-01',
          days: [
            { date: '2027-03-07', status: 'Off', closureKind: null, closureLabel: null },
            { date: '2027-03-09', status: 'Absent', closureKind: null, closureLabel: null },
            { date: '2027-03-10', status: 'Closed', closureKind: 'Vacation', closureLabel: null },
            { date: '2027-03-11', status: 'Full', closureKind: null, closureLabel: null },
          ],
        })
      }),
    )
    renderApp('/admin/orari')

    await userEvent.click(await screen.findByRole('button', { name: 'Aggiungi assenza' }))
    const dialog = await screen.findByRole('dialog', { name: 'Aggiungi assenza' })
    await pickDate(within(dialog).getByRole('button', { name: /^Dal giorno/ }), '2027-03-09')
    await userEvent.click(within(dialog).getByRole('button', { name: /^Dal giorno/ }))

    expect(
      await screen.findByRole('button', { name: /domenica 7 marzo 2027, riposo/i }),
    ).toBeEnabled()
    expect(screen.getByRole('button', { name: /martedì 9 marzo 2027.*già assente/i })).toBeEnabled()
    expect(
      screen.getByRole('button', { name: /mercoledì 10 marzo 2027, attività chiusa · Ferie/i }),
    ).toBeEnabled()
    // A full day does not matter for an absence.
    expect(screen.getByRole('button', { name: /^giovedì 11 marzo 2027$/i })).toBeEnabled()
    expect(screen.getByText('Già assente', { selector: 'span' })).toBeInTheDocument()
    expect(asked).toContain('staffId=')
  })

  it('adds whole-day time off and warns about conflicting appointments', async () => {
    asOwner()
    let body: unknown = null
    server.use(
      http.post('/api/admin/staff/:id/time-off', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(
          {
            timeOff: {
              id: 'off-1',
              start: '2027-03-02T00:00:00+01:00',
              end: '2027-03-03T00:00:00+01:00',
              reason: 'Ferie',
            },
            conflictingAppointments: 2,
          },
          { status: 201 },
        )
      }),
    )
    renderApp('/admin/orari')

    await userEvent.click(await screen.findByRole('button', { name: 'Aggiungi assenza' }))
    const dialog = await screen.findByRole('dialog', { name: 'Aggiungi assenza' })
    // Turnora's calendar (DEC-050): the end follows a start chosen after it.
    await pickDate(within(dialog).getByRole('button', { name: /^Dal giorno/ }), '2027-03-04')
    const end = within(dialog).getByRole('button', { name: /^Al giorno/ })
    expect(end).toHaveTextContent('gio 4 mar 2027')
    await pickDate(within(dialog).getByRole('button', { name: /^Dal giorno/ }), '2027-03-02')
    expect(end).toHaveTextContent('gio 4 mar 2027')
    await pickDate(end, '2027-03-02')
    expect(end).toHaveAccessibleName('Al giorno mar 2 mar 2027')
    await userEvent.type(within(dialog).getByLabelText('Motivo (facoltativo)'), 'Ferie')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Aggiungi' }))

    expect(await screen.findByText(/ci sono 2 appuntamenti confermati/)).toBeInTheDocument()
    expect(body).toEqual({
      startDate: '2027-03-02',
      endDate: '2027-03-02',
      startTime: null,
      endTime: null,
      reason: 'Ferie',
    })
  })

  it('adds a closure of the whole business with the public wording (DEC-054)', async () => {
    asOwner()
    let body: unknown = null
    server.use(
      http.get('/api/admin/closures', () =>
        HttpResponse.json([
          {
            id: 'c-1',
            startDate: '2027-04-25',
            endDate: '2027-04-25',
            kind: 'Holiday',
            label: null,
          },
        ]),
      ),
      http.post('/api/admin/closures', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(
          { closure: { id: 'c-2', ...(body as object) }, conflictingAppointments: 3 },
          { status: 201 },
        )
      }),
    )
    renderApp('/admin/orari')

    const panel = (await screen.findByRole('heading', { name: "Chiusure dell'attività" }))
      .parentElement!
    expect(await within(panel).findByText('dom 25 aprile')).toBeInTheDocument()
    expect(within(panel).getByText('Festività')).toBeInTheDocument()

    await userEvent.click(within(panel).getByRole('button', { name: 'Aggiungi chiusura' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuova chiusura' })
    await pickDate(within(dialog).getByRole('button', { name: /^Dal giorno/ }), '2027-08-09')
    await pickDate(within(dialog).getByRole('button', { name: /^Al giorno/ }), '2027-08-22')
    await userEvent.type(within(dialog).getByLabelText('Nome (facoltativo)'), 'Ferie estive')
    expect(within(dialog).getByText('Chiuso per ferie dal 9 al 22 agosto')).toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Festività' }))
    expect(within(dialog).getByText('Chiuso per festività dal 9 al 22 agosto')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ferie' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Aggiungi chiusura' }))

    await expectToast(/ci sono già 3 appuntamenti confermati/)
    expect(body).toEqual({
      startDate: '2027-08-09',
      endDate: '2027-08-22',
      kind: 'Vacation',
      label: 'Ferie estive',
    })
  })

  it('lets a staff member manage only their own schedule', async () => {
    server.use(
      http.get('/api/auth/me', () => HttpResponse.json(staffMe)),
      http.get('/api/admin/staff', () =>
        HttpResponse.json([
          ...adminStaff,
          {
            ...adminStaff[0]!,
            id: '44444444-4444-4444-8444-444444444444',
            displayName: 'Io',
            isMe: true,
          },
        ]),
      ),
    )
    renderApp('/admin/orari')

    expect(await screen.findAllByLabelText('Lunedì Dalle')).toHaveLength(2)
    // A single editable operator: no selector, and it is the signed-in one.
    expect(screen.queryByLabelText('Operatore')).not.toBeInTheDocument()
    // Closures of the whole business are the owner's (DEC-054).
    expect(screen.queryByText("Chiusure dell'attività")).not.toBeInTheDocument()
  })
})

describe('SettingsPage', () => {
  it('saves business data and booking rules', async () => {
    asOwner()
    let body: Record<string, unknown> = {}
    let calls = 0
    server.use(
      http.put('/api/admin/settings', async ({ request }) => {
        calls++
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({ slug: 'barberia-demo', ...body })
      }),
    )
    renderApp('/admin/impostazioni')

    // The save bar appears only with unsaved changes (DEC-041).
    const name = await screen.findByLabelText("Nome dell'attività")
    expect(screen.queryByRole('button', { name: 'Salva modifiche' })).not.toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Pagina pubblica (si apre in una nuova scheda)' }),
    ).toHaveAttribute('href', '/b/barberia-demo')

    await userEvent.clear(name)
    await userEvent.type(name, 'Sfumo Barber')
    await chooseOption(screen.getByLabelText('Intervallo tra gli orari proposti'), '30 minuti')
    await chooseOption(screen.getByLabelText('Fuso orario'), /Londra \(Regno Unito\)/)
    expect(screen.getByText('Modifiche non salvate')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Salva modifiche' }))

    await expectToast('Modifiche salvate.')
    expect(calls).toBe(1)
    expect(body).toMatchObject({
      name: 'Sfumo Barber',
      slotIntervalMinutes: 30,
      timeZone: 'Europe/London',
    })
  })

  it('saves the opening hours from the same save bar (DEC-051)', async () => {
    asOwner()
    let hours: unknown = null
    let settingsCalls = 0
    server.use(
      http.get('/api/admin/opening-hours', () =>
        HttpResponse.json([{ dayOfWeek: 1, start: '09:00:00', end: '13:00:00' }]),
      ),
      http.put('/api/admin/opening-hours', async ({ request }) => {
        hours = await request.json()
        return HttpResponse.json((hours as { intervals: unknown[] }).intervals)
      }),
      http.put('/api/admin/settings', () => {
        settingsCalls++
        return HttpResponse.json({})
      }),
    )
    renderApp('/admin/impostazioni')

    expect(await screen.findByRole('heading', { name: 'Orario di apertura' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Copia gli orari di lunedì' }))
    const popover = await screen.findByRole('dialog', { name: 'Copia gli orari di lunedì' })
    await userEvent.click(within(popover).getByRole('checkbox', { name: /^Sabato/ }))
    await userEvent.click(within(popover).getByRole('button', { name: 'Copia su 4 giorni' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva modifiche' }))

    await expectToast('Modifiche salvate.')
    expect(hours).toEqual({
      intervals: [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, start: '09:00', end: '13:00' })),
    })
    // Only what changed is saved.
    expect(settingsCalls).toBe(0)
    expect(screen.queryByText('Modifiche non salvate')).not.toBeInTheDocument()
  })

  it('applies the new opening hours to the ticked staff only (DEC-053)', async () => {
    asOwner()
    let body: unknown = null
    server.use(
      http.get('/api/admin/opening-hours', () =>
        HttpResponse.json([{ dayOfWeek: 1, start: '09:00:00', end: '13:00:00' }]),
      ),
      http.get('/api/admin/staff', () =>
        HttpResponse.json([
          { ...adminStaff[0]!, id: 'staff-1', displayName: 'Luca' },
          { ...adminStaff[0]!, id: 'staff-2', displayName: 'Marco', isActive: false },
        ]),
      ),
      http.put('/api/admin/opening-hours', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json((body as { intervals: unknown[] }).intervals)
      }),
    )
    renderApp('/admin/impostazioni')

    expect(await screen.findByRole('heading', { name: 'Orario di apertura' })).toBeInTheDocument()
    // Nothing to apply until the opening hours change.
    expect(screen.queryByRole('group', { name: 'Applica anche agli operatori' })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi fascia Sabato' }))
    const group = await screen.findByRole('group', { name: 'Applica anche agli operatori' })
    expect(group).toHaveAccessibleDescription(/Assenze e appuntamenti restano come sono/)
    const all = within(group).getByRole('checkbox', { name: 'Tutti gli operatori' })
    const luca = within(group).getByRole('checkbox', { name: 'Luca' })
    const marco = within(group).getByRole('checkbox', { name: /^Marco/ })
    expect(marco).toHaveAccessibleDescription('Non attivo')
    expect(luca).not.toBeChecked()
    expect(screen.getByRole('button', { name: 'Salva modifiche' })).toBeInTheDocument()

    await userEvent.click(all)
    expect(luca).toBeChecked()
    expect(marco).toBeChecked()
    await userEvent.click(marco)
    expect(all).toBePartiallyChecked()
    expect(screen.getByText("L'orario andrà anche a 1 operatore")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Salva e applica' }))

    await expectToast('Modifiche salvate. Orario applicato a 1 operatore.')
    expect(body).toEqual({
      intervals: [
        { dayOfWeek: 1, start: '09:00', end: '13:00' },
        { dayOfWeek: 6, start: '09:00', end: '13:00' },
      ],
      applyToStaffIds: ['staff-1'],
    })
    expect(screen.queryByRole('group', { name: 'Applica anche agli operatori' })).toBeNull()
  })

  it('forgets the ticks when the opening hours change is discarded (DEC-053)', async () => {
    asOwner()
    renderApp('/admin/impostazioni')

    await screen.findByRole('heading', { name: 'Orario di apertura' })
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi fascia Domenica' }))
    const group = await screen.findByRole('group', { name: 'Applica anche agli operatori' })
    // With a single staff member there is no «Tutti gli operatori».
    expect(within(group).queryByRole('checkbox', { name: 'Tutti gli operatori' })).toBeNull()
    await userEvent.click(within(group).getByRole('checkbox', { name: 'Barbiere 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(screen.queryByRole('group', { name: 'Applica anche agli operatori' })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi fascia Domenica' }))
    expect(screen.getByRole('checkbox', { name: 'Barbiere 1' })).not.toBeChecked()
  })

  it('discards unsaved changes from the save bar (DEC-041)', async () => {
    asOwner()
    renderApp('/admin/impostazioni')

    const name = await screen.findByLabelText("Nome dell'attività")
    const saved = (name as HTMLInputElement).value
    await userEvent.type(name, ' e figli')
    expect(screen.getByText('Modifiche non salvate')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(name).toHaveValue(saved)
    expect(screen.queryByText('Modifiche non salvate')).not.toBeInTheDocument()
  })

  it('groups the email notices and saves each switch on its own (DEC-040)', async () => {
    asOwner()
    let body: Record<string, unknown> = {}
    server.use(
      http.put('/api/admin/settings', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({ slug: 'barberia-demo', ...body })
      }),
    )
    renderApp('/admin/impostazioni')

    const notices = await screen.findByRole('group', { name: 'Avvisami via email' })
    expect(notices).toHaveAccessibleDescription(/ai titolari e all'operatore dell'appuntamento/)
    const booking = within(notices).getByRole('checkbox', {
      name: /^Quando un cliente prenota online/,
    })
    const cancellation = within(notices).getByRole('checkbox', {
      name: /^Quando un cliente disdice online/,
    })
    expect(booking).toBeChecked()
    expect(booking).toHaveAccessibleDescription(/inserisci tu dal calendario non mandano avvisi/)
    expect(cancellation).toBeChecked()

    await userEvent.click(booking)
    const save = screen.getByRole('button', { name: 'Salva modifiche' })
    expect(save).toBeEnabled()
    await userEvent.click(save)

    await expectToast('Modifiche salvate.')
    expect(body).toMatchObject({ notifyOnOnlineBooking: false, notifyOnCustomerCancellation: true })
    expect(booking).not.toBeChecked()
    expect(cancellation).toBeChecked()
    // Saved: the bar goes away.
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Salva modifiche' })).not.toBeInTheDocument(),
    )
  })

  it('is reserved to the owner', async () => {
    server.use(
      http.get('/api/auth/me', () => HttpResponse.json(staffMe)),
      http.get('/api/admin/settings', forbidden),
    )
    renderApp('/admin/impostazioni')

    expect(await screen.findByText(/riservata al titolare/)).toBeInTheDocument()
  })
})

describe('BrandPage', () => {
  it('previews the draft brand, checks contrast and saves it', async () => {
    asOwner()
    let body: unknown = null
    server.use(
      http.put('/api/admin/brand', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ ...(body as object), hasLogo: false })
      }),
    )
    renderApp('/admin/brand')

    const preview = await screen.findByRole('figure', { name: 'Anteprima' })
    expect(preview.style.getPropertyValue('--bk-color-primary')).toBe('#e8b05a')
    expect(screen.getByText(/Contrasto del testo .*leggibile/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salva modifiche' })).not.toBeInTheDocument()

    // Ochre on a light ground is too pale for text.
    await userEvent.click(screen.getByRole('radio', { name: 'Chiaro' }))
    expect(screen.getByText(/troppo basso per i testi/)).toBeInTheDocument()
    expect(preview.style.getPropertyValue('--bk-color-bg')).toBe('#faf9f7')

    await userEvent.click(screen.getByRole('button', { name: 'Bosco' }))
    expect(screen.getByText(/Contrasto del testo .*leggibile/)).toBeInTheDocument()
    expect(screen.getByText('Modifiche non salvate')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Salva modifiche' }))
    await expectToast('Modifiche salvate.')
    expect(body).toEqual({ primaryColor: '#2f6b4f', ground: 'Light', headingFont: 'Script' })
  })

  it('rejects logos that are not PNG/WebP before uploading', async () => {
    asOwner()
    renderApp('/admin/brand')

    const input = await screen.findByLabelText('Carica logo')
    const svg = new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' })
    await userEvent.upload(input, svg, { applyAccept: false })

    expect(await screen.findByText(/PNG o WebP di massimo 200 KB/)).toBeInTheDocument()
  })
})

// Keeps TENANT_ID referenced: the admin header is sent for the active tenant.
it('sends the active tenant header on admin requests', async () => {
  asOwner()
  let header: string | null = null
  server.use(
    http.get('/api/admin/services', ({ request }) => {
      header = request.headers.get('X-Bookly-Tenant')
      return HttpResponse.json([])
    }),
  )
  renderApp('/admin/servizi')

  expect(await screen.findByText(/Nessun servizio/)).toBeInTheDocument()
  expect(header).toBe(TENANT_ID)
})
