import { FormEvent, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  createContact,
  createContactGroup,
  deleteContact,
  deleteContactGroup,
  fetchContactGroups,
  fetchContacts,
  renameContactGroup,
  updateContact,
  type ContactGroup,
  type PhoneContact,
} from '../api/client'

type ContactForm = {
  name: string
  phone: string
  title: string
  description: string
}

const EMPTY_CONTACT: ContactForm = { name: '', phone: '', title: '', description: '' }

export function ContactsPage() {
  const [groups, setGroups] = useState<ContactGroup[]>([])
  const [selectedGroupId, setSelectedGroupId] = useState(0)
  const [contacts, setContacts] = useState<PhoneContact[]>([])
  const [query, setQuery] = useState('')
  const [groupName, setGroupName] = useState('')
  const [renameName, setRenameName] = useState('')
  const [contactForm, setContactForm] = useState<ContactForm>(EMPTY_CONTACT)
  const [editingId, setEditingId] = useState(0)
  const [loadingGroups, setLoadingGroups] = useState(true)
  const [loadingContacts, setLoadingContacts] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [confirm, setConfirm] = useState<null | { type: 'group' | 'contact'; id: number; label: string }>(null)

  const selectedGroup = groups.find((group) => group.id === selectedGroupId) || null

  async function loadGroups(preferredId = 0) {
    setLoadingGroups(true)
    try {
      const data = await fetchContactGroups()
      const nextGroups = data.groups || []
      setGroups(nextGroups)
      const nextId =
        preferredId && nextGroups.some((group) => group.id === preferredId)
          ? preferredId
          : nextGroups[0]?.id || 0
      setSelectedGroupId(nextId)
      return nextId
    } finally {
      setLoadingGroups(false)
    }
  }

  async function loadContacts(groupId: number) {
    if (!groupId) {
      setContacts([])
      return
    }
    setLoadingContacts(true)
    try {
      const data = await fetchContacts(groupId)
      setContacts(data.contacts || [])
    } finally {
      setLoadingContacts(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    async function boot() {
      setError('')
      try {
        const groupId = await loadGroups()
        if (!cancelled) await loadContacts(groupId)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'خواندن دفترچه تلفن انجام نشد.')
      }
    }
    void boot()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    setRenameName(selectedGroup?.name || '')
    setEditingId(0)
    setContactForm(EMPTY_CONTACT)
    setQuery('')
  }, [selectedGroup?.id, selectedGroup?.name])

  const filtered = useMemo(() => {
    const q = query.trim()
    if (!q) return contacts
    return contacts.filter((contact) =>
      contact.name.includes(q) ||
      contact.phone.includes(q) ||
      (contact.title || '').includes(q) ||
      (contact.description || '').includes(q)
    )
  }, [contacts, query])

  async function onSelectGroup(id: number) {
    setError('')
    setMessage('')
    setSelectedGroupId(id)
    try {
      await loadContacts(id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خواندن مخاطبان انجام نشد.')
    }
  }

  async function onCreateGroup(e: FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')
    if (!groupName.trim()) {
      setError('نام گروه را وارد کنید.')
      return
    }
    setSaving(true)
    try {
      const data = await createContactGroup(groupName.trim())
      setGroupName('')
      setGroups(data.groups || [])
      setSelectedGroupId(data.group.id)
      await loadContacts(data.group.id)
      setMessage(data.message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت گروه انجام نشد.')
    } finally {
      setSaving(false)
    }
  }

  async function onRenameGroup(e: FormEvent) {
    e.preventDefault()
    if (!selectedGroup) return
    setError('')
    setMessage('')
    if (!renameName.trim()) {
      setError('نام گروه را وارد کنید.')
      return
    }
    setSaving(true)
    try {
      const data = await renameContactGroup(selectedGroup.id, renameName.trim())
      setGroups(data.groups || [])
      setMessage(data.message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تغییر نام گروه انجام نشد.')
    } finally {
      setSaving(false)
    }
  }

  async function onSaveContact(e: FormEvent) {
    e.preventDefault()
    if (!selectedGroupId) {
      setError('ابتدا یک گروه انتخاب کنید.')
      return
    }
    setError('')
    setMessage('')
    if (!contactForm.name.trim() || !contactForm.phone.trim()) {
      setError('نام و شماره مخاطب را وارد کنید.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        group_id: selectedGroupId,
        name: contactForm.name.trim(),
        phone: contactForm.phone.trim(),
        title: contactForm.title.trim(),
        description: contactForm.description.trim(),
      }
      const data = editingId ? await updateContact(editingId, payload) : await createContact(payload)
      setContactForm(EMPTY_CONTACT)
      setEditingId(0)
      await loadContacts(selectedGroupId)
      await loadGroups(selectedGroupId)
      setMessage(data.message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیره مخاطب انجام نشد.')
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!confirm) return
    setSaving(true)
    setError('')
    setMessage('')
    try {
      if (confirm.type === 'group') {
        const data = await deleteContactGroup(confirm.id)
        const nextGroups = data.groups || []
        setGroups(nextGroups)
        const nextId = nextGroups[0]?.id || 0
        setSelectedGroupId(nextId)
        await loadContacts(nextId)
        setMessage(data.message)
      } else {
        const data = await deleteContact(confirm.id)
        await loadContacts(selectedGroupId)
        await loadGroups(selectedGroupId)
        setMessage(data.message)
      }
      setConfirm(null)
    } catch (err) {
      setConfirm(null)
      setError(err instanceof Error ? err.message : 'حذف انجام نشد.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="inner-page">
      <div className="page-header">
        <div>
          <nav className="page-breadcrumb" aria-label="مسیر صفحه">
            <Link to="/">صفحه اصلی</Link>
            <span aria-hidden="true">/</span>
            <span>دفترچه تلفن</span>
          </nav>
          <h2>دفترچه تلفن</h2>
          <p>گروه‌ها و شماره‌های مخاطبان را اینجا نگهداری کنید.</p>
        </div>
      </div>

      {error ? <div className="alert" role="alert">{error}</div> : null}
      {message ? <div className="alert success" role="status">{message}</div> : null}

      <div className="contacts-layout">
        <aside className="panel-card">
          <h3>گروه‌ها</h3>
          <form className="inline-form" onSubmit={(e) => void onCreateGroup(e)}>
            <input
              className="input-control"
              value={groupName}
              placeholder="نام گروه جدید"
              onChange={(e) => setGroupName(e.target.value)}
            />
            <button className="btn btn-primary" type="submit" disabled={saving}>
              افزودن
            </button>
          </form>

          {loadingGroups ? (
            <p className="muted">در حال بارگذاری گروه‌ها...</p>
          ) : groups.length === 0 ? (
            <p className="muted">هنوز گروهی ثبت نشده است.</p>
          ) : (
            <ul className="group-list">
              {groups.map((group) => (
                <li key={group.id}>
                  <button
                    type="button"
                    className={group.id === selectedGroupId ? 'group-item active' : 'group-item'}
                    onClick={() => void onSelectGroup(group.id)}
                  >
                    <strong>{group.name}</strong>
                    <span>{group.contact_count ?? 0} مخاطب</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <div className="panel-card">
          {selectedGroup ? (
            <>
              <div className="contacts-toolbar">
                <h3>مخاطبان گروه {selectedGroup.name}</h3>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => setConfirm({ type: 'group', id: selectedGroup.id, label: selectedGroup.name })}
                >
                  حذف گروه
                </button>
              </div>

              <form className="inline-form" onSubmit={(e) => void onRenameGroup(e)}>
                <input
                  className="input-control"
                  value={renameName}
                  onChange={(e) => setRenameName(e.target.value)}
                />
                <button className="btn btn-secondary" type="submit" disabled={saving}>
                  ذخیره نام گروه
                </button>
              </form>

              <form className="contact-form-grid" onSubmit={(e) => void onSaveContact(e)}>
                <label className="field">
                  <span className="field-label">نام مخاطب</span>
                  <input
                    className="input-control"
                    value={contactForm.name}
                    onChange={(e) => setContactForm((prev) => ({ ...prev, name: e.target.value }))}
                  />
                </label>
                <label className="field">
                  <span className="field-label">شماره موبایل</span>
                  <input
                    className="input-control ltr-input"
                    value={contactForm.phone}
                    inputMode="tel"
                    onChange={(e) => setContactForm((prev) => ({ ...prev, phone: e.target.value }))}
                  />
                </label>
                <label className="field">
                  <span className="field-label">عنوان</span>
                  <input
                    className="input-control"
                    value={contactForm.title}
                    onChange={(e) => setContactForm((prev) => ({ ...prev, title: e.target.value }))}
                  />
                </label>
                <label className="field contact-description-field">
                  <span className="field-label">توضیحات</span>
                  <textarea
                    className="input-control"
                    rows={3}
                    value={contactForm.description}
                    onChange={(e) => setContactForm((prev) => ({ ...prev, description: e.target.value }))}
                  />
                </label>
                <div className="form-actions">
                  <button className="btn btn-primary" type="submit" disabled={saving}>
                    {editingId ? 'ذخیره ویرایش' : 'ثبت مخاطب'}
                  </button>
                  {editingId ? (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setEditingId(0)
                        setContactForm(EMPTY_CONTACT)
                      }}
                    >
                      انصراف
                    </button>
                  ) : null}
                </div>
              </form>

              <label className="field">
                <span className="field-label">جستجو</span>
                <input
                  className="input-control"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>

              <div className="simple-table-wrap">
                <table className="simple-table">
                  <thead>
                    <tr>
                      <th>نام</th>
                      <th>عنوان</th>
                      <th>شماره</th>
                      <th>توضیحات</th>
                      <th>عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingContacts ? (
                      <tr>
                        <td colSpan={5} className="simple-empty">در حال بارگذاری...</td>
                      </tr>
                    ) : filtered.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="simple-empty">مخاطبی برای نمایش وجود ندارد.</td>
                      </tr>
                    ) : (
                      filtered.map((contact) => (
                        <tr key={contact.id}>
                          <td>{contact.name}</td>
                          <td>{contact.title || '—'}</td>
                          <td className="ltr-cell">{contact.phone}</td>
                          <td className="contact-description-cell">{contact.description || '—'}</td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="btn btn-warning btn-sm"
                                onClick={() => {
                                  setEditingId(contact.id)
                                  setContactForm({
                                    name: contact.name,
                                    phone: contact.phone,
                                    title: contact.title || '',
                                    description: contact.description || '',
                                  })
                                }}
                              >
                                ویرایش
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => setConfirm({ type: 'contact', id: contact.id, label: contact.name })}
                              >
                                حذف
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="muted">برای ثبت مخاطب ابتدا یک گروه بسازید.</p>
          )}
        </div>
      </div>

      {confirm ? (
        <div className="personnel-dialog-backdrop" role="presentation">
          <div className="personnel-dialog" role="dialog" aria-modal="true" aria-labelledby="contacts-delete-title">
            <h3 id="contacts-delete-title">
              {confirm.type === 'group' ? 'آیا از حذف این گروه مطمئن هستید؟' : 'آیا از حذف این مخاطب مطمئن هستید؟'}
            </h3>
            <p>
              {confirm.label}
              {confirm.type === 'group' ? ' — مخاطبان این گروه هم حذف می‌شوند.' : ''}
            </p>
            <div className="personnel-dialog-actions">
              <button type="button" className="btn btn-danger" onClick={() => setConfirm(null)} disabled={saving}>
                خیر
              </button>
              <button type="button" className="btn btn-success" onClick={() => void confirmDelete()} disabled={saving}>
                {saving ? 'لطفا منتظر بمانید' : 'بله'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
