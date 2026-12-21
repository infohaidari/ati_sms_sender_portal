import { useMemo, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { isAdminUser } from '../api/client'
import { useAuth } from '../auth/AuthContext'

type NavItem = { to: string; label: string; end?: boolean }

const BASE_NAV_LINKS: NavItem[] = [
  { to: '/', label: 'صفحه اصلی', end: true },
  { to: '/send', label: 'ارسال پیامک' },
  { to: '/contacts', label: 'دفترچه تلفن' },
  { to: '/reports', label: 'گزارش‌ها' },
]

const ADMIN_NAV_LINKS: NavItem[] = [
  { to: '/users', label: 'کاربران' },
  { to: '/settings', label: 'تنظیمات' },
]

export function AppHeader() {
  const { branding, user, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const navLinks = useMemo(
    () => (isAdminUser(user) ? [...BASE_NAV_LINKS, ...ADMIN_NAV_LINKS] : BASE_NAV_LINKS),
    [user],
  )

  async function onLogout() {
    setMenuOpen(false)
    await logout()
    navigate('/login', { replace: true })
  }

  const displayName = user?.full_name || user?.username || 'کاربر'
  const initial = displayName.trim().slice(0, 1)

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <Link to="/" className="brand-link" onClick={() => setMenuOpen(false)}>
          {branding.logo_url ? (
            <img className="logo-mark" src={branding.logo_url} alt={branding.org_name} />
          ) : (
            <span className="logo-placeholder" aria-hidden="true">
              {branding.org_name.slice(0, 1)}
            </span>
          )}
          <span className="brand-name">{branding.org_name}</span>
        </Link>

        <nav className="header-nav" aria-label="منوی اصلی">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                isActive ? 'header-nav-link active' : 'header-nav-link'
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="header-actions">
          <div className="user-meta" title={user?.username || undefined}>
            <span className="user-avatar" aria-hidden="true">
              {initial}
            </span>
            <span>{displayName}</span>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => void onLogout()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>خروج</span>
          </button>
        </div>

        <button
          type="button"
          className="mobile-menu-btn"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'بستن منو' : 'باز کردن منو'}
        >
          {menuOpen ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          )}
        </button>
      </div>

      <div className={menuOpen ? 'mobile-nav-drawer open' : 'mobile-nav-drawer'}>
        {navLinks.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setMenuOpen(false)}
            className={({ isActive }) =>
              isActive ? 'mobile-nav-link active' : 'mobile-nav-link'
            }
          >
            {item.label}
          </NavLink>
        ))}
        <div className="mobile-nav-footer">
          <div className="user-meta">
            <span className="user-avatar" aria-hidden="true">
              {initial}
            </span>
            <span>{displayName}</span>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => void onLogout()}>
            خروج
          </button>
        </div>
      </div>
    </header>
  )
}
