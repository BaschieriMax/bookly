import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { renderApp } from '@/test/renderApp'
import { server } from '@/test/server'

const closures = (today: string, ...items: object[]) =>
  server.use(
    http.get('/api/public/tenants/:slug/closures', () =>
      HttpResponse.json({ today, closures: items }),
    ),
  )

describe('TenantPage', () => {
  it('shows the business with its services and brand colors', async () => {
    const { container } = renderApp('/b/barberia-demo')

    expect(await screen.findByRole('link', { name: 'Barberia Demo' })).toBeInTheDocument()
    expect(await screen.findByText('Taglio')).toBeInTheDocument()
    expect(screen.getByText('25 €')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /prenota ora/i })).toHaveAttribute(
      'href',
      '/b/barberia-demo/prenota',
    )

    const themed = container.querySelector<HTMLElement>('[style*="--bk-color-primary"]')
    expect(themed?.style.getPropertyValue('--bk-color-primary')).toBe('#e8b05a')
    expect(themed?.style.getPropertyValue('--bk-color-bg')).toBe('#151517')
  })

  it('links each service to the booking wizard with the service preselected', async () => {
    renderApp('/b/barberia-demo')

    const link = await screen.findByRole('link', { name: /taglio/i })
    expect(link).toHaveAttribute(
      'href',
      '/b/barberia-demo/prenota?servizio=11111111-1111-4111-8111-111111111111',
    )
  })

  it('says when the business is closed for holidays and when it reopens (DEC-054)', async () => {
    closures('2026-08-12', {
      startDate: '2026-08-10',
      endDate: '2026-08-23',
      kind: 'Vacation',
      label: 'Ferie estive',
    })
    renderApp('/b/barberia-demo')

    const notice = await screen.findByRole('status', {
      name: 'Chiuso per ferie fino a domenica 23 agosto',
    })
    expect(notice).toHaveTextContent(
      'Ferie estive. Riapriamo lunedì 24 agosto: puoi già prenotare da quel giorno.',
    )
  })

  it('announces a coming closure and says nothing without one', async () => {
    closures('2026-12-01', {
      startDate: '2026-12-25',
      endDate: '2026-12-25',
      kind: 'Holiday',
      label: null,
    })
    const { unmount } = renderApp('/b/barberia-demo')
    expect(
      await screen.findByRole('note', { name: 'Chiuso per festività venerdì 25 dicembre' }),
    ).toHaveTextContent('Prenota un altro giorno.')
    unmount()

    closures('2026-12-01')
    renderApp('/b/barberia-demo')
    expect(await screen.findByText('Taglio')).toBeInTheDocument()
    expect(screen.queryByText(/Chiuso/)).not.toBeInTheDocument()
  })

  it('shows a not-found page for unknown businesses', async () => {
    renderApp('/b/non-esiste')

    expect(
      await screen.findByRole('heading', { name: 'Attività non trovata.' }),
    ).toBeInTheDocument()
  })
})
