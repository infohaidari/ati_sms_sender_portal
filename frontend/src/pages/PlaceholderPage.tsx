import { Link } from 'react-router-dom'

type Props = {
  title: string
  description: string
}

export function PlaceholderPage({ title, description }: Props) {
  return (
    <section className="inner-page">
      <div className="inner-card">
        <h2>{title}</h2>
        <p>{description}</p>
        <p className="muted">جزئیات این بخش در مرحله بعد تکمیل می‌شود.</p>
        <Link className="btn btn-primary" to="/">
          بازگشت به صفحه اصلی
        </Link>
      </div>
    </section>
  )
}
