import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { fetchMe } from '../api/client'
import { SessionActivity } from './SessionActivity'
import { useAuth } from './AuthContext'

export function ProtectedRoute() {
  const { isAuthenticated, loading } = useAuth()
  const location = useLocation()

  useEffect(() => {
    if (loading || !isAuthenticated) return
    void fetchMe().catch(() => {
      // نشست منقضی با رویداد سراسری به صفحه ورود هدایت می‌شود
    })
  }, [isAuthenticated, loading, location.pathname])

  if (loading) {
    return (
      <div className="boot-screen">
        <div className="boot-card">
          <span className="spinner" aria-hidden="true" />
          <span>در حال بارگذاری...</span>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return (
    <>
      <SessionActivity />
      <Outlet />
    </>
  )
}
