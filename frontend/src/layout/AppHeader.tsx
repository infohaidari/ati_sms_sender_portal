import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export function AppHeader() {
  const { branding, user, logout } = useAuth()
  const navigate = useNavigate()

  async function onLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="app-header">
      <div className="brand-block">
        {branding.logo_url ? (
          <img className="brand-logo" src={branding.logo_url} alt={branding.org_name} />
        ) : (
          <div className="brand-logo placeholder" />
        )}
        <div>
          <h1>{branding.org_name}</h1>
          <p>{branding.org_details || 'پورتال ارسال پیامک'}</p>
        </div>
      </div>
      <div className="user-block">
        <div className="user-chip">
          <span className="user-label">کاربر</span>
          <strong>{user?.full_name || user?.username}</strong>
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => void onLogout()}>
          خروج
        </button>
      </div>
    </header>
  )
}
