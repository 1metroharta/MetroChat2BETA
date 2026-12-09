import { useState } from 'react'
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from 'firebase/auth'
import { auth } from '../firebase'
import { createUserDoc, isUsernameFree, claimUsername } from '../api'
import { normalizeUsername } from '../lib'
import { Field, Spinner } from '../ui'
import { STATUSES } from '../data'

export default function Auth() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [status, setStatus] = useState(STATUSES[0].label)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const statusObj = STATUSES.find((s) => s.label === status) || STATUSES[0]

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password)
      } else {
        const uname = normalizeUsername(username)
        if (name.trim().length < 2) throw new Error('Введите имя (не меньше 2 символов).')
        if (uname.length < 3) throw new Error('Username: не меньше 3 символов, только латиница, цифры и _.')
        if (password.length < 6) throw new Error('Пароль: не меньше 6 символов.')
        if (!(await isUsernameFree(uname))) throw new Error('Этот @username уже занят. Выберите другой.')
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
        await updateProfile(cred.user, { displayName: name.trim() })
        await createUserDoc(cred.user.uid, {
          name: name.trim(),
          username: uname,
          email: email.trim(),
          status: statusObj.label,
          statusColor: statusObj.color,
        })
        await claimUsername(cred.user.uid, uname)
      }
    } catch (err: any) {
      const code = err?.code || ''
      const map: Record<string, string> = {
        'auth/invalid-email': 'Неверный e-mail.',
        'auth/invalid-credential': 'Неверный e-mail или пароль.',
        'auth/user-not-found': 'Пользователь не найден.',
        'auth/wrong-password': 'Неверный пароль.',
        'auth/email-already-in-use': 'Этот e-mail уже зарегистрирован.',
        'auth/weak-password': 'Слишком слабый пароль.',
        'auth/network-request-failed': 'Нет сети. Проверьте подключение.',
        'auth/operation-not-allowed': 'В Firebase включите вход по e-mail и паролю.',
        'auth/too-many-requests': 'Слишком много попыток. Подождите немного.',
      }
      setError(map[code] || err?.message || 'Ошибка. Попробуйте ещё раз.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth-hero">
        <div className="logo">M</div>
        <h1>MetroChat</h1>
        <p>Личные сообщения, группы, каналы, боты и подарки в одном месте.</p>
      </div>

      <form className="auth-card" onSubmit={submit}>
        <div className="seg">
          <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>
            Вход
          </button>
          <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>
            Регистрация
          </button>
        </div>

        {mode === 'register' && (
          <>
            <Field label="Имя" placeholder="Как вас зовут" value={name} onChange={(e) => setName(e.target.value)} />
            <Field
              label="Username"
              placeholder="nickname"
              value={username}
              onChange={(e) => setUsername(normalizeUsername(e.target.value))}
            />
            <label className="field">
              <span className="field-label">Статус</span>
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                {STATUSES.map((s) => (
                  <option key={s.label} value={s.label}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}

        <Field label="E-mail" type="email" placeholder="you@mail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Пароль" type="password" placeholder="••••••" value={password} onChange={(e) => setPassword(e.target.value)} />

        {error ? <div className="error">{error}</div> : null}

        <button className="btn btn-primary" disabled={busy}>
          {busy ? <Spinner small /> : mode === 'login' ? 'Войти' : 'Создать аккаунт'}
        </button>
        <p className="hint">MetroChat не продаёт ваши данные. Пароль хранит Firebase.</p>
      </form>
    </div>
  )
}
