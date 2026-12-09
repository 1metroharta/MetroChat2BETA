import { useEffect, useState } from 'react'
import { AppProvider, useApp } from './context'
import Auth, { TwoFAGate } from './screens/Auth'
import Onboarding from './screens/Onboarding'
import Home from './screens/Home'
import Chat from './screens/Chat'
import More from './screens/More'
import Gifts from './screens/Gifts'
import Bots from './screens/Bots'
import Channels from './screens/Channels'
import Profile from './screens/Profile'
import Verify from './screens/Verify'
import Settings from './screens/Settings'
import Stories from './screens/Stories'
import { Spinner } from './ui'
import { saveProfile, setAt, val } from './rtdb'

type Route = { name: string; chatId?: string; storyId?: string }

function AIEntry({ push }: { push: (r: Route) => void }) {
  const { user, profile } = useApp()
  useEffect(() => {
    if (!user || !profile) return
    const id = 'ai_' + user.uid
    ;(async () => {
      const exist = await val('chats/' + id)
      if (!exist) {
        const brief = {
          id,
          type: 'ai',
          name: 'Metro AI',
          about: 'Бесплатная нейросеть',
          members: { [user.uid]: profile.name },
          owner: user.uid,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        }
        await setAt('chats/' + id, brief)
        await setAt(`userChats/${user.uid}/${id}`, {
          id,
          type: 'ai',
          name: 'Metro AI',
          photoURL: '',
          lastMessage: '',
          lastSender: '',
          updatedAt: Date.now(),
          owner: user.uid,
        })
      }
      push({ name: 'chat', chatId: id })
    })()
  }, [user?.uid])
  return <div className="center full"><Spinner /></div>
}

function Boot() {
  return (
    <div className="splash">
      <div className="splash-glow" />
      <div className="splash-logo">M</div>
      <div className="splash-name">MetroChat</div>
      <Spinner />
    </div>
  )
}

function Shell() {
  const { ready, user, profile, logout } = useApp()
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }])
  const [, force] = useState(0)
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    const onRefresh = () => force((n) => n + 1)
    window.addEventListener('mc:refresh', onRefresh)
    return () => window.removeEventListener('mc:refresh', onRefresh)
  }, [])

  useEffect(() => {
    if (!user || profile) return setSlow(false)
    const t = setTimeout(() => setSlow(true), 9000)
    return () => clearTimeout(t)
  }, [user?.uid, !!profile])
  const top = stack[stack.length - 1]
  const push = (r: Route) => setStack((s) => [...s, r])
  const back = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s))

  // Drop navigation history when the account changes.
  useEffect(() => {
    setStack([{ name: 'home' }])
  }, [user?.uid])

  useEffect(() => {
    const onPop = () => back()
    window.addEventListener('mc:back', onPop)
    return () => window.removeEventListener('mc:back', onPop)
  }, [])

  if (!ready) return <Boot />
  if (!user) return <Auth />
  if (!profile) {
    if (!slow) return <Boot />
    return (
      <div className="auth-onboard">
        <div className="onboard-panel">
          <h1>Нет доступа к базе</h1>
          <p className="onboard-sub">
            Профиль не загрузился. Проверьте, что Realtime Database создана и в неё вставлены новые правила
            из README.
          </p>
          <button className="btn btn-primary" onClick={() => location.reload()}>Повторить</button>
          <button className="btn btn-ghost" onClick={logout}>Выйти</button>
        </div>
      </div>
    )
  }
  if (profile.twoFAEnabled && !sessionStorage.getItem('mc_2fa')) return <TwoFAGate />
  if (!profile.onboarded) return <Onboarding />

  let view: any
  switch (top.name) {
    case 'chat':
      view = <Chat key={top.chatId} chatId={top.chatId!} back={back} push={push} />
      break
    case 'profile':
      view = <Profile back={back} push={push} />
      break
    case 'gifts':
      view = <Gifts back={back} />
      break
    case 'bots':
      view = <Bots back={back} push={push} openChat={(id: string) => push({ name: 'chat', chatId: id })} />
      break
    case 'channels':
      view = <Channels back={back} openChat={(id: string) => push({ name: 'chat', chatId: id })} />
      break
    case 'verify':
      view = <Verify back={back} />
      break
    case 'stories':
      view = <Stories back={back} me={profile} openChat={(id) => push({ name: 'chat', chatId: id })} />
      break
    case 'settings':
      view = <Settings back={back} push={push} />
      break
    case 'appearance':
      view = <Settings section="appearance" back={back} push={push} />
      break
    case 'notifications':
      view = <Settings section="notifications" back={back} push={push} />
      break
    case 'folders':
      view = <Settings section="folders" back={back} push={push} />
      break
    case 'security':
      view = <Settings section="security" back={back} push={push} />
      break
    case 'privacy':
      view = <Settings section="privacy" back={back} push={push} />
      break
    case 'support':
      view = <Settings section="support" back={back} push={push} />
      break
    case 'ai':
      view = <AIEntry push={push} />
      break
    case 'more':
      view = <More push={push} />
      break
    default:
      view = <Home push={push} />
  }

  return (
    <div className="app">
      <div className="app-inner" key={top.name + (top.chatId || '') + (top.storyId || '')}>
        {view}
      </div>
    </div>
  )
}

/* Keeps the onboarding flag after the last step, before entering the app. */
export function finishOnboarding(uid: string) {
  return saveProfile(uid, { onboarded: true })
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  )
}
