import { Outlet } from 'react-router'
import { LegalFooter } from '@/components/layout/LegalFooter'
import { PublicHeader } from './PublicHeader'

/** Layout for public pages (landing, auth, legal). Each page fades in (DEC-048). */
export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col [&>main]:animate-page-in">
      <PublicHeader />
      <Outlet />
      <LegalFooter />
    </div>
  )
}
