import { Link } from 'react-router-dom'

type Props = {
  title: string
  description: string
}

export function PlaceholderPage({ title, description }: Props) {
  return (
    <section className="inner-page">
      <div className="page-header">
        <div>
          <nav className="page-breadcrumb" aria-label="مسیر صفحه">
            <Link to="/">صفحه اصلی</Link>
            <span aria-hidden="true">/</span>
            <span>{title}</span>
          </nav>
          <h2>{title}</h2>
        </div>
      </div>

      <div className="placeholder-card">
        <div className="placeholder-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <path d="M8 10h8M8 14h5" />
          </svg>
        </div>
        <h2>{title}</h2>
        <p>{description}</p>
        <span className="placeholder-note">جزئیات و فرم‌های این بخش در مرحله بعد تکمیل می‌شوند.</span>
        <Link className="btn btn-primary" to="/">
          بازگشت به صفحه اصلی
        </Link>
      </div>
    </section>
  )
}
