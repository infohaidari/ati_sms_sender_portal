import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchActivityLogs, type ActivityLog } from '../api/client'

function formatLogDate(value: string): string {
  const date = new Date(value.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function actorLabel(log: ActivityLog): string {
  const name = log.full_name.trim()
  if (name !== '') return name
  return log.username || '—'
}

function deviceTypeLabel(value: string | undefined): string {
  if (value === 'mobile') return 'موبایل'
  if (value === 'tablet') return 'تبلت'
  if (value === 'bot') return 'ربات'
  if (value === 'desktop') return 'رایانه'
  return value || '—'
}

function browserLabel(log: ActivityLog): string {
  const name = (log.browser_name || '').trim()
  const version = (log.browser_version || '').trim()
  if (name && version) return `${name} ${version}`
  return name || '—'
}

function osLabel(log: ActivityLog): string {
  const name = (log.os_name || '').trim()
  const version = (log.os_version || '').trim()
  if (name && version) return `${name} ${version}`
  return name || '—'
}

export function ActivityLogPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<ActivityLog | null>(null)

  async function loadLogs() {
    setLoading(true)
    setError('')
    try {
      const data = await fetchActivityLogs()
      setLogs(data.logs || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خواندن لاگ فعالیت انجام نشد.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadLogs()
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim()
    if (!q) return logs
    return logs.filter((log) => {
      const haystack = [
        actorLabel(log),
        log.username,
        log.action_label,
        log.description,
        log.ip_address,
        log.browser_name,
        log.browser_version,
        log.os_name,
        log.os_version,
        log.device_type,
        log.client_language,
        log.client_timezone,
        log.client_platform,
        log.accept_language,
        log.user_agent_raw,
      ].join(' ')
      return haystack.includes(q)
    })
  }, [logs, query])

  return (
    <section className="inner-page">
      <div className="page-header">
        <div>
          <nav className="page-breadcrumb" aria-label="مسیر صفحه">
            <Link to="/">صفحه اصلی</Link>
            <span aria-hidden="true">/</span>
            <span>لاگ فعالیت</span>
          </nav>
          <h2>لاگ فعالیت کاربران</h2>
          <p>ورود موفق و ناموفق، خروج، تغییرات دفترچه تلفن و کاربران، و مشاهده گزارش پیامک همراه با اطلاعات مرورگر ثبت می‌شود.</p>
        </div>
      </div>

      <div className="panel-card">
        {error ? <div className="alert" role="alert">{error}</div> : null}

        <label className="field">
          <span className="field-label">جستجو</span>
          <input
            className="input-control"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="کاربر، عملیات، شرح، IP، مرورگر یا سیستم‌عامل"
          />
        </label>

        <div className="simple-table-wrap">
          <table className="simple-table reports-table activity-table">
            <thead>
              <tr>
                <th>زمان</th>
                <th>کاربر</th>
                <th>عملیات</th>
                <th>شرح</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="simple-empty">در حال بارگذاری...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="simple-empty">رکوردی برای نمایش وجود ندارد.</td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr key={log.id} className="reports-row" onClick={() => setSelected(log)}>
                    <td className="tabular-nums">{formatLogDate(log.created_at)}</td>
                    <td>{actorLabel(log)}</td>
                    <td>{log.action_label}</td>
                    <td className="reports-message">{log.description}</td>
                    <td className="ltr-cell">{log.ip_address || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected ? (
        <div className="personnel-dialog-backdrop" role="presentation" onClick={() => setSelected(null)}>
          <div
            className="personnel-dialog reports-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="activity-log-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="activity-log-title">جزئیات فعالیت</h3>
            <p>زمان: {formatLogDate(selected.created_at)}</p>
            <p>کاربر: {actorLabel(selected)}</p>
            <p>نام کاربری: {selected.username || '—'}</p>
            <p>عملیات: {selected.action_label}</p>
            <p>IP: {selected.ip_address || '—'}</p>
            <p>مرورگر: {browserLabel(selected)}</p>
            <p>سیستم‌عامل: {osLabel(selected)}</p>
            <p>نوع دستگاه: {deviceTypeLabel(selected.device_type)}</p>
            <p>زبان مرورگر: {selected.client_language || selected.accept_language || '—'}</p>
            <p>منطقه زمانی: {selected.client_timezone || '—'}</p>
            <p>اندازه صفحه: {selected.client_screen || '—'}</p>
            <p>سکو: {selected.client_platform || '—'}</p>
            {selected.user_agent_raw ? (
              <p className="reports-dialog-message ltr-cell">User-Agent: {selected.user_agent_raw}</p>
            ) : null}
            <p className="reports-dialog-message">{selected.description}</p>
            <div className="personnel-dialog-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setSelected(null)}>
                بستن
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
