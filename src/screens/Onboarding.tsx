import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context'
import { normalizeUsername } from '../lib'
import { claimUsername, saveProfile, setAt, usernameTaken } from '../rtdb'
import { STATUSES } from '../data'
import { daysToBirthday, factForDate, zodiacFor } from '../device'
import { Avatar, Spinner } from '../ui'
import { backupCodes, checkTotp, otpauthUrl, qrImage, randomSecret } from '../totp'

const compress = (file: File, size = 320): Promise<string> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const s = Math.min(img.width, img.height)
      const c = document.createElement('canvas')
      c.width = size
      c.height = size
      const ctx = c.getContext('2d')!
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => reject(new Error('Не удалось прочитать фото'))
    img.src = url
  })

function Confetti() {
  const bits = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.2,
        dur: 1.8 + Math.random() * 1.4,
        color: ['#10b981', '#0ea5e9', '#f59e0b', '#ec4899', '#8b5cf6'][i % 5],
        size: 6 + Math.random() * 8,
      })),
    []
  )
  return (
    <div className="confetti">
      {bits.map((b, i) => (
        <span
          key={i}
          style={{
            left: b.left + '%',
            animationDelay: b.delay + 's',
            animationDuration: b.dur + 's',
            background: b.color,
            width: b.size,
            height: b.size * 1.6,
          }}
        />
      ))}
    </div>
  )
}

export default function Onboarding() {
  const { user, profile } = useApp()
  const [step, setStep] = useState(0)
  const [name, setName] = useState(profile?.name || '')
  const [surname, setSurname] = useState('')
  const [bio, setBio] = useState(profile?.bio || '')
  const [username, setUsername] = useState(profile?.username || '')
  const [birthday, setBirthday] = useState('')
  const [photo, setPhoto] = useState(profile?.photoURL || '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [status, setStatus] = useState(profile?.status || STATUSES[0].label)
  const [notify, setNotify] = useState(false)
  const [canInstall, setCanInstall] = useState<any>(null)
  const [twoFA, setTwoFA] = useState(false)
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [codes, setCodes] = useState<string[]>([])
  const installRef = useRef<any>(null)

  useEffect(() => {
    if (!profile) return
    if (!name) setName(profile.name || '')
    if (!username) setUsername(profile.username || '')
    if (!photo && profile.photoURL) setPhoto(profile.photoURL)
  }, [profile?.uid])

  useEffect(() => {
    const onPrompt = (e: any) => {
      e.preventDefault()
      installRef.current = e
      setCanInstall(e)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  const bday = useMemo(() => (birthday ? daysToBirthday(birthday) : null), [birthday])
  const zod = useMemo(() => {
    if (!birthday) return null
    const d = new Date(birthday)
    if (isNaN(d.getTime())) return null
    return zodiacFor(d.getMonth() + 1, d.getDate())
  }, [birthday])

  async function next() {
    setErr('')
    if (step === 1) {
      if (name.trim().length < 2) return setErr('Введите имя.')
      const uname = normalizeUsername(username.replace(/^@/, ''))
      if (uname.length < 3) return setErr('Никнейм: не меньше 3 символов, латиница, цифры и _.')
      if (uname !== profile?.username && (await usernameTaken(uname))) return setErr('Этот никнейм уже занят.')
      setBusy(true)
      try {
        const st = STATUSES.find((s) => s.label === status) || STATUSES[0]
        await saveProfile(user.uid, {
          name: name.trim(),
          surname: surname.trim(),
          bio: bio.trim(),
          username: uname,
          status: st.label,
          statusColor: st.color,
        })
        if (uname !== profile?.username) await claimUsername(user.uid, uname).catch(() => {})
      } catch (e: any) {
        setErr(e.message || 'Не удалось сохранить.')
        setBusy(false)
        return
      } finally {
        setBusy(false)
      }
    }
    if (step === 2) {
      setBusy(true)
      try {
        if (birthday) await saveProfile(user.uid, { birthday })
      } catch {
        /* ignore */
      } finally {
        setBusy(false)
      }
    }
    if (step === 3) {
      setBusy(true)
      try {
        if (photo) await saveProfile(user.uid, { photoURL: photo })
      } catch {
        /* ignore */
      } finally {
        setBusy(false)
      }
    }
    setStep(step + 1)
  }

  async function askNotifications() {
    try {
      const p = await Notification.requestPermission()
      setNotify(p === 'granted')
      if (user) await saveProfile(user.uid, { notify: p === 'granted' })
    } catch {
      setNotify(false)
    }
  }

  async function installPWA() {
    if (installRef.current) {
      installRef.current.prompt()
      installRef.current = null
    } else {
      setErr('Откройте меню браузера и выберите «Установить приложение» или «На экран Домой».')
    }
  }

  async function start2FA() {
    const s = randomSecret()
    setSecret(s)
    setTwoFA(true)
  }

  async function confirm2FA() {
    const ok = await checkTotp(secret, code)
    if (!ok) return setErr('Код не подошёл. Попробуйте следующий.')
    const list = backupCodes(8)
    setCodes(list)
    await setAt('secrets/' + user.uid, { twoFASecret: secret, backupCodes: list })
    await saveProfile(user.uid, { twoFAEnabled: true })
    setErr('')
  }

  async function finish() {
    setBusy(true)
    try {
      await saveProfile(user.uid, { onboarded: true })
    } finally {
      setBusy(false)
    }
  }

  const total = 4
  const progress = Math.min(100, Math.round((step / total) * 100))

  return (
    <div className="auth-onboard">
      <div className="aurora"><i /><i /><i /><i /></div>
      {step > 0 && step < 4 ? (
        <div className="ob-progress"><span style={{ width: progress + '%' }} /></div>
      ) : null}

      {step === 0 && (
        <div className="onboard-panel pop">
          <div className="wave-emoji">👋</div>
          <h1>Привет!</h1>
          <p className="onboard-sub">Нам нужно немного данных, чтобы настроить ваш аккаунт. Это займёт минуту.</p>
          <div className="ob-dots"><i className="on" /><i /><i /></div>
          <button className="btn btn-primary btn-lg" onClick={() => setStep(1)}>Далее</button>
        </div>
      )}

      {step === 1 && (
        <div className="onboard-panel pop">
          <h1>Как вас зовут?</h1>
          <p className="onboard-sub">Имя видно другим людям. Ник — для поиска.</p>
          <label className="field">
            <span className="field-label">Имя</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Кирилл" />
          </label>
          <label className="field">
            <span className="field-label">Фамилия</span>
            <input value={surname} onChange={(e) => setSurname(e.target.value)} placeholder="Необязательно" />
          </label>
          <label className="field">
            <span className="field-label">Никнейм</span>
            <input value={username} onChange={(e) => setUsername(normalizeUsername(e.target.value))} placeholder="metroharta" />
          </label>
          <label className="field">
            <span className="field-label">О себе</span>
            <input value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Пара слов о вас" maxLength={80} />
          </label>
          <label className="field">
            <span className="field-label">Статус</span>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.map((s) => <option key={s.label}>{s.label}</option>)}
            </select>
          </label>
          {err ? <div className="error">{err}</div> : null}
          <button className="btn btn-primary btn-lg" onClick={next} disabled={busy}>
            {busy ? <Spinner small /> : 'Далее'}
          </button>
          <div className="ob-dots"><i className="on" /><i className="on" /><i /></div>
        </div>
      )}

      {step === 2 && (
        <div className="onboard-panel pop">
          <h1>Дата рождения</h1>
          <p className="onboard-sub">Покажем возраст, знак зодиака и подсказку про ваш день.</p>
          <label className="field">
            <span className="field-label">Дата рождения</span>
            <input type="date" value={birthday} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setBirthday(e.target.value)} />
          </label>

          {bday && zod && birthday ? (
            <div className="know-card">
              <div className="know-title">✨ Знали ли вы?</div>
              <div className="know-row">
                <div className="know-item">
                  <span className="know-big">{bday.days === 0 ? '🎉' : bday.days}</span>
                  <small>{bday.days === 0 ? 'Сегодня!' : 'дней до дня рождения'}</small>
                </div>
                <div className="know-item">
                  <span className="know-big">{zod.emoji}</span>
                  <small>{zod.name}</small>
                </div>
                <div className="know-item">
                  <span className="know-big">{bday.age}</span>
                  <small>лет</small>
                </div>
              </div>
              <p className="know-fact">{factForDate(birthday)}</p>
            </div>
          ) : null}

          {err ? <div className="error">{err}</div> : null}
          <button className="btn btn-primary btn-lg" onClick={next} disabled={busy}>
            {busy ? <Spinner small /> : 'Далее'}
          </button>
          <button className="btn btn-glass" onClick={() => { setBirthday(''); setStep(3) }}>
            Не указывать дату рождения
          </button>
        </div>
      )}

      {step === 3 && (
        <div className="onboard-panel pop">
          <h1>Фото профиля</h1>
          <p className="onboard-sub">Круглое фото смотрится лучше всего. Можно пропустить.</p>
          <div className="photo-pick">
            <Avatar name={name} src={photo} size={132} />
            <label className="btn btn-glass btn-small">
              Выбрать фото
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  try {
                    setPhoto(await compress(f))
                  } catch {
                    setErr('Не удалось обработать фото.')
                  }
                }}
              />
            </label>
          </div>
          {err ? <div className="error">{err}</div> : null}
          <button className="btn btn-primary btn-lg" onClick={next} disabled={busy}>
            {busy ? <Spinner small /> : 'Далее'}
          </button>
          <button className="btn btn-glass" onClick={() => setStep(4)}>Пропустить фото</button>
        </div>
      )}

      {step === 4 && (
        <div className="onboard-panel pop">
          <h1>Почти готово</h1>
          <p className="onboard-sub">Три полезные настройки. Любую можно включить позже.</p>

          <button className={notify ? 'setup-row on' : 'setup-row'} onClick={askNotifications}>
            <span className="setup-ico">🔔</span>
            <span className="setup-main">
              <b>Уведомления</b>
              <small>{notify ? 'Включены' : 'Не пропускайте сообщения'}</small>
            </span>
            <span className="switch"><i /></span>
          </button>

          <button className="setup-row" onClick={installPWA}>
            <span className="setup-ico">📲</span>
            <span className="setup-main">
              <b>Установить MetroChat</b>
              <small>{canInstall ? 'Как приложение на устройство' : 'Через меню браузера'}</small>
            </span>
            <span className="chev">›</span>
          </button>

          <button className={twoFA ? 'setup-row on' : 'setup-row'} onClick={start2FA}>
            <span className="setup-ico">🔐</span>
            <span className="setup-main">
              <b>Двухфакторная защита</b>
              <small>{profile?.twoFAEnabled ? 'Уже включена' : 'Код из приложения-аутентификатора'}</small>
            </span>
            <span className="chev">›</span>
          </button>

          {twoFA && !codes.length ? (
            <div className="twofa-box">
              <img src={qrImage(otpauthUrl(secret, profile?.username || 'me'), 170)} alt="QR" width={170} height={170} />
              <p className="hint">Отсканируйте QR в Google Authenticator, Authy или 1Password и введите 6 цифр.</p>
              <div className="secret">{secret.match(/.{1,4}/g)?.join(' ')}</div>
              <input className="code-input" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="000000" />
              <button className="btn btn-primary btn-small" onClick={confirm2FA} disabled={code.length !== 6}>Включить</button>
            </div>
          ) : null}

          {codes.length ? (
            <div className="ok-box">
              <b>Резервные коды</b>
              <div className="codes">{codes.map((c) => <span key={c}>{c}</span>)}</div>
            </div>
          ) : null}

          {err ? <div className="error">{err}</div> : null}
          <button className="btn btn-primary btn-lg" onClick={() => setStep(5)}>Далее</button>
          <button className="btn btn-glass" onClick={() => setStep(5)}>Пропустить</button>
        </div>
      )}

      {step === 5 && (
        <div className="onboard-panel pop final">
          <Confetti />
          <div className="final-emoji">🎉</div>
          <h1>Всё готово!</h1>
          <p className="onboard-sub">Аккаунт настроен. Добро пожаловать в MetroChat, {name || 'друг'}!</p>
          <button className="btn btn-primary btn-lg" onClick={finish} disabled={busy}>
            {busy ? <Spinner small /> : 'Начать общение'}
          </button>
        </div>
      )}
    </div>
  )
}
