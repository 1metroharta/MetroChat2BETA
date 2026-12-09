import { useEffect, useState } from 'react'
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  updateDoc,
  where,
} from 'firebase/firestore'
import { db } from '../firebase'
import { useApp } from '../context'
import { createChat, searchUsers, addChatMember } from '../api'
import { Avatar, Badge, Empty, Icon, Sheet, Spinner } from '../ui'

export default function Channels({
  back,
  openChat,
}: {
  back: () => void
  openChat: (id: string) => void
}) {
  const { user, profile } = useApp()
  const [chats, setChats] = useState<any[]>([])
  const [publicChannels, setPublicChannels] = useState<any[]>([])
  const [sheet, setSheet] = useState(false)
  const [name, setName] = useState('')
  const [about, setAbout] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const [manage, setManage] = useState<any>(null)
  const [stats, setStats] = useState({ messages: 0 })
  const [adminQ, setAdminQ] = useState('')
  const [adminRes, setAdminRes] = useState<any[]>([])

  useEffect(() => {
    if (!user) return
    const un = onSnapshot(query(collection(db, 'chats'), where('members', 'array-contains', user.uid)), (s) =>
      setChats(s.docs.map((d) => d.data()).filter((c: any) => c.type === 'channel'))
    )
    getDocs(query(collection(db, 'chats'), where('type', '==', 'channel')))
      .then((s) => setPublicChannels(s.docs.map((d) => d.data()).filter((c: any) => c.isPublic)))
      .catch(() => setPublicChannels([]))
    return un
  }, [user])

  useEffect(() => {
    if (!manage) return
    getDocs(collection(db, 'chats', manage.id, 'messages')).then((s) => setStats({ messages: s.size }))
  }, [manage])

  useEffect(() => {
    if (!adminQ.trim()) {
      setAdminRes([])
      return
    }
    const t = setTimeout(async () => {
      try {
        setAdminRes(await searchUsers(adminQ))
      } catch {
        setAdminRes([])
      }
    }, 320)
    return () => clearTimeout(t)
  }, [adminQ])

  async function create() {
    if (name.trim().length < 2) return
    setBusy(true)
    setErr('')
    try {
      const id = await createChat({
        type: 'channel',
        name: name.trim(),
        about: about.trim(),
        members: [user.uid],
        memberNames: { [user.uid]: profile?.name || '' },
        owner: user.uid,
        admins: [user.uid],
        isPublic: true,
      })
      setSheet(false)
      setName('')
      setAbout('')
      openChat(id)
    } catch (e: any) {
      setErr(e.message || 'Не удалось создать канал.')
    } finally {
      setBusy(false)
    }
  }

  async function addAdmin(u: any) {
    const cur = manage.admins || []
    if (!cur.includes(u.uid)) {
      await updateDoc(doc(db, 'chats', manage.id), { admins: [...cur, u.uid] })
      await addChatMember(manage.id, u.uid)
      await updateDoc(doc(db, 'chats', manage.id), {
        memberNames: { ...(manage.memberNames || {}), [u.uid]: u.name },
      })
      setManage({ ...manage, admins: [...cur, u.uid] })
    }
    setAdminQ('')
  }

  const myChannels = chats.filter((c) => c.owner === user.uid || (c.admins || []).includes(user.uid))
  const otherChannels = publicChannels.filter((c) => !(c.members || []).includes(user.uid))

  return (
    <div className="screen sub-screen">
      <header className="sub-header">
        <button className="icon-btn" onClick={back}><Icon name="back" size={22} /></button>
        <h1>Каналы</h1>
        <button className="icon-btn" onClick={() => setSheet(true)}><Icon name="plus" size={22} /></button>
      </header>

      <div className="screen-body">
        <div className="section-row"><span>Мои каналы · {myChannels.length}</span></div>
        {myChannels.length === 0 ? (
          <p className="hint">Создайте канал: подписчики, статистика и админы.</p>
        ) : (
          myChannels.map((c) => (
            <div className="card-row" key={c.id}>
              <Avatar name={c.name} emoji="📣" size={46} seed={c.id} />
              <button className="row-main as-btn" onClick={() => openChat(c.id)}>
                <div className="row-title">
                  {c.name} {c.owner === user.uid ? <Badge tone="violet">владелец</Badge> : <Badge tone="blue">админ</Badge>}
                </div>
                <div className="row-sub">{(c.members || []).length} подписчиков · {c.about || 'без описания'}</div>
              </button>
              <button className="btn btn-small" onClick={() => setManage(c)}>Статистика</button>
            </div>
          ))
        )}

        {otherChannels.length > 0 ? (
          <>
            <div className="section-row"><span>Каналы MetroChat</span></div>
            {otherChannels.map((c) => (
              <button className="row" key={c.id} onClick={() => openChat(c.id)}>
                <Avatar name={c.name} emoji="📣" size={44} seed={c.id} />
                <div className="row-main">
                  <div className="row-title">{c.name}</div>
                  <div className="row-sub">{(c.members || []).length} подписчиков</div>
                </div>
                <span className="link">Открыть</span>
              </button>
            ))}
          </>
        ) : null}

        <button className="btn btn-primary" onClick={() => setSheet(true)}>Создать канал</button>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Новый канал">
        <label className="field">
          <span className="field-label">Название</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Новости MetroChat" />
        </label>
        <label className="field">
          <span className="field-label">Описание</span>
          <input value={about} onChange={(e) => setAbout(e.target.value)} placeholder="О чём канал" />
        </label>
        {err ? <div className="error">{err}</div> : null}
        <button className="btn btn-primary" disabled={busy || name.trim().length < 2} onClick={create}>
          {busy ? <Spinner small /> : 'Создать'}
        </button>
      </Sheet>

      <Sheet open={!!manage} onClose={() => setManage(null)} title={manage?.name || 'Канал'}>
        {manage ? (
          <>
            <div className="stats">
              <div className="stat"><span>{(manage.members || []).length}</span><small>подписчиков</small></div>
              <div className="stat"><span>{stats.messages}</span><small>сообщений</small></div>
              <div className="stat"><span>{(manage.admins || []).length}</span><small>админов</small></div>
            </div>
            <div className="info-line"><span>Владелец</span><b>{manage.memberNames?.[manage.owner] || '—'}</b></div>
            <div className="info-line"><span>Создан</span><b>{manage.createdAt?.toDate?.().toLocaleDateString('ru-RU') || '—'}</b></div>

            <div className="section-row"><span>Админы</span></div>
            {(manage.admins || []).map((a: string) => (
              <div className="row" key={a}>
                <Avatar name={manage.memberNames?.[a] || 'Админ'} size={36} seed={a} />
                <div className="row-main">
                  <div className="row-title">{manage.memberNames?.[a] || 'Админ'}</div>
                  <div className="row-sub">{a === manage.owner ? 'владелец' : 'админ'}</div>
                </div>
              </div>
            ))}

            {manage.owner === user.uid ? (
              <>
                <label className="field">
                  <span className="field-label">Добавить админа по @username</span>
                  <input value={adminQ} onChange={(e) => setAdminQ(e.target.value)} placeholder="username" />
                </label>
                {adminRes.map((u) => (
                  <button className="row" key={u.uid} onClick={() => addAdmin(u)}>
                    <Avatar name={u.name} size={36} />
                    <div className="row-main">
                      <div className="row-title">{u.name}</div>
                      <div className="row-sub">@{u.username}</div>
                    </div>
                    <Icon name="plus" size={18} />
                  </button>
                ))}
              </>
            ) : null}
            <button className="btn btn-primary" onClick={() => { const id = manage.id; setManage(null); openChat(id) }}>
              Открыть канал
            </button>
          </>
        ) : null}
      </Sheet>
    </div>
  )
}
