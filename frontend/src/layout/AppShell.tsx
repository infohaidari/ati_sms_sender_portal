import { Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { AppHeader } from './AppHeader'

export function AppShell() {
  const { branding } = useAuth()

  return (
    <div className="app-shell">
      <AppHeader />
      <main className="app-main">
        <Outlet />
      </main>
      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>{branding.org_name}</span>
          <span>{branding.org_details || 'پورتال ارسال پیامک'}</span>
        </div>
      </footer>
    </div>
  )
}
