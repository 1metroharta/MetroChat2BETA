import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { db, storage } from '../firebase'
import { useApp } from '../context'
import { STATUSES, giftById } from '../data'
import { Avatar, Badge, Icon, Sheet, StatusDot, Spinner } from '../ui'
import { normalizeUsername } from '../lib'

export default function Profile({ back, push }: { back: () => void; push: (r: any) => void }) {
  const { user, profile } = useApp()
  const [sheet, setSheet] = useState(false)
  const [name, setName] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [gifts, setGifts] = useState<any[]>([])

  useEffect(() => {
    if (!profile) return
    setName(profile.name || '')
    setStatus(profile.status || '')
  }, [profile?.name, profile?.status])

  useEffect(() => {
    if (!user) return
    const un = onSnapshot(query(collection(db, 'gifts'), where('owner', '==', user.uid)), (s) =>
      setGifts(s.docs.map((d) => d.data()))
    )
    return un
  }, [user])

  async function uploadPhoto(file: File) {
    setBusy(true)
    setErr('')
    try {
      const r = ref(storage, `avatars/${user.uid}_${Date.now()}`)
      await uploadBytes(r, file)
      const url = await getDownloadURL(r)
      await updateDoc(doc(db, 'users', user.uid), { photoURL: url })
    } catch (e: any) {
      setErr('Не удалось загрузить фото. Проверьте правила Storage и включите Storage в Firebase.')
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    setBusy(true)
    setErr('')
    try {
      const st = STATUSES.find((s) => s.label === status) || STATUSES[0]
      await updateDoc(doc(db, 'users', user.uid), {
        name: name.trim() || profile.name,
        status: st.label,
        statusColor: st.color,
      })
      setSheet(false)
    } catch (e: any) {
      setErr(e.message || 'Не удалось сохранить.')
    } finally {
      setBusy(false)
    }
  }

  const statusColor = profile?.statusColor || '#2ecc71'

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
              <span className="status-pill inline"><StatusDot color={statusColor} />{profile?.status}</span>
            </div>
            <div className="profile-username">@{profile?.username}</div>
            <div className="profile-chips">
              <Badge tone="violet">✦ {profile?.minds ?? 0} умов</Badge>
              <Badge tone="pink">🎁 {gifts.length} подарков</Badge>
              {profile?.ageVerified ? <Badge tone="green">возраст: {profile.ageVerified.age}</Badge> : null}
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

        <div className="row row-danger" onClick={() => push({ name: 'verify' })}>
          <span className="row-emoji">✅</span>
          <div className="row-main">
            <div className="row-title">Верификация</div>
            <div className="row-sub">{profile?.verified ? 'Профиль подтверждён' : 'Подать заявку'}</div>
          </div>
          <span className="chev">›</span>
        </div>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Профиль">
        <div className="photo-edit">
          <Avatar name={profile?.name} src={profile?.photoURL} size={76} />
          <label className="btn btn-ghost btn-small">
            {busy ? <Spinner small /> : 'Сменить фото'}
            <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && uploadPhoto(e.target.files[0])} hidden />
          </label>
        </div>
        <label className="field">
          <span className="field-label">Имя</span>
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="field-label">Статус</div>
        <div className="status-grid">
          {STATUSES.map((s) => (
            <button key={s.label} className={status === s.label ? 'status-opt on' : 'status-opt'} onClick={() => setStatus(s.label)}>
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
