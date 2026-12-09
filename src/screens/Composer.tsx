import { useEffect, useState } from 'react'
import { useApp } from '../context'
import { createChat, getOrCreateDM, searchUsers } from '../api'
import { deviceContactsSupported, pickDeviceContacts, normalizeUsername } from '../lib'
import { Avatar, Icon, Sheet, Spinner, Empty } from '../ui'

export default function Composer({
  open,
  onClose,
  onOpenChat,
  onOpenUser,
}: {
  open: boolean
  onClose: () => void
  onOpenChat: (id: string) => void
  onOpenUser: (u: any) => void
}) {
  const { user, profile } = useApp()
  const [view, setView] = useState<'menu' | 'find' | 'create'>('menu')
  const [kind, setKind] = useState<'group' | 'channel'>('group')
  const [q, setQ] = useState('')
  const [results, setResults] = useState<any[]>([])
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const [members, setMembers] = useState<any[]>([])
  const [contacts, setContacts] = useState<any[]>([])
  const [contactError, setContactError] = useState('')

  useEffect(() => {
    if (!open) {
      setView('menu')
      setQ('')
      setResults([])
      setName('')
      setMembers([])
      setContactError('')
    }
  }, [open])

  useEffect(() => {
    if (!q.trim()) {
      setResults([])
      return
    }
    let alive = true
    const t = setTimeout(async () => {
      setBusy(true)
      try {
        const r = await searchUsers(q)
        if (alive) setResults(r.filter((u) => u.uid !== user.uid))
      } catch {
        if (alive) setResults([])
      } finally {
        if (alive) setBusy(false)
      }
    }, 320)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [q])

  async function startDM(u: any) {
    const id = await getOrCreateDM({ ...profile, uid: user.uid }, u)
    onClose()
    onOpenChat(id)
  }

  async function create() {
    if (name.trim().length < 2) return
    setBusy(true)
    try {
      const ids = [user.uid, ...members.map((m) => m.uid)]
      const names: any = { [user.uid]: profile.name }
      members.forEach((m) => (names[m.uid] = m.name))
      const id = await createChat({
        type: kind,
        name: name.trim(),
        members: Array.from(new Set(ids)),
        memberNames: names,
        owner: user.uid,
        admins: [user.uid],
        username: '',
        about: '',
        isPublic: kind === 'channel',
      })
      onClose()
      onOpenChat(id)
    } finally {
      setBusy(false)
    }
  }

  async function loadContacts() {
    try {
      setContactError('')
      const c = await pickDeviceContacts()
      setContacts(c)
    } catch (e: any) {
      setContactError(e.message || 'Не удалось получить контакты.')
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={view === 'menu' ? 'Создать' : view === 'find' ? 'Поиск по @username' : kind === 'group' ? 'Новая группа' : 'Новый канал'}>
      {view === 'menu' && (
        <>
          <div className="composer-actions">
            <button className="composer-action" onClick={() => setView('find')}>
              <span className="ca-icon" style={{ background: '#6c5ce7' }}>
                <Icon name="search" size={22} />
              </span>
              <span>Найти по @</span>
            </button>
            <button
              className="composer-action"
              onClick={() => {
                setKind('group')
                setView('create')
              }}
            >
              <span className="ca-icon" style={{ background: '#00b894' }}>
                <Icon name="users" size={22} />
              </span>
              <span>Группа</span>
            </button>
            <button
              className="composer-action"
              onClick={() => {
                setKind('channel')
                setView('create')
              }}
            >
              <span className="ca-icon" style={{ background: '#0984e3' }}>
                <Icon name="megaphone" size={22} />
              </span>
              <span>Канал</span>
            </button>
          </div>

          <div className="section-row">
            <span>Контакты на устройстве</span>
            {deviceContactsSupported() ? (
              <button className="link" onClick={loadContacts}>
                Загрузить
              </button>
            ) : null}
          </div>
          {contactError ? <div className="error">{contactError}</div> : null}
          {contacts.length === 0 ? (
            <p className="hint">
              {deviceContactsSupported()
                ? 'Нажмите «Загрузить». Браузер спросит разрешение на контакты.'
                : 'Браузер не даёт доступ к телефонной книге. Найдите людей по @username.'}
            </p>
          ) : (
            <div className="list">
              {contacts.map((c, i) => (
                <div className="row" key={i}>
                  <Avatar name={c.name} size={42} />
                  <div className="row-main">
                    <div className="row-title">{c.name}</div>
                    <div className="row-sub">{c.tel || 'Без номера'}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {view === 'find' && (
        <>
          <div className="search-inline">
            <Icon name="search" size={19} />
            <input autoFocus placeholder="@username" value={q} onChange={(e) => setQ(e.target.value)} />
            {busy ? <Spinner small /> : null}
          </div>
          <div className="list">
            {results.map((u) => (
              <button className="row" key={u.uid} onClick={() => onOpenUser(u)}>
                <Avatar name={u.name} src={u.photoURL} size={44} />
                <div className="row-main">
                  <div className="row-title">
                    {u.name} {u.verified ? <span className="verified">✓</span> : null}
                  </div>
                  <div className="row-sub">@{u.username}</div>
                </div>
                <span className="link">Открыть</span>
              </button>
            ))}
          </div>
          {q && !busy && results.length === 0 ? <Empty emoji="🔍" title="Никого не нашли" sub="Проверьте @username." /> : null}
          {!q ? <p className="hint">Введите ник без @. Например: nickname</p> : null}
          <button className="btn btn-ghost" onClick={() => setView('menu')}>
            Назад
          </button>
        </>
      )}

      {view === 'create' && (
        <>
          <label className="field">
            <span className="field-label">Название</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'group' ? 'Друзья' : 'Новости MetroChat'} />
          </label>
          <label className="field">
            <span className="field-label">Добавить участников</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="@username" />
          </label>
          {members.length > 0 ? (
            <div className="chips">
              {members.map((m) => (
                <span className="chip" key={m.uid}>
                  {m.name}
                  <button onClick={() => setMembers(members.filter((x) => x.uid !== m.uid))}>×</button>
                </span>
              ))}
            </div>
          ) : null}
          <div className="list list-scroll">
            {results.map((u) => (
              <button
                className="row"
                key={u.uid}
                onClick={() => {
                  if (!members.find((m) => m.uid === u.uid)) setMembers([...members, u])
                  setQ('')
                }}
              >
                <Avatar name={u.name} src={u.photoURL} size={42} />
                <div className="row-main">
                  <div className="row-title">{u.name}</div>
                  <div className="row-sub">@{u.username}</div>
                </div>
                <Icon name="plus" size={20} />
              </button>
            ))}
          </div>
          <button className="btn btn-primary" disabled={busy || name.trim().length < 2} onClick={create}>
            {busy ? <Spinner small /> : kind === 'group' ? 'Создать группу' : 'Создать канал'}
          </button>
          <button className="btn btn-ghost" onClick={() => setView('menu')}>
            Назад
          </button>
        </>
      )}
    </Sheet>
  )
}
