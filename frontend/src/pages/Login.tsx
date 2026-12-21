import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export function LoginPage() {
  const { login, isAuthenticated, branding, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const usernameRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!loading) usernameRef.current?.focus()
  }, [loading])

  if (loading) {
    return (
      <div className="boot-screen">
        <div className="boot-card">
          <span className="spinner" aria-hidden="true" />
          <span>در حال بارگذاری...</span>
        </div>
      </div>
    )
  }

  if (isAuthenticated) {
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
      <div className="login-form-pane">
        <div className="login-brand-mini">
          {branding.logo_url ? (
            <img className="logo-mark" src={branding.logo_url} alt={branding.org_name} />
          ) : (
            <span className="logo-placeholder" aria-hidden="true" />
          )}
          <span>{branding.org_name}</span>
        </div>

        <form className="login-form-inner" onSubmit={(e) => void onSubmit(e)}>
          <div className="login-heading">
            <h1>ورود به حساب کاربری</h1>
            <p>{branding.org_details || 'برای مدیریت و ارسال پیامک وارد شوید.'}</p>
          </div>

          {error ? (
            <div className="alert" role="alert">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{error}</span>
            </div>
          ) : null}

          <div className="login-form-fields">
            <label className="field">
              <span className="field-label">نام کاربری</span>
              <input
                ref={usernameRef}
                className="input-control"
                value={username}
                autoComplete="username"
                placeholder="مثال: admin"
                onChange={(e) => setUsername(e.target.value)}
                onKeyDown={onUsernameKeyDown}
              />
            </label>

            <label className="field">
              <span className="field-label">کلمه عبور</span>
              <div className="password-wrap">
                <input
                  ref={passwordRef}
                  className="input-control"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  autoComplete="current-password"
                  placeholder="کلمه عبور خود را وارد کنید"
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'مخفی کردن کلمه عبور' : 'نمایش کلمه عبور'}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.82 21.82 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </label>

            <button className="btn btn-primary login-btn" type="submit" disabled={submitting}>
              {submitting ? 'در حال ورود...' : 'ورود به پورتال'}
            </button>
          </div>
        </form>

        <div className="login-footer-note">
          دسترسی فقط برای کاربران مجاز {branding.org_name}
        </div>
      </div>

      <aside className="login-visual-pane" aria-hidden="true">
        <div>
          {branding.logo_url ? (
            <img className="login-visual-logo" src={branding.logo_url} alt="" />
          ) : (
            <div className="login-visual-logo logo-placeholder" />
          )}
        </div>

        <div className="login-visual-content">
          <h2>ارتباط پیامکی منظم، سریع و مطمئن با مخاطبان</h2>
          <p>
            مدیریت متمرکز ارسال پیامک‌های اطلاع‌رسانی، گروه‌بندی دفترچه تلفن، مشاهده گزارش ارسال‌ها و شخصی‌سازی نام و نشان موسسه در یک فضای ساده و حرفه‌ای.
          </p>
        </div>

        <div className="login-capabilities">
          <div className="login-capability-row">
            <span className="login-capability-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7A2.5 2.5 0 0 1 17.5 16H9l-4 3.2V16H6.5A2.5 2.5 0 0 1 4 13.5v-7Z" />
              </svg>
            </span>
            <span>ارسال هدفمند پیامک به یک مخاطب یا گروه‌های تعریف‌شده</span>
          </div>
          <div className="login-capability-row">
            <span className="login-capability-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7 4h10a2 2 0 0 1 2 2v14l-3-2-3 2-3-2-3 2V6a2 2 0 0 1 2-2Zm2 5h6M9 12h6" />
              </svg>
            </span>
            <span>سازمان‌دهی شماره‌ها و مدیریت سطوح دسترسی کاربران</span>
          </div>
          <div className="login-capability-row">
            <span className="login-capability-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 19V9m7 10V5m7 14v-7" />
              </svg>
            </span>
            <span>ثبت تاریخچه و پیگیری شفاف وضعیت هر پیامک ارسالی</span>
          </div>
        </div>
      </aside>
    </div>
  )
}
