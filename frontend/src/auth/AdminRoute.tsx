import { Navigate, Outlet } from 'react-router-dom'
import { isAdminUser } from '../api/client'
import { useAuth } from './AuthContext'

export function AdminRoute() {
  const { user, loading } = useAuth()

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

  if (!isAdminUser(user)) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}
