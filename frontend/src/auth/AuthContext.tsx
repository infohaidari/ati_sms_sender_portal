import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  clearSession,
  fetchBranding,
  fetchMe,
  getStoredUser,
  getToken,
  loginRequest,
  logoutRequest,
  setSession,
  type AuthUser,
  type Branding,
} from '../api/client'

const fallbackBranding: Branding = {
  org_name: 'موسسه آتیه سازان',
  org_details: 'پورتال ارسال پیامک',
  logo_url: '',
}

type AuthState = {
  user: AuthUser | null
  branding: Branding
  loading: boolean
  isAuthenticated: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refreshBranding: () => Promise<void>
  setBranding: (branding: Branding) => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser())
  const [branding, setBranding] = useState<Branding>(fallbackBranding)
  const [loading, setLoading] = useState(true)

  const refreshBranding = useCallback(async () => {
    const data = await fetchBranding()
    setBranding(data)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function boot() {
      try {
        const publicBranding = await fetchBranding()
        if (!cancelled) setBranding(publicBranding)
      } catch {
        // صفحه لاگین با مقدار پیش‌فرض هم قابل نمایش است
      }

      const token = getToken()
      if (!token) {
        if (!cancelled) {
          setUser(null)
          setLoading(false)
        }
        return
      }

      try {
        const me = await fetchMe()
        if (!cancelled) {
          setUser(me.user)
          setBranding(me.branding)
          setSession(token, me.user)
        }
      } catch {
        clearSession()
        if (!cancelled) setUser(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void boot()
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    const data = await loginRequest(username, password)
    setSession(data.token, data.user)
    setUser(data.user)
    try {
      const me = await fetchMe()
      setBranding(me.branding)
    } catch {
      await refreshBranding()
    }
  }, [refreshBranding])

  const logout = useCallback(async () => {
    try {
      await logoutRequest()
    } catch {
      // حتی اگر نشست سمت سرور نباشد، خروج محلی انجام می‌شود
    }
    clearSession()
    setUser(null)
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      user,
      branding,
      loading,
      isAuthenticated: Boolean(user && getToken()),
      login,
      logout,
      refreshBranding,
      setBranding,
    }),
    [user, branding, loading, login, logout, refreshBranding],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('AuthProvider is missing')
  return ctx
}
