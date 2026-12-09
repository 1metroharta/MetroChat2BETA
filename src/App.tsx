import { useEffect, useState } from 'react'
import { doc, setDoc } from 'firebase/firestore'
import { AppProvider, useApp } from './context'
import { db } from './firebase'
import Auth from './screens/Auth'
import Home from './screens/Home'
import Chat from './screens/Chat'
import More from './screens/More'
import Gifts from './screens/Gifts'
import Bots from './screens/Bots'
import Channels from './screens/Channels'
import Profile from './screens/Profile'
import Verify from './screens/Verify'
import { Spinner } from './ui'

type Route = { name: string; chatId?: string }

function AIEntry({ push }: { push: (r: Route) => void }) {
  const { user, profile } = useApp()
  useEffect(() => {
    if (!user) return
    const id = 'ai_' + user.uid
    setDoc(
      doc(db, 'chats', id),
      {
        id,
        type: 'ai',
        name: 'Metro AI',
        members: [user.uid],
        memberNames: { [user.uid]: profile?.name || '' },
        owner: user.uid,
        about: 'Бесплатная нейросеть',
      },
      { merge: true }
    ).then(() => push({ name: 'chat', chatId: id }))
  }, [user?.uid])
  return <div className="center full"><Spinner /></div>
}

function Shell() {
  const { ready, user } = useApp()
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }])
  const top = stack[stack.length - 1]
  const push = (r: Route) => setStack((s) => [...s, r])
  const back = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s))

  if (!ready) {
    return (
      <div className="center full">
        <Spinner />
      </div>
    )
  }

  if (!user) return <Auth />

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
      <div className="app-inner" key={top.name + (top.chatId || '')}>
        {view}
      </div>
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  )
}
