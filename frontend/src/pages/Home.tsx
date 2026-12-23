import { Link } from 'react-router-dom'
import { isAdminUser } from '../api/client'
import { useAuth } from '../auth/AuthContext'

const tiles = [
  {
    to: '/send',
    title: 'ارسال پیامک',
    desc: 'ارسال سریع پیام به یک شماره یا گروه‌های انتخاب‌شده از دفترچه تلفن.',
    primary: true,
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7A2.5 2.5 0 0 1 17.5 16H9l-4 3.2V16H6.5A2.5 2.5 0 0 1 4 13.5v-7Z" />
      </svg>
    ),
  },
  {
    to: '/contacts',
    title: 'دفترچه تلفن',
    desc: 'افزودن، ویرایش و دسته‌بندی شماره‌های مخاطبان.',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 4h10a2 2 0 0 1 2 2v14l-3-2-3 2-3-2-3 2V6a2 2 0 0 1 2-2Zm2 5h6M9 12h6" />
      </svg>
    ),
  },
  {
    to: '/reports',
    title: 'گزارش پیامک‌های ارسالی',
    desc: 'مشاهده تاریخچه ارسال‌ها و بررسی وضعیت تحویل پیام‌ها.',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 19V9m7 10V5m7 14v-7" />
      </svg>
    ),
  },
  {
    to: '/activity',
    title: 'لاگ فعالیت',
    adminOnly: true,
    desc: 'مشاهده ورود و خروج کاربران و تغییرات مخاطبان و حساب‌ها.',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 6h11M8 12h11M8 18h11M5 6h.01M5 12h.01M5 18h.01" />
      </svg>
    ),
  },
  {
    to: '/users',
    title: 'کاربران',
    adminOnly: true,
    desc: 'تعریف، ویرایش و کنترل دسترسی کاربران پورتال.',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11A3.5 3.5 0 1 0 9.5 4a3.5 3.5 0 0 0 0 7Zm11.5 8v-1a3.5 3.5 0 0 0-2.6-3.4M16.5 4.2a3.5 3.5 0 0 1 0 6.6" />
      </svg>
    ),
  },
  {
    to: '/settings',
    title: 'تنظیمات',
    adminOnly: true,
    desc: 'ویرایش نام و لوگوی موسسه و اطلاعات اتصال به پنل ملی‌پیامک.',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 15.5A3.5 3.5 0 1 0 12 8.5a3.5 3.5 0 0 0 0 7Zm7.4-3.5.1-1-2-.7a5.8 5.8 0 0 0-.5-1.2l1-1.8-1.4-1.4-1.8 1a5.8 5.8 0 0 0-1.2-.5L13 3h-2l-.7 2a5.8 5.8 0 0 0-1.2.5l-1.8-1L5.9 5.9l1 1.8a5.8 5.8 0 0 0-.5 1.2l-2 .7v2l2 .7c.1.4.3.8.5 1.2l-1 1.8 1.4 1.4 1.8-1c.4.2.8.4 1.2.5l.7 2h2l.7-2c.4-.1.8-.3 1.2-.5l1.8 1 1.4-1.4-1-1.8c.2-.4.4-.8.5-1.2l2-.7Z" />
      </svg>
    ),
  },
]

export function HomePage() {
  const { user, branding } = useAuth()
  const todayLabel = new Intl.DateTimeFormat('fa-IR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date())

  const displayName = user?.full_name || user?.username || 'کاربر گرامی'
  const visibleTiles = tiles.filter((tile) => !tile.adminOnly || isAdminUser(user))

  return (
    <section className="home-page">
      <div className="home-hero">
        <div className="home-hero-copy">
          <span className="home-kicker tabular-nums">{todayLabel}</span>
          <h2>خوش آمدید، {displayName}</h2>
          <p>{branding.org_details || 'از بخش‌های زیر برای مدیریت پیامک‌ها، مخاطبان و تنظیمات موسسه استفاده کنید.'}</p>
        </div>

        <div className="home-hero-actions">
          {isAdminUser(user) ? (
            <Link to="/settings" className="btn btn-secondary">
              تنظیمات موسسه
            </Link>
          ) : null}
          <Link to="/send" className="btn btn-primary">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 2 11 13" />
              <path d="m22 2-7 20-4-9-9-4 20-7Z" />
            </svg>
            <span>شروع ارسال پیامک</span>
          </Link>
        </div>
      </div>

      <div>
        <div className="section-heading">
          <h3>بخش‌های پورتال</h3>
          <span>دسترسی سریع به ماژول‌ها</span>
        </div>

        <div className="tile-grid">
          {visibleTiles.map((tile) => (
            <Link
              key={tile.to}
              to={tile.to}
              className={tile.primary ? 'home-tile primary-tile' : 'home-tile'}
            >
              <div className="tile-top">
                <span className="tile-icon">{tile.icon}</span>
                <svg
                  className="tile-arrow"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M19 12H5m6-6-6 6 6 6" />
                </svg>
              </div>
              <div className="tile-body">
                <strong>{tile.title}</strong>
                <span>{tile.desc}</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
