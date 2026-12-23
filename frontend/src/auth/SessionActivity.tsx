import { useEffect, useRef } from 'react'
import { fetchMe } from '../api/client'
import { useAuth } from './AuthContext'

const CHECK_GAP_MS = 10000

export function SessionActivity() {
  const { isAuthenticated, loading } = useAuth()
  const lastCheckAt = useRef(0)

  useEffect(() => {
    if (loading || !isAuthenticated) return

    function checkSession() {
      const now = Date.now()
      if (now - lastCheckAt.current < CHECK_GAP_MS) return
      lastCheckAt.current = now
      void fetchMe().catch(() => {
        // نشست منقضی با رویداد سراسری به صفحه ورود هدایت می‌شود
      })
    }

    window.addEventListener('pointerdown', checkSession)
    window.addEventListener('keydown', checkSession)
    window.addEventListener('focus', checkSession)
    return () => {
      window.removeEventListener('pointerdown', checkSession)
      window.removeEventListener('keydown', checkSession)
      window.removeEventListener('focus', checkSession)
    }
  }, [isAuthenticated, loading])

  return null
}
