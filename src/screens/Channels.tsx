import { useEffect, useState } from 'react'
import { useApp } from '../context'
import { addMember, createChat, saveProfile, searchUsers, setAt, sub, subscribeMyChats, updateAt, Chat } from '../rtdb'
import { Avatar, Badge, Icon, Sheet, Spinner, useToast } from '../ui'

export default function Channels({
  back,
  openChat,
}: {
  back: () => void
  openChat: (id: string) => void
}) {
  const { user, profile } = useApp()
  const toast = useToast()
  const [chats, setChats] = useState<Chat[]>([])
  const [publicList, setPublicList] = useState<any[]>([])
  const [sheet, setSheet] = useState(false)
  const [name, setName] = useState('')
  const [about, setAbout] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [manage, setManage] = useState<Chat | null>(null)
  const [adminQ, setAdminQ] = useState('')
  const [adminRes, setAdminRes] = useState<any[]>([])

  useEffect(() => {
    if (!user) return
    const a = subscribeMyChats(user.uid, setChats)
    const b = sub('publicChannels', (v) => setPublicList(Object.values(v || {}) as any[]))
    return () => {
      a(); b()
    }
  }, [user?.uid])

  useEffect(() => {
    if (!adminQ.trim()) return setAdminRes([])
    const t = setTimeout(async () => setAdminRes(await searchUsers(adminQ)), 320)
    return () => clearTimeout(t)
  }, [adminQ])

  const channels = chats.filter((c) => c.type === 'channel')
  const myChannels = channels.filter((c) => c.owner === user.uid || !!(c.admins || {})[user.uid])
  const subscribed = new Set(channels.map((c) => c.id))
  const discover = publicList.filter((c) => !subscribed.has(c.id))

  async function create() {
    if (name.trim().length < 2) return
    setBusy(true)
    setErr('')
    try {
      const id = await createChat({
        type: 'channel',
        name: name.trim(),
        about: about.trim(),
        members: { [user.uid]: profile?.name || '' },
        owner: user.uid,
        admins: { [user.uid]: true },
        isPublic: true,
        boosts: 0,
        username: '',
      })
      await setAt('publicChannels/' + id, {
        id,
        name: name.trim(),
        about: about.trim(),
        owner: user.uid,
        ownerName: profile?.name || '',
        members: 1,
        boosts: 0,
        createdAt: Date.now(),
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

  async function subscribeTo(ch: any) {
    const chat = { id: ch.id, type: 'channel', name: ch.name, members: {}, ...ch } as any
    if (user && profile) await addMember(chat, user.uid, profile.name)
    openChat(ch.id)
  }

  async function addAdmin(u: any) {
    if (!manage) return
    await updateAt(`chats/${manage.id}/admins`, { [u.uid]: true })
    await addMember(manage, u.uid, u.name)
    setManage({ ...manage, admins: { ...(manage.admins || {}), [u.uid]: true } })
    setAdminQ('')
    toast('Админ добавлен')
  }

  async function boost(ch: Chat) {
    await updateAt('chats/' + ch.id, { boosts: (ch.boosts || 0) + 1, boosted: true })
    toast('Канал получил буст ⚡')
  }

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
          <p className="hint">Создайте канал: подписчики, статистика, комментарии, лайки и бусты.</p>
        ) : (
          myChannels.map((c) => (
            <div className="card-row" key={c.id}>
              <Avatar name={c.name} emoji="📣" size={46} seed={c.id} />
              <button className="row-main as-btn" onClick={() => openChat(c.id)}>
                <div className="row-title">
                  {c.name} {c.owner === user.uid ? <Badge tone="violet">владелец</Badge> : <Badge tone="blue">админ</Badge>}
                  {c.boosted ? <Badge tone="orange">⚡</Badge> : null}
                </div>
                <div className="row-sub">{Object.keys(c.members || {}).length} подписчиков · {c.boosts || 0} бустов</div>
              </button>
              <button className="btn btn-small" onClick={() => setManage(c)}>Управление</button>
            </div>
          ))
        )}

        <div className="section-row"><span>Каналы MetroChat</span></div>
        {discover.length === 0 ? <p className="hint">Пока нет публичных каналов.</p> : null}
        {discover.map((c) => (
          <button className="row" key={c.id} onClick={() => subscribeTo(c)}>
            <Avatar name={c.name} emoji="📣" size={44} seed={c.id} />
            <div className="row-main">
              <div className="row-title">{c.name}</div>
              <div className="row-sub">{c.about || 'Канал'} · {c.members || 0} подписчиков</div>
            </div>
            <span className="link">Подписаться</span>
          </button>
        ))}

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
              <div className="stat"><span>{Object.keys(manage.members || {}).length}</span><small>подписчиков</small></div>
              <div className="stat"><span>{manage.boosts || 0}</span><small>бустов</small></div>
              <div className="stat"><span>{Object.keys(manage.admins || {}).length}</span><small>админов</small></div>
            </div>
            <div className="info-line"><span>Владелец</span><b>{(manage.members || {})[manage.owner || ''] || '—'}</b></div>
            <div className="info-line"><span>Создан</span><b>{manage.createdAt ? new Date(manage.createdAt).toLocaleDateString('ru-RU') : '—'}</b></div>

            <button className="btn btn-ghost" onClick={() => boost(manage)}>⚡ Бустнуть канал</button>

            <div className="section-row"><span>Админы</span></div>
            {Object.keys(manage.admins || {}).map((a) => (
              <div className="row" key={a}>
                <Avatar name={(manage.members || {})[a] || 'Админ'} size={36} seed={a} />
                <div className="row-main">
                  <div className="row-title">{(manage.members || {})[a] || 'Админ'}</div>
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
                    <Avatar name={u.name} size={36} src={u.photoURL} />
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
