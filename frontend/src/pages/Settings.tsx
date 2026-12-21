import { FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchSettings, saveInstituteSettings, saveSmsSettings, type SmsSettings } from '../api/client'
import { useAuth } from '../auth/AuthContext'

type SettingsTab = 'institute' | 'sms'

const DEFAULT_SMS_URL = 'http://api.payamak-panel.com/post/send.asmx'

const EMPTY_SMS: SmsSettings = {
  txt_sms_user_name_maktabsoft: '',
  txt_sms_password_maktabsoft: '',
  txt_sms_source_maktabsoft: '',
  txt_sms_url_send_maktabsoft: DEFAULT_SMS_URL,
}

function AlertIcon({ success = false }: { success?: boolean }) {
  if (success) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  )
}

export function SettingsPage() {
  const { branding, setBranding } = useAuth()
  const [tab, setTab] = useState<SettingsTab>('institute')
  const [orgName, setOrgName] = useState(branding.org_name)
  const [orgDetails, setOrgDetails] = useState(branding.org_details)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [preview, setPreview] = useState(branding.logo_url)
  const [sms, setSms] = useState<SmsSettings>(EMPTY_SMS)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const data = await fetchSettings()
        if (cancelled) return
        setOrgName(data.institute.org_name)
        setOrgDetails(data.institute.org_details)
        setPreview(data.institute.logo_url)
        setBranding(data.institute)
        setSms({
          ...EMPTY_SMS,
          ...data.sms,
          txt_sms_url_send_maktabsoft: data.sms.txt_sms_url_send_maktabsoft || DEFAULT_SMS_URL,
        })
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'خواندن تنظیمات انجام نشد.')
      } finally {
        if (!cancelled) setLoaded(true)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [setBranding])

  useEffect(() => {
    if (!logoFile) return
    const url = URL.createObjectURL(logoFile)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [logoFile])

  function switchTab(next: SettingsTab) {
    setTab(next)
    setError('')
    setMessage('')
  }

  async function onSaveInstitute(e: FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')
    if (!orgName.trim()) {
      setError('نام موسسه را وارد کنید.')
      return
    }
    const form = new FormData()
    form.append('org_name', orgName.trim())
    if (logoFile) form.append('logo', logoFile)

    setSaving(true)
    try {
      const data = await saveInstituteSettings(form)
      setBranding(data.institute)
      setOrgName(data.institute.org_name)
      setOrgDetails(data.institute.org_details)
      setPreview(data.institute.logo_url)
      setLogoFile(null)
      setMessage('تنظیمات موسسه با موفقیت ذخیره شد.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیره تنظیمات انجام نشد.')
    } finally {
      setSaving(false)
    }
  }

  async function onSaveSms(e: FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')
    if (!sms.txt_sms_user_name_maktabsoft.trim()) {
      setError('نام کاربری پنل ملی‌پیامک را وارد کنید.')
      return
    }
    if (!sms.txt_sms_password_maktabsoft) {
      setError('رمز عبور پنل ملی‌پیامک را وارد کنید.')
      return
    }
    if (!sms.txt_sms_source_maktabsoft.trim()) {
      setError('شماره مبدا را وارد کنید.')
      return
    }

    setSaving(true)
    try {
      const data = await saveSmsSettings({
        txt_sms_user_name_maktabsoft: sms.txt_sms_user_name_maktabsoft.trim(),
        txt_sms_password_maktabsoft: sms.txt_sms_password_maktabsoft,
        txt_sms_source_maktabsoft: sms.txt_sms_source_maktabsoft.trim(),
        txt_sms_url_send_maktabsoft: sms.txt_sms_url_send_maktabsoft.trim() || DEFAULT_SMS_URL,
      })
      setSms({
        ...EMPTY_SMS,
        ...data.sms,
        txt_sms_url_send_maktabsoft: data.sms.txt_sms_url_send_maktabsoft || DEFAULT_SMS_URL,
      })
      setMessage('تنظیمات اپراتور پیامک با موفقیت ذخیره شد.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیره تنظیمات انجام نشد.')
    } finally {
      setSaving(false)
    }
  }

  if (!loaded) {
    return (
      <section className="inner-page">
        <div className="panel-card">
          <div className="user-meta">
            <span className="spinner" aria-hidden="true" />
            <span>در حال خواندن تنظیمات...</span>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="inner-page">
      <div className="page-header">
        <div>
          <nav className="page-breadcrumb" aria-label="مسیر صفحه">
            <Link to="/">صفحه اصلی</Link>
            <span aria-hidden="true">/</span>
            <span>تنظیمات</span>
          </nav>
          <h2>تنظیمات</h2>
          <p>نام و لوگوی موسسه و اطلاعات اتصال به پنل ملی‌پیامک از همین بخش خوانده می‌شود.</p>
        </div>
      </div>

      <div className="settings-tabs" role="tablist" aria-label="بخش‌های تنظیمات">
        <button
          type="button"
          role="tab"
          id="tab-institute"
          aria-selected={tab === 'institute'}
          aria-controls="panel-institute"
          className={tab === 'institute' ? 'settings-tab active' : 'settings-tab'}
          onClick={() => switchTab('institute')}
        >
          موسسه
        </button>
        <button
          type="button"
          role="tab"
          id="tab-sms"
          aria-selected={tab === 'sms'}
          aria-controls="panel-sms"
          className={tab === 'sms' ? 'settings-tab active' : 'settings-tab'}
          onClick={() => switchTab('sms')}
        >
          اپراتور پیامک
        </button>
      </div>

      {tab === 'institute' ? (
        <div className="settings-layout" role="tabpanel" id="panel-institute" aria-labelledby="tab-institute">
          <form className="panel-card" onSubmit={(e) => void onSaveInstitute(e)}>
            {error ? (
              <div className="alert" role="alert">
                <AlertIcon />
                <span>{error}</span>
              </div>
            ) : null}

            {message ? (
              <div className="alert success" role="status">
                <AlertIcon success />
                <span>{message}</span>
              </div>
            ) : null}

            <div className="logo-upload-area">
              <div className="logo-upload-preview">
                {preview ? (
                  <img src={preview} alt="پیش‌نمایش لوگو" />
                ) : (
                  <div className="logo-placeholder" style={{ width: '100%', height: '100%', borderRadius: 10 }} />
                )}
              </div>
              <div className="logo-upload-controls">
                <span className="field-label">لوگوی موسسه</span>
                <label className="file-trigger">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  <span>{logoFile ? logoFile.name : 'انتخاب تصویر جدید'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                  />
                </label>
                <span className="logo-upload-hint">
                  فرمت‌های مجاز: PNG، JPG، WEBP یا SVG · حداکثر ۲ مگابایت
                </span>
              </div>
            </div>

            <label className="field">
              <span className="field-label">نام موسسه</span>
              <input
                id="org_name"
                className="input-control"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
              />
            </label>

            <div className="form-actions">
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? 'در حال ذخیره...' : 'ذخیره'}
              </button>
              <Link className="btn btn-secondary" to="/">
                بازگشت به صفحه اصلی
              </Link>
            </div>
          </form>

          <aside className="panel-card">
            <h3>پیش‌نمایش زنده</h3>
            <div className="preview-frame">
              <div className="preview-topbar">
                {preview ? (
                  <img src={preview} alt="" />
                ) : (
                  <span className="preview-fallback logo-placeholder" />
                )}
                <div>
                  <strong>{orgName.trim() || 'نام موسسه'}</strong>
                  <span>{orgDetails.trim() || 'پورتال ارسال پیامک'}</span>
                </div>
              </div>
              <div className="preview-body">
                {preview ? (
                  <img src={preview} alt="" />
                ) : (
                  <span className="preview-fallback-lg logo-placeholder" />
                )}
                <strong>{orgName.trim() || 'نام موسسه'}</strong>
                <span>{orgDetails.trim() || 'ورود به پورتال ارسال پیامک'}</span>
              </div>
            </div>
          </aside>
        </div>
      ) : (
        <form
          className="panel-card settings-sms-card"
          role="tabpanel"
          id="panel-sms"
          aria-labelledby="tab-sms"
          onSubmit={(e) => void onSaveSms(e)}
        >
          {error ? (
            <div className="alert" role="alert">
              <AlertIcon />
              <span>{error}</span>
            </div>
          ) : null}

          {message ? (
            <div className="alert success" role="status">
              <AlertIcon success />
              <span>{message}</span>
            </div>
          ) : null}

          <p className="settings-sms-note">این پورتال پیامک را فقط از طریق ملی‌پیامک ارسال می‌کند.</p>

          <label className="field">
            <span className="field-label">نام کاربری پنل ملی‌پیامک</span>
            <input
              id="txt_sms_user_name_maktabsoft"
              className="input-control ltr-input"
              value={sms.txt_sms_user_name_maktabsoft}
              onChange={(e) => setSms((prev) => ({ ...prev, txt_sms_user_name_maktabsoft: e.target.value }))}
              autoComplete="off"
            />
          </label>

          <label className="field">
            <span className="field-label">رمز عبور پنل ملی‌پیامک</span>
            <input
              id="txt_sms_password_maktabsoft"
              className="input-control ltr-input"
              type="password"
              value={sms.txt_sms_password_maktabsoft}
              onChange={(e) => setSms((prev) => ({ ...prev, txt_sms_password_maktabsoft: e.target.value }))}
              autoComplete="new-password"
            />
          </label>

          <label className="field">
            <span className="field-label">شماره مبدا</span>
            <input
              id="txt_sms_source_maktabsoft"
              className="input-control ltr-input"
              value={sms.txt_sms_source_maktabsoft}
              onChange={(e) => setSms((prev) => ({ ...prev, txt_sms_source_maktabsoft: e.target.value }))}
              inputMode="tel"
            />
          </label>

          <label className="field">
            <span className="field-label">آدرس سرور</span>
            <input
              id="txt_sms_url_send_maktabsoft"
              className="input-control ltr-input"
              value={sms.txt_sms_url_send_maktabsoft}
              onChange={(e) => setSms((prev) => ({ ...prev, txt_sms_url_send_maktabsoft: e.target.value }))}
            />
          </label>

          <div className="form-actions">
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? 'در حال ذخیره...' : 'ذخیره'}
            </button>
            <Link className="btn btn-secondary" to="/">
              بازگشت به صفحه اصلی
            </Link>
          </div>
        </form>
      )}
    </section>
  )
}
