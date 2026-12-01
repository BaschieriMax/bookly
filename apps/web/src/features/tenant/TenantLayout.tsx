import '@/styles/fonts-tenant.css'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, useParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { PageSpinner } from '@/components/ui/PageSpinner'
import { PortalContainerContext } from '@/components/ui/portalContainer'
import { isApiError } from '@/services/apiClient'
import { useTenant } from './tenantApi'
import { TenantContext } from './tenantContext'
import { tenantThemeStyle } from './tenantTheme'
import { useHomeScreenMeta } from './useHomeScreenMeta'
import { TextLink } from '@/components/ui/TextLink'
import { paths } from '@/app/paths'

/** Public pages of a tenant, re-skinned with its brand (DEC-016). */
export default function TenantLayout() {
  const { slug = '' } = useParams()
  const { t } = useTranslation(['booking', 'common'])
  const { data: tenant, isPending, error, refetch, isRefetching } = useTenant(slug)
  useHomeScreenMeta(tenant)
  // Pop-ups (dropdowns, calendars) mount here, inside the themed root, to keep the brand.
  const [popupRoot, setPopupRoot] = useState<HTMLDivElement | null>(null)

  if (isPending) {
    return <PageSpinner />
  }

  if (!tenant) {
    const notFound = isApiError(error, 404)
    const offline = isApiError(error, 0)
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="font-heading text-2xl font-semibold">
          {notFound
            ? t('errors.notFound')
            : offline
              ? t('common:errors.network')
              : t('common:errors.generic')}
        </h1>
        {notFound && <p className="text-muted">{t('errors.notFoundText')}</p>}
        {!notFound && (
          <Button onClick={() => void refetch()} loading={isRefetching}>
            {t('common:retry')}
          </Button>
        )}
        <TextLink to={paths.home}>Turnora</TextLink>
      </main>
    )
  }

  return (
    <TenantContext value={tenant}>
      <div
        style={tenantThemeStyle(tenant.brand)}
        className="min-h-screen bg-bg text-ink [&>*]:animate-page-in"
      >
        <PortalContainerContext value={popupRoot}>
          <Outlet />
        </PortalContainerContext>
        <div ref={setPopupRoot} />
      </div>
    </TenantContext>
  )
}
