import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { AdminRoute } from './auth/AdminRoute'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { AppShell } from './layout/AppShell'
import { HomePage } from './pages/Home'
import { LoginPage } from './pages/Login'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { SettingsPage } from './pages/Settings'
import { UserFormPage } from './pages/UserForm'
import { UsersListPage } from './pages/UsersList'
import { routerBasename } from './utils/baseUrl'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename={routerBasename()}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/" element={<HomePage />} />
              <Route
                path="/send"
                element={
                  <PlaceholderPage
                    title="ارسال پیامک"
                    description="از این بخش پیامک برای مخاطبان ارسال می‌شود."
                  />
                }
              />
              <Route
                path="/contacts"
                element={
                  <PlaceholderPage
                    title="دفترچه تلفن"
                    description="از این بخش مخاطبان و شماره‌ها نگهداری می‌شوند."
                  />
                }
              />
              <Route
                path="/reports"
                element={
                  <PlaceholderPage
                    title="گزارش پیامک‌های ارسالی"
                    description="از این بخش تاریخچه پیامک‌های ارسال‌شده مشاهده می‌شود."
                  />
                }
              />
              <Route element={<AdminRoute />}>
                <Route path="/users" element={<UsersListPage />} />
                <Route path="/users/new" element={<UserFormPage mode="insert" />} />
                <Route path="/users/:id/edit" element={<UserFormPage mode="edit" />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
