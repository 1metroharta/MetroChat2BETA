import { createContext, useContext, useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from './firebase'

export const AppCtx = createContext<any>(null)
export const useApp = () => useContext(AppCtx)

export function AppProvider({ children }: { children: any }) {
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [ready, setReady] = useState(false)

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u)
        setReady(true)
      }),
    []
  )

  useEffect(() => {
    if (!user) {
      setProfile(null)
      return
    }
    const un = onSnapshot(
      doc(db, 'users', user.uid),
      (s) => setProfile(s.exists() ? s.data() : null),
      () => setProfile(null)
    )
    return un
  }, [user])

  const value = {
    user,
    profile,
    ready,
    logout: () => signOut(auth),
  }
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>
}
