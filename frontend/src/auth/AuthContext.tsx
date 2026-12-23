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
  SESSION_EXPIRED_EVENT,
  setSession,
  type AuthUser,
  type Branding,
} from '../api/client'

const emptyBranding: Branding = {
  org_name: '',
  org_details: '',
  logo_url: '',
}

function applyDocumentBranding(branding: Branding) {
  document.title = branding.org_name.trim()

  const existing = document.querySelector<HTMLLinkElement>("link[rel='icon']")
  if (!branding.logo_url) {
    existing?.remove()
    return
  }

  const link = existing ?? document.createElement('link')
  link.rel = 'icon'
  link.href = branding.logo_url
  if (!existing) document.head.appendChild(link)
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
  const [branding, setBrandingState] = useState<Branding>(emptyBranding)
  const [loading, setLoading] = useState(true)

  const setBranding = useCallback((next: Branding) => {
    setBrandingState(next)
  }, [])

  const refreshBranding = useCallback(async () => {
    const data = await fetchBranding()
    setBranding(data)
  }, [setBranding])

  useEffect(() => {
    applyDocumentBranding(branding)
  }, [branding])

  useEffect(() => {
    function onSessionExpired() {
      clearSession()
      setUser(null)
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired)
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function boot() {
      try {
        const publicBranding = await fetchBranding()
        if (!cancelled) setBranding(publicBranding)
      } catch {
        if (!cancelled) setBranding(emptyBranding)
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
  }, [setBranding])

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
  }, [refreshBranding, setBranding])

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
    [user, branding, loading, login, logout, refreshBranding, setBranding],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('AuthProvider is missing')
  return ctx
}
