import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from './firebase'
import { Profile, saveSettings, sessionId, subscribeProfile, subscribeSettings, touchSeen, updateAt } from './rtdb'
import { applyTheme, DEFAULT_THEME, Theme } from './theme'
import { deviceInfo } from './device'

export const AppCtx = createContext<any>(null)
export const useApp = () => useContext(AppCtx)

export function AppProvider({ children }: { children: any }) {
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [settings, setSettings] = useState<any>({})
  const [ready, setReady] = useState(false)
  const [profileReady, setProfileReady] = useState(false)

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u)
        setReady(true)
        setProfileReady(false)
      }),
    []
  )

  useEffect(() => {
    if (!user) {
      setProfile(null)
      setSettings({})
      return
    }
    const un = subscribeProfile(user.uid, (p) => {
      setProfile(p)
      setProfileReady(true)
    })
    const un2 = subscribeSettings(user.uid, setSettings)
    return () => {
      un()
      un2()
    }
  }, [user?.uid])

  const theme: Theme = useMemo(
    () => ({ ...DEFAULT_THEME, ...(settings?.theme || {}) }),
    [settings?.theme]
  )

  useEffect(() => {
    applyTheme(theme)
  }, [theme.mode, theme.accent, theme.accent2, theme.glass])

  // Record this device once per sign-in (from the login screen).
  useEffect(() => {
    if (!user) return
    const d = deviceInfo()
    const id = sessionId()
    updateAt(`sessions/${user.uid}/${id}`, {
      id,
      ...d,
      createdAt: Date.now(),
      lastActive: Date.now(),
    }).catch(() => {})
    const t = setInterval(() => {
      updateAt(`sessions/${user.uid}/${id}`, { lastActive: Date.now() }).catch(() => {})
      touchSeen(user.uid)
    }, 60000)
    return () => clearInterval(t)
  }, [user?.uid])

  // Live accent for glass / dark mode changes
  useEffect(() => {
    document.documentElement.dataset.mode = theme.mode
  }, [theme.mode])

  const value = {
    user,
    profile,
    settings,
    theme,
    ready: ready && (!user || profileReady),
    setSettings: (patch: any) => setSettings((s: any) => ({ ...s, ...patch })),
    saveTheme: (patch: Partial<Theme>) => {
      const next = { ...theme, ...patch }
      setSettings((s: any) => ({ ...s, theme: next }))
      if (user) saveSettings(user.uid, { theme: next }).catch(() => {})
    },
    logout: () => signOut(auth),
  }
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>
}
