import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  createContact,
  fetchContactGroups,
  sendSingleSms,
  type ContactGroup,
} from '../api/client'

export function SendPage() {
  const navigate = useNavigate()
  const [groups, setGroups] = useState<ContactGroup[]>([])
  const [recipientName, setRecipientName] = useState('')
  const [groupId, setGroupId] = useState(0)
  const [recipientPhone, setRecipientPhone] = useState('')
  const [messageText, setMessageText] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [savingContact, setSavingContact] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [savePrompt, setSavePrompt] = useState<null | {
    name: string
    phone: string
    groupId: number
    groupName: string
  }>(null)
  const [reportPrompt, setReportPrompt] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const data = await fetchContactGroups()
        if (cancelled) return
        const nextGroups = data.groups || []
        setGroups(nextGroups)
        setGroupId(nextGroups[0]?.id || 0)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'خواندن گروه‌ها انجام نشد.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  function askReport() {
    setReportPrompt(true)
  }

  function closeSavePrompt() {
    setSavePrompt(null)
    askReport()
  }

  async function onSend(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess('')
    setReportPrompt(false)
    if (!recipientName.trim()) {
      setError('نام گیرنده را وارد کنید.')
      return
    }
    if (!groupId) {
      setError('گروه گیرندگان را انتخاب کنید.')
      return
    }
    if (!recipientPhone.trim()) {
      setError('شماره گیرنده را وارد کنید.')
      return
    }
    if (!messageText.trim()) {
      setError('متن پیام را وارد کنید.')
      return
    }

    setSending(true)
    try {
      const result = await sendSingleSms({
        recipient_name: recipientName.trim(),
        group_id: groupId,
        recipient_phone: recipientPhone.trim(),
        message: messageText.trim(),
      })
      setSuccess(result.message || 'پیامک با موفقیت ارسال شد.')
      if (!result.contact_exists) {
        setSavePrompt({
          name: result.recipient_name,
          phone: result.recipient_phone,
          groupId: result.group_id,
          groupName: result.group_name,
        })
      } else {
        askReport()
      }
    } catch (err) {
      setSuccess('')
      setError(err instanceof Error ? err.message : 'ارسال پیامک انجام نشد.')
    } finally {
      setSending(false)
    }
  }

  async function confirmSaveContact() {
    if (!savePrompt) return
    setSavingContact(true)
    setError('')
    try {
      await createContact({
        group_id: savePrompt.groupId,
        name: savePrompt.name,
        phone: savePrompt.phone,
      })
      setSuccess('پیامک ارسال شد و اطلاعات گیرنده در دفترچه تلفن ذخیره شد.')
      closeSavePrompt()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیره مخاطب انجام نشد.')
    } finally {
      setSavingContact(false)
    }
  }

  return (
    <section className="inner-page">
      <div className="page-header">
        <div>
          <nav className="page-breadcrumb" aria-label="مسیر صفحه">
            <Link to="/">صفحه اصلی</Link>
            <span aria-hidden="true">/</span>
            <span>ارسال پیامک</span>
          </nav>
          <h2>ارسال پیامک تکی</h2>
          <p>پیام را برای یک گیرنده ارسال کنید. ارسال گروهی در مرحله بعد اضافه می‌شود.</p>
        </div>
      </div>

      <form className="panel-card send-card" onSubmit={(e) => void onSend(e)}>
        {error ? <div className="alert" role="alert">{error}</div> : null}
        {success ? <div className="alert success" role="status">{success}</div> : null}

        {loading ? (
          <p className="muted">در حال بارگذاری گروه‌ها...</p>
        ) : groups.length === 0 ? (
          <p>
            هنوز گروهی در دفترچه تلفن نیست.{' '}
            <Link to="/contacts">ابتدا یک گروه بسازید.</Link>
          </p>
        ) : (
          <>
            <label className="field">
              <span className="field-label">نام گیرنده</span>
              <input
                className="input-control"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
              />
            </label>

            <label className="field">
              <span className="field-label">گروه گیرندگان</span>
              <select
                className="input-control"
                value={groupId || ''}
                onChange={(e) => setGroupId(Number(e.target.value))}
              >
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field-label">شماره گیرنده</span>
              <input
                className="input-control ltr-input"
                value={recipientPhone}
                inputMode="tel"
                onChange={(e) => setRecipientPhone(e.target.value)}
              />
            </label>

            <label className="field">
              <span className="field-label">متن پیام</span>
              <textarea
                className="input-control send-message"
                rows={6}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
              />
            </label>

            <div className="form-actions">
              <button className="btn btn-primary" type="submit" disabled={sending}>
                {sending ? 'در حال ارسال...' : 'ارسال پیامک'}
              </button>
              <Link className="btn btn-secondary" to="/">
                بازگشت به صفحه اصلی
              </Link>
            </div>
          </>
        )}
      </form>

      {savePrompt ? (
        <div className="personnel-dialog-backdrop" role="presentation">
          <div className="personnel-dialog" role="dialog" aria-modal="true" aria-labelledby="save-contact-title">
            <h3 id="save-contact-title">آیا می‌خواهید اطلاعات گیرنده در دفترچه تلفن ذخیره شود؟</h3>
            <p>
              {savePrompt.name} — {savePrompt.phone} — گروه {savePrompt.groupName}
            </p>
            <div className="personnel-dialog-actions">
              <button
                type="button"
                className="btn btn-danger"
                onClick={closeSavePrompt}
                disabled={savingContact}
              >
                خیر
              </button>
              <button
                type="button"
                className="btn btn-success"
                onClick={() => void confirmSaveContact()}
                disabled={savingContact}
              >
                {savingContact ? 'لطفا منتظر بمانید' : 'بله'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {reportPrompt ? (
        <div className="personnel-dialog-backdrop" role="presentation">
          <div className="personnel-dialog" role="dialog" aria-modal="true" aria-labelledby="view-report-title">
            <h3 id="view-report-title">آیا می‌خواهید گزارش ارسال انجام‌شده را ببینید؟</h3>
            <p>در صورت تأیید، صفحه گزارش پیامک‌های ارسالی باز می‌شود.</p>
            <div className="personnel-dialog-actions">
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setReportPrompt(false)}
              >
                خیر
              </button>
              <button
                type="button"
                className="btn btn-success"
                onClick={() => navigate('/reports')}
              >
                بله
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
