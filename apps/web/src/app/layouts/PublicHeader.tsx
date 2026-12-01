import { LogOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { paths } from '@/app/paths'
import { BrandLogo } from '@/components/layout/BrandLogo'
import { AreaLinks } from '@/features/auth/AreaLinks'
import { useLogout, useMe } from '@/features/auth/useMe'
import { homePathFor } from '@/features/auth/userAreas'

const linkClass =
  'flex min-h-11 items-center rounded-control px-3 text-sm font-semibold text-ink transition-colors hover:bg-subtle'
const primaryClass =
  'flex min-h-11 items-center rounded-control bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover'

const sectionLinkClass =
  'flex min-h-11 items-center rounded-control px-2 text-[15px] font-medium text-muted transition-colors hover:text-ink'

/**
 * Header of the public pages: login and sign-up, or the user's areas once signed in. On the
 * landing (DEC-049) it stays at the top while scrolling, links the page's sections and offers
 * "Richiedi una demo" instead of sign-up: businesses start with a demo, customers sign up while
 * booking.
 */
export function PublicHeader() {
  const { t } = useTranslation(['common', 'nav', 'home'])
  const { data: me, isPending } = useMe()
  const logout = useLogout()
  const { pathname } = useLocation()
  const home = pathname === paths.home

  return (
    <header
      className={
        home
          ? 'sticky top-0 z-30 border-b border-border bg-bg/90 backdrop-blur-md'
          : 'border-b border-border bg-surface'
      }
    >
      <div
        className={`mx-auto flex w-full items-center justify-between gap-2 py-2 ${
          home ? 'max-w-[1160px] px-5' : 'max-w-5xl px-4 sm:px-6'
        }`}
      >
        <BrandLogo />
        {home && (
          <nav aria-label={t('home:nav.label')} className="ml-4 hidden flex-1 gap-3 md:flex">
            <a href="#come" className={sectionLinkClass}>
              {t('home:nav.how')}
            </a>
            <a href="#funzioni" className={sectionLinkClass}>
              {t('home:nav.features')}
            </a>
            <a href="#domande" className={sectionLinkClass}>
              {t('home:nav.faq')}
            </a>
          </nav>
        )}
        {!isPending && (
          <nav aria-label={t('nav:siteMenu')} className="flex items-center gap-1">
            {me ? (
              <>
                {/* Small screens: one way in (the other areas are linked from inside it). */}
                <Link to={homePathFor(me)} className={`${primaryClass} sm:hidden`}>
                  {t('nav:yourArea')}
                </Link>
                <div className="hidden items-center gap-1 sm:flex">
                  <AreaLinks variant="inline" />
                </div>
                <button
                  type="button"
                  onClick={() => logout.mutate()}
                  className="flex min-h-11 items-center gap-2 rounded-control px-2 text-sm font-medium text-muted transition-colors hover:bg-subtle hover:text-ink sm:px-3"
                >
                  <LogOut aria-hidden="true" className="size-4" />
                  {t('logout')}
                </button>
              </>
            ) : (
              <>
                {pathname !== paths.login && (
                  <Link to={paths.login} className={linkClass}>
                    {t('login')}
                  </Link>
                )}
                {home ? (
                  // Phones under 420 px: the hero's own button is right below.
                  <a href="#demo" className={`${primaryClass} hidden min-[420px]:flex`}>
                    {t('home:requestDemo')}
                  </a>
                ) : (
                  pathname !== paths.register && (
                    <Link to={paths.register} className={primaryClass}>
                      {t('register')}
                    </Link>
                  )
                )}
              </>
            )}
          </nav>
        )}
      </div>
    </header>
  )
}
