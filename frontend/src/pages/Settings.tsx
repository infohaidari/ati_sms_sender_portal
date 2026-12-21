import { FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchSettings, saveSettings } from '../api/client'
import { useAuth } from '../auth/AuthContext'

export function SettingsPage() {
  const { branding, setBranding } = useAuth()
  const [orgName, setOrgName] = useState(branding.org_name)
  const [orgDetails, setOrgDetails] = useState(branding.org_details)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [preview, setPreview] = useState(branding.logo_url)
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
        setOrgName(data.org_name)
        setOrgDetails(data.org_details)
        setPreview(data.logo_url)
        setBranding(data)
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

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')
    if (!orgName.trim()) {
      setError('نام موسسه را وارد کنید.')
      return
    }
    const form = new FormData()
    form.append('org_name', orgName.trim())
    form.append('org_details', orgDetails.trim())
    if (logoFile) form.append('logo', logoFile)

    setSaving(true)
    try {
      const data = await saveSettings(form)
      setBranding(data)
      setPreview(data.logo_url)
      setLogoFile(null)
      setMessage('تنظیمات ذخیره شد.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیره تنظیمات انجام نشد.')
    } finally {
      setSaving(false)
    }
  }

  if (!loaded) {
    return (
      <section className="inner-page">
        <div className="inner-card">
          <h2>تنظیمات</h2>
          <p>در حال خواندن تنظیمات...</p>
        </div>
      </section>
    )
  }

  return (
    <section className="inner-page">
      <form className="inner-card settings-form" onSubmit={(e) => void onSubmit(e)}>
        <h2>تنظیمات</h2>
        <p>نام، مشخصات و آرم موسسه در صفحه ورود و بالای برنامه از همین بخش خوانده می‌شود.</p>
        {error ? <div className="alert">{error}</div> : null}
        {message ? <div className="alert success">{message}</div> : null}

        <div className="logo-preview-row">
          {preview ? <img src={preview} alt="پیش‌نمایش آرم" /> : <div className="login-logo placeholder" />}
          <label className="field">
            <span>آرم موسسه</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>

        <label className="field">
          <span>نام موسسه</span>
            <input id="org_name" value={orgName} onChange={(e) => setOrgName(e.target.value)} />
        </label>
        <label className="field">
          <span>مشخصات موسسه</span>
          <input
            id="org_details"
            value={orgDetails}
            onChange={(e) => setOrgDetails(e.target.value)}
            placeholder="مثلاً پورتال ارسال پیامک"
          />
        </label>

        <div className="form-actions">
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات'}
          </button>
          <Link className="btn btn-ghost" to="/">
            بازگشت به صفحه اصلی
          </Link>
        </div>
      </form>
    </section>
  )
}
