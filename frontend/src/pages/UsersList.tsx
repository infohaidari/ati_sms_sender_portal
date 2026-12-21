import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  accessLevelLabel,
  deleteUsers,
  fetchUsers,
  type PortalUser,
} from '../api/client'

export function UsersListPage() {
  const navigate = useNavigate()
  const [users, setUsers] = useState<PortalUser[]>([])
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function loadUsers() {
    setLoading(true)
    setError('')
    try {
      const data = await fetchUsers()
      setUsers(data.Rows || [])
      setSelectedIds([])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خواندن فهرست کاربران انجام نشد.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadUsers()
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim()
    if (!q) return users
    return users.filter((user) => {
      const haystack = [
        user.first_name,
        user.last_name,
        user.username,
        accessLevelLabel(user.access_level),
      ].join(' ')
      return haystack.includes(q)
    })
  }, [users, query])

  const selectedUsers = users.filter((user) => selectedIds.includes(user.id))

  function toggleRow(id: number, additive: boolean) {
    setSelectedIds((prev) => {
      if (additive) {
        return prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      }
      return prev.length === 1 && prev[0] === id ? [] : [id]
    })
  }

  function onEdit() {
    if (selectedIds.length !== 1) {
      window.alert('جهت ویرایش کاربر لطفا یک کاربر را انتخاب نمایید')
      return
    }
    navigate('/users/' + selectedIds[0] + '/edit')
  }

  function onDelete() {
    if (selectedIds.length === 0) {
      window.alert('جهت حذف کاربر لطفا یک کاربر را انتخاب نمایید')
      return
    }
    setConfirmOpen(true)
  }

  async function confirmDelete() {
    setDeleting(true)
    setError('')
    try {
      await deleteUsers(selectedIds)
      setConfirmOpen(false)
      await loadUsers()
    } catch (err) {
      setConfirmOpen(false)
      setError(err instanceof Error ? err.message : 'حذف کاربر انجام نشد.')
    } finally {
      setDeleting(false)
    }
  }

  const selectedNames = selectedUsers
    .map((user) => (user.first_name + ' ' + user.last_name).trim() || user.username)
    .join(' ، ')

  return (
    <section className="personnel-page">
      <div className="personnel-card">
        <div className="personnel-card-header">
          <span>کاربران</span>
          <Link to="/" className="personnel-close" aria-label="بستن" title="بازگشت به صفحه اصلی">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="m9 9 6 6M15 9l-6 6" />
            </svg>
          </Link>
        </div>

        <div className="personnel-card-body">
          {error ? <div className="alert" role="alert">{error}</div> : null}

          <div className="personnel-toolbar">
            <div className="personnel-btn-group" role="group" aria-label="عملیات کاربران">
              <button type="button" className="btn btn-success" onClick={() => navigate('/users/new')}>
                ثبت کاربر جدید
              </button>
              <button type="button" className="btn btn-warning" onClick={onEdit}>
                ویرایش کاربر
              </button>
              <button type="button" className="btn btn-danger" onClick={onDelete}>
                حذف کاربر
              </button>
            </div>
          </div>

          <label className="personnel-search">
            <span>جستجو :</span>
            <input
              className="personnel-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>

          <div className="personnel-table-wrap">
            <table className="personnel-table">
              <thead>
                <tr>
                  <th>نام</th>
                  <th>نام خانوادگی</th>
                  <th>نام کاربری</th>
                  <th>سطح دسترسی</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={4} className="personnel-empty">لطفا منتظر باشید ....</td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="personnel-empty">رکوردی برای نمایش وجود ندارد</td>
                  </tr>
                ) : (
                  filtered.map((user) => {
                    const selected = selectedIds.includes(user.id)
                    return (
                      <tr
                        key={user.id}
                        className={selected ? 'selected' : undefined}
                        onClick={(e) => toggleRow(user.id, e.ctrlKey || e.metaKey)}
                      >
                        <td>{user.first_name}</td>
                        <td>{user.last_name}</td>
                        <td>{user.username}</td>
                        <td>{accessLevelLabel(user.access_level)}</td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {confirmOpen ? (
        <div className="personnel-dialog-backdrop" role="presentation">
          <div className="personnel-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title">
            <h3 id="delete-title">آیا از حذف کاربران زیر مطمئن هستید؟</h3>
            <p>{selectedNames}</p>
            <div className="personnel-dialog-actions">
              <button type="button" className="btn btn-danger" onClick={() => setConfirmOpen(false)} disabled={deleting}>
                خیر
              </button>
              <button type="button" className="btn btn-success" onClick={() => void confirmDelete()} disabled={deleting}>
                {deleting ? 'لطفا منتظر بمانید' : 'بله'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
