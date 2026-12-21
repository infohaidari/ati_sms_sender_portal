import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  createUser,
  fetchUser,
  updateUser,
  type AccessLevel,
} from '../api/client'

type Props = {
  mode: 'insert' | 'edit'
}

export function UserFormPage({ mode }: Props) {
  const navigate = useNavigate()
  const params = useParams()
  const userId = Number(params.id || 0)
  const isEdit = mode === 'edit'

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [accessLevel, setAccessLevel] = useState<AccessLevel>('operator')
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isEdit) return
    if (!userId) {
      setError('کاربر مورد نظر یافت نشد.')
      setLoading(false)
      return
    }

    let cancelled = false
    async function load() {
      try {
        const data = await fetchUser(userId)
        if (cancelled) return
        setFirstName(data.user.first_name)
        setLastName(data.user.last_name)
        setUsername(data.user.username)
        setAccessLevel(data.user.access_level)
        setPassword('')
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'خواندن اطلاعات کاربر انجام نشد.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [isEdit, userId])

  async function save() {
    setError('')
    if (!firstName.trim() || !lastName.trim() || !username.trim()) {
      setError('نام، نام خانوادگی و نام کاربری را وارد کنید.')
      return
    }
    if (!isEdit && !password) {
      setError('رمز عبور را وارد کنید.')
      return
    }

    const payload = {
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      username: username.trim(),
      password,
      access_level: accessLevel,
    }

    setSaving(true)
    try {
      if (isEdit) {
        await updateUser(userId, payload)
      } else {
        await createUser(payload)
      }
      navigate('/users')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت اطلاعات انجام نشد.')
    } finally {
      setSaving(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void save()
  }

  const title = isEdit ? 'ویرایش کاربر' : 'ثبت کاربر جدید'

  return (
    <section className="personnel-page">
      <form className="personnel-card" onSubmit={onSubmit}>
        <div className="personnel-card-header">
          <span>{title}</span>
          <div className="personnel-header-actions">
            <button
              type="button"
              className="personnel-check"
              onClick={() => {
                if (!saving) void save()
              }}
              aria-label="ثبت اطلاعات"
              title="ثبت اطلاعات"
              disabled={saving || loading}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="m8.5 12.5 2.5 2.5 4.5-5" />
              </svg>
            </button>
            <Link to="/users" className="personnel-close" aria-label="بستن" title="بازگشت به فهرست">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="m9 9 6 6M15 9l-6 6" />
              </svg>
            </Link>
          </div>
        </div>

        <div className="personnel-card-body">
          {error ? <div className="alert" role="alert">{error}</div> : null}
          {loading ? (
            <p className="personnel-empty">لطفا منتظر باشید ....</p>
          ) : (
            <>
              <div className="personnel-form-row">
                <label className="personnel-field">
                  <span>نام:</span>
                  <input
                    className="personnel-input"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </label>
                <label className="personnel-field">
                  <span>نام خانوادگی:</span>
                  <input
                    className="personnel-input"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </label>
                <label className="personnel-field">
                  <span>نام کاربری:</span>
                  <input
                    className="personnel-input"
                    value={username}
                    autoComplete="off"
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </label>
              </div>
              <div className="personnel-form-row">
                <label className="personnel-field">
                  <span>رمز عبور:</span>
                  <input
                    className="personnel-input"
                    type={isEdit ? 'password' : 'text'}
                    value={password}
                    autoComplete="new-password"
                    placeholder={isEdit ? 'برای حفظ رمز فعلی خالی بگذارید' : ''}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
                <label className="personnel-field">
                  <span>سطح دسترسی:</span>
                  <select
                    className="personnel-input"
                    value={accessLevel}
                    onChange={(e) => setAccessLevel(e.target.value as AccessLevel)}
                  >
                    <option value="admin">مدیر</option>
                    <option value="operator">اپراتور</option>
                  </select>
                </label>
              </div>
            </>
          )}
        </div>

        <div className="personnel-card-footer">
          <button className="btn btn-success btn-sm" type="submit" disabled={saving || loading}>
            {saving ? 'لطفا منتظر بمانید' : 'ثبت اطلاعات'}
          </button>
          <button
            className="btn btn-danger btn-sm"
            type="button"
            onClick={() => navigate('/users')}
            disabled={saving}
          >
            انصراف
          </button>
        </div>
      </form>
    </section>
  )
}
