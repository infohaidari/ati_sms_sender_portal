import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export function LoginPage() {
  const { login, isAuthenticated, branding, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const usernameRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    usernameRef.current?.focus()
  }, [])

  if (!loading && isAuthenticated) {
    return <Navigate to="/" replace />
  }

  function onUsernameKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    passwordRef.current?.focus()
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!username.trim() || !password) {
      setError('نام کاربری و کلمه عبور را وارد کنید.')
      return
    }
    setSubmitting(true)
    try {
      await login(username.trim(), password)
      const from = (location.state as { from?: string } | null)?.from || '/'
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ورود انجام نشد.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-glow" />
      <form className="login-card" onSubmit={(e) => void onSubmit(e)}>
        {branding.logo_url ? (
          <img className="login-logo" src={branding.logo_url} alt={branding.org_name} />
        ) : (
          <div className="login-logo placeholder" />
        )}
        <h1>{branding.org_name}</h1>
        <p className="login-subtitle">{branding.org_details || 'ورود به پورتال ارسال پیامک'}</p>
        {error ? <div className="alert">{error}</div> : null}
        <label className="field">
          <span>نام کاربری</span>
          <input
            ref={usernameRef}
            value={username}
            autoComplete="username"
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={onUsernameKeyDown}
          />
        </label>
        <label className="field">
          <span>کلمه عبور</span>
          <input
            ref={passwordRef}
            type="password"
            value={password}
            autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button className="btn btn-primary login-btn" type="submit" disabled={submitting}>
          {submitting ? 'در حال ورود...' : 'ورود'}
        </button>
      </form>
    </div>
  )
}
