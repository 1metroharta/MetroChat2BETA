import { useEffect, useMemo, useRef, useState } from 'react'
import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth'
import { auth } from '../firebase'
import { useApp } from '../context'
import { normalizeUsername } from '../lib'
import { claimUsername, saveProfile, usernameTaken, val } from '../rtdb'
import { approveApproval, closeApproval, createApproval, subscribeApproval } from '../approvals'
import { checkTotp } from '../totp'
import { mailProvider } from '../device'
import { Spinner } from '../ui'

type Stage = 'hello' | 'signin' | 'signup'

function mapError(err: any) {
  const code = err?.code || ''
  const map: Record<string, string> = {
    'auth/invalid-email': 'Неверный e-mail.',
    'auth/invalid-credential': 'Неверный e-mail или пароль.',
    'auth/invalid-login-credentials': 'Неверный e-mail или пароль.',
    'auth/user-not-found': 'Пользователь не найден.',
    'auth/wrong-password': 'Неверный пароль.',
    'auth/email-already-in-use': 'Этот e-mail уже зарегистрирован. Нажмите «Войти».',
    'auth/weak-password': 'Пароль слишком слабый: нужно 6 символов или больше.',
    'auth/network-request-failed': 'Нет сети. Проверьте подключение.',
    'auth/operation-not-allowed': 'В Firebase Console включите вход по Email/Password.',
    'auth/too-many-requests': 'Слишком много попыток. Подождите минуту.',
    'auth/missing-email': 'Введите e-mail.',
  }
  if (err?.message?.includes('PERMISSION_DENIED'))
    return 'Realtime Database закрыта правилами. Вставьте новые правила из README.'
  return map[code] || err?.message || 'Ошибка. Попробуйте ещё раз.'
}

export default function Auth() {
  const { user, profile, logout } = useApp()
  const [stage, setStage] = useState<Stage>('hello')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [pass2, setPass2] = useState('')
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [checking, setChecking] = useState(false)

  const pending = !!user && !!profile?.emailPending
  const provider = useMemo(() => mailProvider(email || profile?.email || ''), [email, profile?.email])

  async function signUp(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setInfo('')
    const mail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(mail)) return setError('Введите правильный e-mail.')
    if (pass.length < 8) return setError('Пароль: не меньше 8 символов.')
    if (pass !== pass2) return setError('Пароли не совпадают.')
    if (!agree) return setError('Подтвердите согласие с лицензионным соглашением.')
    setBusy(true)
    try {
      const cred = await createUserWithEmailAndPassword(auth, mail, pass)
      await updateProfile(cred.user, { displayName: mail.split('@')[0] })
      const base = normalizeUsername(mail.split('@')[0]) || 'user'
      let uname = base
      for (let i = 0; i < 40; i++) {
        if (!(await usernameTaken(uname))) break
        uname = base + Math.floor(10 + Math.random() * 89)
      }
      try {
        await saveProfile(cred.user.uid, {
        uid: cred.user.uid,
        name: mail.split('@')[0],
        username: uname,
        email: mail,
        photoURL: '',
        status: 'В сети',
        statusColor: '#10b981',
        minds: 200,
        verified: false,
        onboarded: false,
          emailPending: true,
          createdAt: Date.now(),
        })
      } catch (e) {
        // Database is not open yet: remove the half-made account so the user can retry.
        await deleteUser(cred.user).catch(() => {})
        throw e
      }
      await claimUsername(cred.user.uid, uname).catch(() => {})
      await sendEmailVerification(cred.user).catch(() => {})
    } catch (err: any) {
      setError(mapError(err))
    } finally {
      setBusy(false)
    }
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), pass)
    } catch (err: any) {
      setError(mapError(err))
    } finally {
      setBusy(false)
    }
  }

  async function resetPassword() {
    if (!email.trim()) return setError('Сначала введите e-mail.')
    try {
      await sendPasswordResetEmail(auth, email.trim())
      setInfo('Письмо для смены пароля отправлено на ' + email.trim())
    } catch (err: any) {
      setError(mapError(err))
    }
  }

  async function checkVerified() {
    setChecking(true)
    setError('')
    try {
      await auth.currentUser?.reload()
      const u = auth.currentUser
      if (u?.emailVerified) {
        await saveProfile(u.uid, { emailPending: false, emailVerified: true })
      } else {
        setError('Почта ещё не подтверждена. Откройте письмо и нажмите кнопку в нём.')
      }
    } finally {
      setChecking(false)
    }
  }

  async function resend() {
    try {
      await sendEmailVerification(auth.currentUser!)
      setInfo('Письмо отправлено снова.')
    } catch {
      setError('Не удалось отправить письмо. Подождите немного и попробуйте снова.')
    }
  }

  async function skipVerify() {
    if (!user) return
    await saveProfile(user.uid, { emailPending: false })
  }

  /* ---------------- email confirmation screen ---------------- */
  if (pending) {
    return (
      <div className="auth-onboard">
        <div className="aurora"><i /><i /><i /><i /></div>
        <div className="onboard-panel">
          <div className="mail-emoji">{provider.emoji}</div>
          <h1>Подтвердите почту</h1>
          <p className="onboard-sub">
            Мы отправили письмо на <b>{profile?.email}</b>. Откройте его и нажмите кнопку подтверждения.
          </p>
          <a className="btn btn-primary" href={provider.url} target="_blank" rel="noreferrer">
            Перейти в {provider.name}
          </a>
          <button className="btn btn-ghost" onClick={checkVerified} disabled={checking}>
            {checking ? <Spinner small /> : 'Я подтвердил — продолжить'}
          </button>
          {error ? <div className="error">{error}</div> : null}
          {info ? <div className="ok-box">{info}</div> : null}
          <div className="onboard-links">
            <button className="link" onClick={resend}>Отправить письмо снова</button>
            <button className="link" onClick={skipVerify}>Позже</button>
            <button className="link" onClick={logout}>Другой аккаунт</button>
          </div>
        </div>
      </div>
    )
  }

  /* ---------------- welcome ---------------- */
  if (stage === 'hello') {
    return (
      <div className="welcome">
        <div className="aurora"><i /><i /><i /><i /></div>
        <div className="welcome-inner">
          <div className="welcome-logo">M</div>
          <h1 className="welcome-title">Добро пожаловать<br />в MetroChat!</h1>
          <p className="welcome-sub">Сообщения, группы, каналы и Metro AI. Быстро, красиво и бесплатно.</p>
          <div className="welcome-actions">
            <button className="btn btn-primary btn-lg" onClick={() => setStage('signup')}>
              Зарегистрироваться
            </button>
            <button className="btn btn-glass btn-lg" onClick={() => setStage('signin')}>
              Войти
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-onboard">
      <div className="aurora"><i /><i /><i /><i /></div>
      <form className="onboard-panel" onSubmit={stage === 'signup' ? signUp : signIn}>
        <button type="button" className="auth-back" onClick={() => { setStage('hello'); setError('') }}>
          ← Назад
        </button>
        <h1>{stage === 'signup' ? 'Создать аккаунт' : 'С возвращением'}</h1>
        <p className="onboard-sub">
          {stage === 'signup' ? 'Почта и пароль. Дальше — настройка профиля.' : 'Введите почту и пароль от аккаунта.'}
        </p>

        <label className="field">
          <span className="field-label">Электронная почта</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@mail.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">Пароль</span>
          <input
            type="password"
            autoComplete={stage === 'signup' ? 'new-password' : 'current-password'}
            placeholder="••••••••"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
          />
        </label>
        {stage === 'signup' ? (
          <>
            <label className="field">
              <span className="field-label">Повторите пароль</span>
              <input
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                value={pass2}
                onChange={(e) => setPass2(e.target.value)}
              />
            </label>
            <button type="button" className={agree ? 'check on' : 'check'} onClick={() => setAgree(!agree)}>
              <span className="check-box">{agree ? '✓' : ''}</span>
              <span>
                Я согласен с <b>лицензионным соглашением</b> и <b>условиями пользования</b>
              </span>
            </button>
          </>
        ) : null}

        {error ? <div className="error">{error}</div> : null}
        {info ? <div className="ok-box">{info}</div> : null}

        <button className="btn btn-primary btn-lg" disabled={busy}>
          {busy ? <Spinner small /> : stage === 'signup' ? 'Продолжить' : 'Войти'}
        </button>

        {stage === 'signin' ? (
          <button type="button" className="link center-link" onClick={resetPassword}>
            Забыли пароль?
          </button>
        ) : null}
        <p className="hint center-text">MetroChat не продаёт ваши данные. Пароль хранит Firebase.</p>
      </form>
    </div>
  )
}

/** Asks for the authenticator code when 2FA is on and this device is new. */
export function TwoFAGate() {
  const { user, profile, logout } = useApp()
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [remote, setRemote] = useState<any>(null)
  const [pin, setPin] = useState('')

  /* Ask a device that is already signed in to show two digits. */
  const statusRef = useRef('')

  useEffect(() => {
    if (!user) return
    const uid = user.uid
    createApproval(uid, profile?.name || 'Я').catch(() => {})
    const off = subscribeApproval(uid, (v) => {
      statusRef.current = v?.status || ''
      setRemote(v)
    })
    return () => {
      off()
      // Keep an approved request: the trusted device shows its "done" card and removes it.
      if (statusRef.current !== 'approved') closeApproval(uid)
    }
  }, [user?.uid])

  function enter() {
    sessionStorage.setItem('mc_2fa', '1')
    window.dispatchEvent(new Event('mc:refresh'))
  }

  useEffect(() => {
    if (!user) return
    if (remote?.status === 'approved') {
      enter()
      closeApproval(user.uid)
    }
    if (remote?.status === 'denied') setErr('Вход отклонили на другом устройстве.')
  }, [remote?.status])

  async function submitPin() {
    setErr('')
    if (!user) return
    if (pin.length !== 2) return setErr('Введите две цифры.')
    if (!remote) return setErr('Нет связи. Проверьте интернет.')
    if (!remote.code) return setErr('На другом устройстве окно ещё не открылось. Подождите немного.')
    if (pin === String(remote.code)) {
      setBusy(true)
      await approveApproval(user.uid, user.uid, profile?.name || 'Я').catch(() => {})
      setBusy(false)
    } else {
      setErr('Цифры не совпали. Посмотрите на другом устройстве.')
      setPin('')
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      const s = await val('secrets/' + user.uid)
      const secret = s?.twoFASecret || ''
      const backup: string[] = s?.backupCodes || []
      const ok = secret ? await checkTotp(secret, code) : false
      if (ok || backup.includes(code.toUpperCase())) {
        sessionStorage.setItem('mc_2fa', '1')
        window.dispatchEvent(new Event('mc:refresh'))
      } else {
        setErr('Код не подошёл. Возьмите следующий код в приложении.')
      }
    } catch {
      setErr('Не удалось проверить код. Попробуйте снова.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-onboard">
      <div className="aurora"><i /><i /><i /><i /></div>
      <div className="onboard-panel">
        <div className="mail-emoji">🔐</div>
        <h1>Подтвердите вход</h1>
        <p className="onboard-sub">
          Откройте MetroChat на уже доверенном устройстве. Там появится окно с двумя цифрами.
          Введите их здесь.
        </p>
        <input
          className="code-input"
          inputMode="numeric"
          maxLength={2}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          placeholder="00"
          style={{ letterSpacing: '0.6em', fontSize: 34 }}
        />
        <button className="btn btn-primary btn-lg" disabled={busy || pin.length !== 2} onClick={submitPin}>
          {busy ? <Spinner small /> : 'Подтвердить код'}
        </button>
        <p className="hint">{remote?.code ? 'Код ожидает на другом устройстве.' : 'Ждём окно на другом устройстве…'}</p>

        {err ? <div className="error">{err}</div> : null}

        <details className="gate-more">
          <summary>Ввести код из приложения-аутентификатора</summary>
          <form onSubmit={submit}>
            <input
              className="code-input"
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 9))}
              placeholder="000000"
            />
            <button className="btn btn-primary" disabled={busy || code.length < 6}>
              {busy ? <Spinner small /> : 'Подтвердить'}
            </button>
          </form>
        </details>

        <button type="button" className="link center-link" onClick={logout}>Выйти</button>
      </div>
    </div>
  )
}
