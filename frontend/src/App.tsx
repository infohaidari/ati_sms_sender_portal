import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { AdminRoute } from './auth/AdminRoute'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { AppShell } from './layout/AppShell'
import { ContactsPage } from './pages/Contacts'
import { HomePage } from './pages/Home'
import { LoginPage } from './pages/Login'
import { ActivityLogPage } from './pages/ActivityLog'
import { ReportsPage } from './pages/Reports'
import { SendPage } from './pages/Send'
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
              <Route path="/send" element={<SendPage />} />
              <Route path="/contacts" element={<ContactsPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route element={<AdminRoute />}>
                <Route path="/users" element={<UsersListPage />} />
                <Route path="/users/new" element={<UserFormPage mode="insert" />} />
                <Route path="/users/:id/edit" element={<UserFormPage mode="edit" />} />
                <Route path="/activity" element={<ActivityLogPage />} />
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
