import { useEffect, useState } from 'react'
import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { useApp } from '../context'
import { Badge, Icon, Spinner } from '../ui'

const CATEGORIES = ['Блогер', 'Компания', 'Спортсмен', 'Музыкант', 'Актёр', 'Новости', 'Другое']

export default function Verify({ back }: { back: () => void }) {
  const { user, profile } = useApp()
  const [fullName, setFullName] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [link, setLink] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [request, setRequest] = useState<any>(null)

  useEffect(() => {
    if (!user) return
    const un = onSnapshot(doc(db, 'verifications', user.uid), (s) => setRequest(s.exists() ? s.data() : null))
    return un
  }, [user])

  async function submit() {
    if (fullName.trim().length < 3 || reason.trim().length < 10) {
      setErr('Укажите полное имя и причину (не меньше 10 символов).')
      return
    }
    setBusy(true)
    setErr('')
    try {
      await setDoc(doc(db, 'verifications', user.uid), {
        uid: user.uid,
        fullName: fullName.trim(),
        category,
        link: link.trim(),
        reason: reason.trim(),
        username: profile?.username || '',
        status: 'pending',
        createdAt: new Date(),
      })
    } catch (e: any) {
      setErr(e.message || 'Не удалось отправить заявку.')
    } finally {
      setBusy(false)
    }
  }

  const approved = profile?.verified
  const status = request?.status

  return (
    <div className="screen sub-screen">
      <header className="sub-header">
        <button className="icon-btn" onClick={back}><Icon name="back" size={22} /></button>
        <h1>Верификация</h1>
        <span style={{ width: 40 }} />
      </header>

      <div className="screen-body">
        <div className="verify-hero">
          <div className="verify-badge">✓</div>
          <h2>Галочка MetroChat</h2>
          <p>Подтвердите личность. Галочка видна рядом с именем в профиле и в чатах.</p>
        </div>

        {approved ? (
          <div className="ok-box">Ваш профиль подтверждён. Галочка активна.</div>
        ) : status === 'pending' ? (
          <div className="ok-box">
            Заявка отправлена. Статус: <Badge tone="orange">на проверке</Badge> Ответ появится здесь.
          </div>
        ) : status === 'rejected' ? (
          <div className="error">Заявку отклонили. Проверьте данные и отправьте снова.</div>
        ) : null}

        {!approved && (
          <>
            <label className="field">
              <span className="field-label">Полное имя или название</span>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Иван Иванов" />
            </label>
            <label className="field">
              <span className="field-label">Категория</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Ссылка (сайт или соцсеть)</span>
              <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
            </label>
            <label className="field">
              <span className="field-label">Почему вам нужна галочка</span>
              <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Коротко о себе и аудитории" />
            </label>
            {err ? <div className="error">{err}</div> : null}
            <button className="btn btn-primary" disabled={busy || status === 'pending'} onClick={submit}>
              {busy ? <Spinner small /> : status === 'pending' ? 'Заявка на проверке' : 'Отправить заявку'}
            </button>
            <p className="hint">Заявки проверяет команда MetroChat. Обычно это занимает 1–3 дня.</p>
          </>
        )}
      </div>
    </div>
  )
}
