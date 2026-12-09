import { useEffect, useState } from 'react'
import { useApp } from '../context'
import { subscribeProfile, saveProfile, sub, claimUsername, usernameTaken } from '../rtdb'
import { STATUSES, giftById, statusEmoji } from '../data'
import { Avatar, Badge, Icon, Sheet, StatusDot, Spinner, useToast } from '../ui'
import { normalizeUsername } from '../lib'

function compress(file: File, size = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const s = Math.min(img.width, img.height)
      const c = document.createElement('canvas')
      c.width = size
      c.height = size
      c.getContext('2d')!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => reject(new Error('Не удалось открыть фото'))
    img.src = url
  })
}

export default function Profile({ back, push }: { back: () => void; push: (r: any) => void }) {
  const { user, profile } = useApp()
  const toast = useToast()
  const [sheet, setSheet] = useState(false)
  const [name, setName] = useState('')
  const [bio, setBio] = useState('')
  const [username, setUsername] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [gifts, setGifts] = useState<any[]>([])

  useEffect(() => {
    if (!profile) return
    setName(profile.name || '')
    setBio(profile.bio || '')
    setUsername(profile.username || '')
    setStatus(profile.status || '')
  }, [profile?.name, profile?.status, profile?.bio, profile?.username])

  useEffect(() => {
    if (!user) return
    return sub('gifts', (v) => {
      const list = Object.values(v || {}) as any[]
      setGifts(list.filter((g) => g.owner === user.uid || g.to === user.uid))
    })
  }, [user?.uid])

  async function save() {
    setBusy(true)
    setErr('')
    try {
      const st = STATUSES.find((s) => s.label === status) || STATUSES[0]
      const uname = normalizeUsername(username.replace(/^@/, ''))
      if (uname && uname !== profile.username) {
        if (await usernameTaken(uname)) throw new Error('Этот @username уже занят.')
        await claimUsername(user.uid, uname)
      }
      await saveProfile(user.uid, {
        name: name.trim() || profile.name,
        bio: bio.trim(),
        username: uname || profile.username,
        status: st.label,
        statusColor: st.color,
      })
      toast('Профиль сохранён')
      setSheet(false)
    } catch (e: any) {
      setErr(e.message || 'Не удалось сохранить.')
    } finally {
      setBusy(false)
    }
  }

  const statusColor = profile?.statusColor || '#10b981'

  return (
    <div className="screen sub-screen">
      <header className="sub-header">
        <button className="icon-btn" onClick={back}><Icon name="back" size={22} /></button>
        <h1>Профиль</h1>
        <button className="icon-btn" onClick={() => setSheet(true)}><Icon name="pencil" size={20} /></button>
      </header>

      <div className="screen-body">
        <div className="profile-card">
          <div className="profile-cover" />
          <div className="profile-main">
            <Avatar name={profile?.name} src={profile?.photoURL} size={92} />
            <div className="profile-name">
              {profile?.name} {profile?.verified ? <span className="verified big">✓</span> : null}
              <span className="status-emoji big" title={profile?.status || 'В сети'}>
                {statusEmoji(profile?.status)}
              </span>
            </div>
            <div className="profile-username">@{profile?.username}</div>
            {profile?.bio ? <div className="profile-bio">{profile.bio}</div> : null}
            <div className="profile-chips">
              <Badge tone="violet">✦ {profile?.minds ?? 0} умов</Badge>
              <Badge tone="pink">🎁 {gifts.length} подарков</Badge>
              {profile?.birthday ? <Badge tone="green">🎂 день рождения</Badge> : null}
            </div>
            <button className="btn btn-primary" onClick={() => setSheet(true)}>Редактировать профиль</button>
          </div>
        </div>

        <div className="section-row">
          <span>Подарки в профиле · {gifts.length}</span>
          <button className="link" onClick={() => push({ name: 'gifts' })}>Магазин</button>
        </div>
        {gifts.length === 0 ? (
          <p className="hint">Подарков пока нет. Откройте «Подарки» и купите первый.</p>
        ) : (
          <div className="gift-grid small">
            {gifts.map((g, i) => {
              const gift = giftById(g.giftId)
              if (!gift) return null
              return (
                <div className="gift-card" key={i}>
                  <span className="gift-emoji">{gift.emoji}</span>
                  <span className="gift-name">{gift.name}</span>
                  <span className="gift-price">{gift.price} ✦</span>
                </div>
              )
            })}
          </div>
        )}

        <button className="list-row" onClick={() => push({ name: 'verify' })}>
          <span className="lr-emoji">✅</span>
          <span className="lr-main"><b>Верификация</b><small>{profile?.verified ? 'Профиль подтверждён' : 'Подать заявку'}</small></span>
          <span className="chev">›</span>
        </button>
        <button className="list-row" onClick={() => push({ name: 'settings' })}>
          <span className="lr-emoji">⚙️</span>
          <span className="lr-main"><b>Настройки</b><small>Оформление, безопасность</small></span>
          <span className="chev">›</span>
        </button>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Профиль">
        <div className="photo-edit">
          <Avatar name={profile?.name} src={profile?.photoURL} size={76} />
          <label className="btn btn-ghost btn-small">
            {busy ? <Spinner small /> : 'Сменить фото'}
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                try {
                  await saveProfile(user.uid, { photoURL: await compress(f) })
                  toast('Фото обновлено')
                } catch {
                  toast('Не удалось загрузить фото')
                }
              }}
            />
          </label>
        </div>
        <label className="field">
          <span className="field-label">Имя</span>
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Никнейм</span>
          <input value={username} onChange={(e) => setUsername(normalizeUsername(e.target.value))} />
        </label>
        <label className="field">
          <span className="field-label">О себе</span>
          <input value={bio} onChange={(e) => setBio(e.target.value)} maxLength={80} />
        </label>
        <div className="field-label">Статус</div>
        <div className="status-grid">
          {STATUSES.map((s) => (
            <button key={s.label} className={status === s.label ? 'status-opt on' : 'status-opt'} onClick={() => setStatus(s.label)}>
              <span className="status-emoji">{s.emoji}</span>
              <StatusDot color={s.color} />
              {s.label}
            </button>
          ))}
        </div>
        {err ? <div className="error">{err}</div> : null}
        <button className="btn btn-primary" disabled={busy} onClick={save}>Сохранить</button>
      </Sheet>
    </div>
  )
}
