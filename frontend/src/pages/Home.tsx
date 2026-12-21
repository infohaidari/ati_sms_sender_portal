import { Link } from 'react-router-dom'

const tiles = [
  {
    to: '/send',
    title: 'ارسال پیامک',
    desc: 'ارسال پیام به یک یا چند مخاطب',
    tone: 'teal',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7A2.5 2.5 0 0 1 17.5 16H9l-4 3.2V16H6.5A2.5 2.5 0 0 1 4 13.5v-7Z" />
      </svg>
    ),
  },
  {
    to: '/contacts',
    title: 'دفترچه تلفن',
    desc: 'مدیریت شماره‌ها و گروه‌های مخاطب',
    tone: 'blue',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 4h10a2 2 0 0 1 2 2v14l-3-2-3 2-3-2-3 2V6a2 2 0 0 1 2-2Zm2 5h6M9 12h6" />
      </svg>
    ),
  },
  {
    to: '/reports',
    title: 'گزارش پیامک‌های ارسالی',
    desc: 'مشاهده تاریخچه و وضعیت ارسال‌ها',
    tone: 'amber',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 19V9m7 10V5m7 14v-7" />
      </svg>
    ),
  },
  {
    to: '/users',
    title: 'کاربران',
    desc: 'تعریف و مدیریت کاربران پورتال',
    tone: 'violet',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11A3.5 3.5 0 1 0 9.5 4a3.5 3.5 0 0 0 0 7Zm11.5 8v-1a3.5 3.5 0 0 0-2.6-3.4M16.5 4.2a3.5 3.5 0 0 1 0 6.6" />
      </svg>
    ),
  },
  {
    to: '/settings',
    title: 'تنظیمات',
    desc: 'نام، مشخصات و آرم موسسه',
    tone: 'slate',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 15.5A3.5 3.5 0 1 0 12 8.5a3.5 3.5 0 0 0 0 7Zm7.4-3.5.1-1-2-.7a5.8 5.8 0 0 0-.5-1.2l1-1.8-1.4-1.4-1.8 1a5.8 5.8 0 0 0-1.2-.5L13 3h-2l-.7 2a5.8 5.8 0 0 0-1.2.5l-1.8-1L5.9 5.9l1 1.8a5.8 5.8 0 0 0-.5 1.2l-2 .7v2l2 .7c.1.4.3.8.5 1.2l-1 1.8 1.4 1.4 1.8-1c.4.2.8.4 1.2.5l.7 2h2l.7-2c.4-.1.8-.3 1.2-.5l1.8 1 1.4-1.4-1-1.8c.2-.4.4-.8.5-1.2l2-.7Z" />
      </svg>
    ),
  },
]

export function HomePage() {
  return (
    <section className="home-page">
      <div className="home-intro">
        <h2>صفحه اصلی</h2>
        <p>بخش مورد نظر را انتخاب کنید.</p>
      </div>
      <div className="tile-grid">
        {tiles.map((tile) => (
          <Link key={tile.to} to={tile.to} className={'home-tile tone-' + tile.tone}>
            <span className="tile-icon">{tile.icon}</span>
            <strong>{tile.title}</strong>
            <span>{tile.desc}</span>
          </Link>
        ))}
      </div>
    </section>
  )
}
