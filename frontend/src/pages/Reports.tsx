import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchSmsLogs, type SmsLog } from '../api/client'

function statusLabel(status: string): string {
  return status === 'sent' ? 'ارسال شده' : 'ناموفق'
}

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

export function ReportsPage() {
  const [logs, setLogs] = useState<SmsLog[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<SmsLog | null>(null)

  async function loadLogs() {
    setLoading(true)
    setError('')
    try {
      const data = await fetchSmsLogs()
      setLogs(data.logs || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خواندن گزارش پیامک‌ها انجام نشد.')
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
        log.recipient_name,
        log.recipient_phone,
        log.group_name,
        log.message,
        log.sender_name,
        statusLabel(log.status),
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
            <span>گزارش پیامک‌های ارسالی</span>
          </nav>
          <h2>گزارش پیامک‌های ارسالی</h2>
          <p>پیامک‌های ثبت‌شده پس از ارسال در این فهرست نمایش داده می‌شوند.</p>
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
            placeholder="نام، شماره، گروه یا متن پیام"
          />
        </label>

        <div className="simple-table-wrap">
          <table className="simple-table reports-table">
            <thead>
              <tr>
                <th>زمان</th>
                <th>نام گیرنده</th>
                <th>شماره</th>
                <th>گروه</th>
                <th>متن پیام</th>
                <th>فرستنده</th>
                <th>وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="simple-empty">در حال بارگذاری...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="simple-empty">پیامکی برای نمایش وجود ندارد.</td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr key={log.id} className="reports-row" onClick={() => setSelected(log)}>
                    <td className="tabular-nums">{formatLogDate(log.created_at)}</td>
                    <td>{log.recipient_name}</td>
                    <td className="ltr-cell">{log.recipient_phone}</td>
                    <td>{log.group_name}</td>
                    <td className="reports-message">{log.message}</td>
                    <td>{log.sender_name}</td>
                    <td>
                      <span className={log.status === 'sent' ? 'status-pill sent' : 'status-pill failed'}>
                        {statusLabel(log.status)}
                      </span>
                    </td>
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
            aria-labelledby="sms-log-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="sms-log-title">جزئیات پیامک</h3>
            <p>گیرنده: {selected.recipient_name} — {selected.recipient_phone}</p>
            <p>گروه: {selected.group_name || '—'}</p>
            <p>فرستنده: {selected.sender_name}</p>
            <p>زمان: {formatLogDate(selected.created_at)}</p>
            <p>وضعیت: {statusLabel(selected.status)}</p>
            {selected.provider_id ? <p>شناسه پنل: {selected.provider_id}</p> : null}
            {selected.error_message ? <p>خطا: {selected.error_message}</p> : null}
            <p className="reports-dialog-message">{selected.message}</p>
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
