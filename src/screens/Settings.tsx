import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context'
import { Avatar, Badge, Icon, Sheet, Spinner, useToast } from '../ui'
import { ACCENTS, DEFAULT_THEME, Theme } from '../theme'
import { saveProfile, saveSettings, subscribeMyChats, Chat, chatTitle, saveFolders, setAt, val } from '../rtdb'
import {
  canUseBiometrics,
  disableBiometrics,
  biometricsEnabled,
  registerBiometrics,
  unlockWithBiometrics,
} from '../webauthn'
import { backupCodes, checkTotp, otpauthUrl, qrImage, randomSecret } from '../totp'
import { deviceInfo } from '../device'

const SECTIONS = [
  { key: 'appearance', title: 'Оформление', emoji: '🎨', sub: 'Тема, цвет, иконка, жидкое стекло' },
  { key: 'notifications', title: 'Уведомления и звук', emoji: '🔔', sub: 'Громкость и звуки чатов' },
  { key: 'folders', title: 'Папка с чатами', emoji: '📁', sub: 'До 20 групп чатов' },
  { key: 'security', title: 'Безопасность', emoji: '🛡️', sub: '2FA, вход по лицу, сеансы' },
  { key: 'privacy', title: 'Конфиденциальность', emoji: '👁️', sub: '«Печатает», видимость' },
  { key: 'support', title: 'Поддержка', emoji: '💬', sub: 'Почта и политика' },
]

export default function Settings({
  back,
  push,
  section,
}: {
  back: () => void
  push: (r: any) => void
  section?: string
}) {
  const { user, profile, settings, theme, saveTheme } = useApp()
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  if (!section) {
    return (
      <div className="screen sub-screen">
        <header className="sub-header">
          <button className="icon-btn" onClick={back}><Icon name="back" size={22} /></button>
          <h1>Настройки</h1>
          <span style={{ width: 40 }} />
        </header>
        <div className="screen-body">
          <button className="settings-head" onClick={() => push({ name: 'profile' })}>
            <Avatar name={profile?.name} src={profile?.photoURL} size={62} />
            <div className="row-main">
              <div className="settings-name">{profile?.name}</div>
              <div className="row-sub">@{profile?.username}</div>
            </div>
            <span className="chev">›</span>
          </button>
          <div className="settings-list">
            {SECTIONS.map((s) => (
              <button className="list-row" key={s.key} onClick={() => push({ name: s.key })}>
                <span className="lr-emoji">{s.emoji}</span>
                <span className="lr-main">
                  <b>{s.title}</b>
                  <small>{s.sub}</small>
                </span>
                <span className="chev">›</span>
              </button>
            ))}
          </div>
          <p className="hint">MetroChat Beta · metrochat-2 · Realtime Database</p>
        </div>
      </div>
    )
  }

  const Head = (
    <header className="sub-header">
      <button className="icon-btn" onClick={back}><Icon name="back" size={22} /></button>
      <h1>{SECTIONS.find((s) => s.key === section)?.title}</h1>
      <span style={{ width: 40 }} />
    </header>
  )

  /* ---------------------------- appearance ---------------------------- */
  if (section === 'appearance') {
    return (
      <div className="screen sub-screen">
        {Head}
        <div className="screen-body">
          <div className="set-group">
            <div className="set-group-title">Тема</div>
            <button className="list-row" onClick={() => saveTheme({ mode: theme.mode === 'dark' ? 'light' : 'dark' })}>
              <span className="lr-emoji">{theme.mode === 'dark' ? '🌙' : '☀️'}</span>
              <span className="lr-main"><b>Тёмная тема</b><small>{theme.mode === 'dark' ? 'Включена' : 'Выключена'}</small></span>
              <Toggle on={theme.mode === 'dark'} />
            </button>
            <button className="list-row" onClick={() => saveTheme({ glass: !theme.glass })}>
              <span className="lr-emoji">💧</span>
              <span className="lr-main"><b>Жидкое стекло</b><small>Полупрозрачные элементы и переключатели</small></span>
              <Toggle on={theme.glass} />
            </button>
          </div>

          <div className="set-group">
            <div className="set-group-title">Цветовая тема</div>
            <div className="accent-grid">
              {ACCENTS.map((a) => (
                <button
                  key={a.key}
                  className={theme.accent === a.a ? 'accent on' : 'accent'}
                  onClick={() => saveTheme({ accent: a.a, accent2: a.b })}
                >
                  <span style={{ background: `linear-gradient(135deg, ${a.a}, ${a.b})` }} />
                  <small>{a.name}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="set-group">
            <div className="set-group-title">Иконка приложения</div>
            <div className="appicon-grid">
              {['M', '🚇', '💬', '✦', '🎈', '🛰️'].map((ic, i) => (
                <button
                  key={i}
                  className={settings.appIcon === ic ? 'appicon on' : 'appicon'}
                  onClick={() => {
                    saveSettings(user.uid, { appIcon: ic })
                    toast('Иконка сохранена')
                  }}
                >
                  {ic}
                </button>
              ))}
            </div>
            <p className="hint">Иконка показывается в шапке приложения и на экране загрузки.</p>
          </div>

          <div className="set-group">
            <div className="set-group-title">Фон чатов</div>
            <div className="pattern-grid">
              {[
                ['soft', 'Мягкий'],
                ['dots', 'Точки'],
                ['grid', 'Сетка'],
                ['waves', 'Волны'],
                ['aurora', 'Аврора'],
                ['paper', 'Бумага'],
              ].map(([key, name]) => (
                <button
                  key={key}
                  className={theme.bubbles === key ? 'pattern on' : 'pattern'}
                  onClick={() => saveTheme({ bubbles: key })}
                >
                  <span className={'pattern-prev p-' + key} />
                  <small>{name}</small>
                </button>
              ))}
            </div>
          </div>

          <button
            className="btn btn-ghost"
            onClick={() => {
              saveTheme(DEFAULT_THEME)
              toast('Настройки оформления сброшены')
            }}
          >
            Сбросить оформление
          </button>
        </div>
      </div>
    )
  }

  /* --------------------------- notifications -------------------------- */
  if (section === 'notifications') {
    const n = settings.notify || {}
    const set = (patch: any) => saveSettings(user.uid, { notify: { ...n, ...patch } })
    return (
      <div className="screen sub-screen">
        {Head}
        <div className="screen-body">
          <div className="set-group">
            <button
              className="list-row"
              onClick={async () => {
                if (!('Notification' in window)) return toast('Браузер не умеет уведомления')
                const p = await Notification.requestPermission()
                set({ enabled: p === 'granted' })
                toast(p === 'granted' ? 'Уведомления включены' : 'Разрешение не выдано')
              }}
            >
              <span className="lr-emoji">🔔</span>
              <span className="lr-main"><b>Разрешить уведомления</b><small>Push и звук в браузере</small></span>
              <Toggle on={!!n.enabled} />
            </button>
            <button className="list-row" onClick={() => set({ preview: !n.preview })}>
              <span className="lr-emoji">👀</span>
              <span className="lr-main"><b>Показывать текст</b><small>Текст сообщения в уведомлении</small></span>
              <Toggle on={n.preview !== false} />
            </button>
            <button className="list-row" onClick={() => set({ sound: !n.sound })}>
              <span className="lr-emoji">🔊</span>
              <span className="lr-main"><b>Звук сообщений</b><small>Короткий сигнал</small></span>
              <Toggle on={n.sound !== false} />
            </button>
            <button className="list-row" onClick={() => set({ vibration: !n.vibration })}>
              <span className="lr-emoji">📳</span>
              <span className="lr-main"><b>Вибрация</b><small>Если устройство поддерживает</small></span>
              <Toggle on={!!n.vibration} />
            </button>
          </div>

          <div className="set-group">
            <div className="set-group-title">Громкость</div>
            <Slider label="Общая громкость" value={n.volume ?? 70} onChange={(v) => set({ volume: v })} />
            <Slider label="Личные чаты" value={n.volumeDM ?? 70} onChange={(v) => set({ volumeDM: v })} />
            <Slider label="Группы" value={n.volumeGroup ?? 50} onChange={(v) => set({ volumeGroup: v })} />
            <Slider label="Каналы" value={n.volumeChannel ?? 30} onChange={(v) => set({ volumeChannel: v })} />
          </div>

          <div className="set-group">
            <div className="set-group-title">Тихие часы</div>
            <button className="list-row" onClick={() => set({ quiet: !n.quiet })}>
              <span className="lr-emoji">🌙</span>
              <span className="lr-main"><b>Не беспокоить ночью</b><small>С 23:00 до 08:00</small></span>
              <Toggle on={!!n.quiet} />
            </button>
          </div>
        </div>
      </div>
    )
  }

  /* ----------------------------- folders ------------------------------ */
  if (section === 'folders') return <FoldersSection uid={user.uid} Head={Head} />

  /* ---------------------------- security ----------------------------- */
  if (section === 'security')
    return <SecuritySection uid={user.uid} profile={profile} Head={Head} toast={toast} />

  /* ----------------------------- privacy ----------------------------- */
  if (section === 'privacy') {
    const p = settings.privacy || {}
    const set = (patch: any) => saveSettings(user.uid, { privacy: { ...p, ...patch } })
    return (
      <div className="screen sub-screen">
        {Head}
        <div className="screen-body">
          <div className="set-group">
            <div className="set-group-title">Кто видит, что вы в сети</div>
            {[
              ['everybody', 'Все'],
              ['contacts', 'Только контакты'],
              ['nobody', 'Никто'],
            ].map(([k, label]) => (
              <button className="list-row" key={k} onClick={() => set({ online: k })}>
                <span className="lr-emoji">{k === 'everybody' ? '🌍' : k === 'contacts' ? '👥' : '🚫'}</span>
                <span className="lr-main"><b>{label}</b></span>
                {p.online === k || (!p.online && k === 'everybody') ? <Icon name="check" size={18} /> : null}
              </button>
            ))}
          </div>

          <div className="set-group">
            <div className="set-group-title">Отметки</div>
            <button className="list-row" onClick={() => set({ typingOff: !p.typingOff })}>
              <span className="lr-emoji">✍️</span>
              <span className="lr-main"><b>Скрыть «печатает…»</b><small>Другие не увидят, что вы печатаете</small></span>
              <Toggle on={!!p.typingOff} />
            </button>
            <button className="list-row" onClick={() => set({ readsOff: !p.readsOff })}>
              <span className="lr-emoji">✅</span>
              <span className="lr-main"><b>Скрыть прочтение</b><small>Галочки не будут появляться</small></span>
              <Toggle on={!!p.readsOff} />
            </button>
            <button className="list-row" onClick={() => set({ lastSeenOff: !p.lastSeenOff })}>
              <span className="lr-emoji">🕓</span>
              <span className="lr-main"><b>Скрыть «был(а) недавно»</b></span>
              <Toggle on={!!p.lastSeenOff} />
            </button>
          </div>

          <div className="set-group">
            <div className="set-group-title">Приватность</div>
            <button className="list-row" onClick={() => set({ callsFrom: p.callsFrom === 'contacts' ? 'everybody' : 'contacts' })}>
              <span className="lr-emoji">📞</span>
              <span className="lr-main"><b>Звонки</b><small>{p.callsFrom === 'contacts' ? 'Только контакты' : 'Все'}</small></span>
              <span className="chev">›</span>
            </button>
            <button className="list-row" onClick={() => set({ giftsFrom: p.giftsFrom === 'contacts' ? 'everybody' : 'contacts' })}>
              <span className="lr-emoji">🎁</span>
              <span className="lr-main"><b>Кто может дарить подарки</b><small>{p.giftsFrom === 'contacts' ? 'Только контакты' : 'Все'}</small></span>
              <span className="chev">›</span>
            </button>
            <button className="list-row" onClick={() => set({ findMe: !p.findMe })}>
              <span className="lr-emoji">🔍</span>
              <span className="lr-main"><b>Находить меня по @нику</b></span>
              <Toggle on={p.findMe !== false} />
            </button>
            <button className="list-row" onClick={() => set({ forward: !p.forward })}>
              <span className="lr-emoji">↪️</span>
              <span className="lr-main"><b>Запретить пересылку</b><small>Защита ваших сообщений</small></span>
              <Toggle on={!!p.forward} />
            </button>
          </div>

          <div className="set-group">
            <div className="set-group-title">Данные</div>
            <button className="list-row" onClick={() => set({ autoDelete: !p.autoDelete })}>
              <span className="lr-emoji">🧹</span>
              <span className="lr-main"><b>Удалять историю</b><small>Через 90 дней</small></span>
              <Toggle on={!!p.autoDelete} />
            </button>
            <button
              className="list-row"
              onClick={() => {
                const data = JSON.stringify({ profile, settings }, null, 2)
                const blob = new Blob([data], { type: 'application/json' })
                const a = document.createElement('a')
                a.href = URL.createObjectURL(blob)
                a.download = 'metrochat-data.json'
                a.click()
              }}
            >
              <span className="lr-emoji">⬇️</span>
              <span className="lr-main"><b>Скачать мои данные</b><small>Файл JSON</small></span>
              <span className="chev">›</span>
            </button>
          </div>
        </div>
      </div>
    )
  }

  /* ----------------------------- support ----------------------------- */
  return (
    <div className="screen sub-screen">
      {Head}
      <div className="screen-body">
        <div className="support-hero">
          <div className="support-ico">💬</div>
          <h2>Поддержка MetroChat</h2>
          <p>Пишите нам на почту. Отвечаем в течение 24 часов.</p>
        </div>
        <a className="btn btn-primary" href="mailto:metrochatsupport@gmail.com?subject=MetroChat%20—%20помощь">
          Написать на metrochatsupport@gmail.com
        </a>
        <button className="list-row" onClick={() => { navigator.clipboard?.writeText('metrochatsupport@gmail.com'); toast('Адрес скопирован') }}>
          <span className="lr-emoji">📋</span>
          <span className="lr-main"><b>Скопировать адрес</b><small>metrochatsupport@gmail.com</small></span>
          <span className="chev">›</span>
        </button>
        <div className="set-group">
          <div className="set-group-title">Документы</div>
          <button className="list-row" onClick={() => toast('Документ появится позже')}>
            <span className="lr-emoji">📄</span>
            <span className="lr-main"><b>Лицензионное соглашение</b></span>
            <span className="chev">›</span>
          </button>
          <button className="list-row" onClick={() => toast('Документ появится позже')}>
            <span className="lr-emoji">🔒</span>
            <span className="lr-main"><b>Политика конфиденциальности</b><small>Скоро</small></span>
            <span className="chev">›</span>
          </button>
        </div>
        <p className="hint">MetroChat Beta 1.1 · metrochat-2</p>
      </div>
    </div>
  )
}

export function Toggle({ on }: { on: boolean }) {
  return (
    <span className={on ? 'switch glass on' : 'switch glass'}>
      <i />
    </span>
  )
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="slider-row">
      <span>{label}</span>
      <input type="range" min={0} max={100} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <b>{value}</b>
    </label>
  )
}

/* ------------------------------- folders ------------------------------ */
function FoldersSection({ uid, Head }: { uid: string; Head: any }) {
  const toast = useToast()
  const [chats, setChats] = useState<Chat[]>([])
  const [folders, setFolders] = useState<any[]>([])
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<any>(null)

  useEffect(() => {
    const un = subscribeMyChats(uid, setChats)
    let off: any
    import('../rtdb').then((m) => {
      off = m.subscribeFolders(uid, setFolders)
    })
    return () => {
      un()
      off?.()
    }
  }, [uid])

  const persist = (list: any[]) => {
    setFolders(list)
    saveFolders(uid, list).catch((e) => toast(e.message || 'Не удалось сохранить'))
  }

  function addFolder() {
    if (folders.length >= 20) return toast('Уже 20 папок — это максимум')
    if (name.trim().length < 1) return toast('Введите название папки')
    persist([...folders, { id: 'f' + Date.now(), name: name.trim(), emoji: '📁', chats: [] }])
    setName('')
  }

  return (
    <div className="screen sub-screen">
      {Head}
      <div className="screen-body">
        <p className="hint">Создайте до 20 папок и разложите чаты по группам. Папки видны на главном экране.</p>
        <div className="folder-add">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Название папки" maxLength={20} />
          <button className="btn btn-primary btn-small" onClick={addFolder}><Icon name="plus" size={18} /></button>
        </div>
        {folders.map((f) => (
          <div className="folder-card" key={f.id}>
            <div className="folder-head">
              <b>📁 {f.name}</b>
              <span className="row-sub">{(f.chats || []).length} чатов</span>
              <button className="icon-btn" onClick={() => persist(folders.filter((x) => x.id !== f.id))}>
                <Icon name="trash" size={16} />
              </button>
            </div>
            <button className="btn btn-ghost btn-small" onClick={() => setEditing(f)}>Добавить чаты</button>
          </div>
        ))}

        <Sheet open={!!editing} onClose={() => setEditing(null)} title={'Чаты в папке «' + (editing?.name || '') + '»'}>
          {chats.map((c) => {
            const checked = (editing?.chats || []).includes(c.id)
            return (
              <button
                className="list-row"
                key={c.id}
                onClick={() => {
                  const list = folders.map((f) =>
                    f.id === editing.id
                      ? {
                          ...f,
                          chats: checked ? f.chats.filter((x: string) => x !== c.id) : [...(f.chats || []), c.id],
                        }
                      : f
                  )
                  persist(list)
                  setEditing({ ...editing, chats: checked ? editing.chats.filter((x: string) => x !== c.id) : [...(editing.chats || []), c.id] })
                }}
              >
                <Avatar name={chatTitle(c, uid)} src={c.photoURL} size={38} seed={c.id} />
                <span className="lr-main"><b>{chatTitle(c, uid)}</b></span>
                {checked ? <Icon name="check" size={18} /> : null}
              </button>
            )
          })}
        </Sheet>
      </div>
    </div>
  )
}

/* ------------------------------ security ------------------------------ */
function SecuritySection({ uid, profile, Head, toast }: any) {
  const [bioOn, setBioOn] = useState(biometricsEnabled())
  const [bioOk, setBioOk] = useState(false)
  const [twoFA, setTwoFA] = useState<any>(!!profile?.twoFAEnabled)
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [codes, setCodes] = useState<string[]>([])
  const [sessions, setSessions] = useState<any[]>([])

  useEffect(() => {
    canUseBiometrics().then(setBioOk)
    val('secrets/' + uid).then((s) => setCodes(s?.backupCodes || [])).catch(() => {})
    let off: any
    import('../rtdb').then((m) => {
      off = m.subscribeSessions(uid, setSessions)
    })
    return () => off?.()
  }, [uid])

  async function enableBio() {
    if (!bioOk) {
      return toast(
        'Это устройство не даёт доступ к лицу или отпечатку. Включите его на телефоне или на компьютере с Windows Hello.'
      )
    }
    try {
      await registerBiometrics(uid, profile?.name || 'MetroChat')
      setBioOn(true)
      toast('Вход по лицу или отпечатку включён')
    } catch (e: any) {
      const name = String(e?.name || '')
      toast(
        name === 'NotAllowedError'
          ? 'Запрос отменён или устройство не подтвердило вас'
          : name === 'SecurityError'
          ? 'Браузер запретил биометрию на этом адресе. Нужен https.'
          : e?.message || 'Устройство не поддержало вход по биометрии'
      )
    }
  }

  return (
    <div className="screen sub-screen">
      {Head}
      <div className="screen-body">
        <div className="set-group">
          <div className="set-group-title">Двухфакторная аутентификация</div>
          {!twoFA ? (
            <>
              <p className="hint">Код из Google Authenticator, Authy или 1Password при каждом входе.</p>
              {!secret ? (
                <button className="btn btn-primary" onClick={() => setSecret(randomSecret())}>Включить 2FA</button>
              ) : (
                <div className="twofa-box">
                  <img src={qrImage(otpauthUrl(secret, profile?.username || 'me'), 180)} alt="QR" width={180} height={180} />
                  <p className="hint">Отсканируйте QR и введите 6 цифр из приложения.</p>
                  <div className="secret">{secret.match(/.{1,4}/g)?.join(' ')}</div>
                  <input className="code-input" inputMode="numeric" maxLength={6} placeholder="000000" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
                  <button
                    className="btn btn-primary"
                    disabled={code.length !== 6}
                    onClick={async () => {
                      if (!(await checkTotp(secret, code))) return toast('Код не подошёл')
                      const list = backupCodes(10)
                      await setAt('secrets/' + uid, { twoFASecret: secret, backupCodes: list })
                      await saveProfile(uid, { twoFAEnabled: true })
                      sessionStorage.setItem('mc_2fa', '1')
                      setCodes(list)
                      setTwoFA(true)
                      toast('2FA включена')
                    }}
                  >
                    Подтвердить
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="ok-box">2FA включена. Код нужен при входе на новом устройстве.</div>
              {codes.length ? (
                <div className="codes-box">
                  <b>Резервные коды</b>
                  <div className="codes">{codes.map((c) => <span key={c}>{c}</span>)}</div>
                  <button className="btn btn-ghost btn-small" onClick={() => { navigator.clipboard?.writeText(codes.join('\n')); toast('Коды скопированы') }}>
                    Скопировать
                  </button>
                </div>
              ) : null}
              <button
                className="btn btn-ghost"
                onClick={async () => {
                  await saveProfile(uid, { twoFAEnabled: false, twoFASecret: '' })
                  setTwoFA(false)
                  toast('2FA выключена')
                }}
              >
                Выключить 2FA
              </button>
            </>
          )}
        </div>

        <div className="set-group">
          <div className="set-group-title">Вход на этом устройстве</div>
          <button className="list-row" onClick={() => (bioOn ? (disableBiometrics(), setBioOn(false), toast('Выключено')) : enableBio())}>
            <span className="lr-emoji">🫆</span>
            <span className="lr-main">
              <b>Вход по биометрии</b>
              <small>
                {bioOk
                  ? bioOn
                    ? 'Включено: лицо, отпечаток или PIN системы'
                    : 'Доступно на устройстве'
                  : 'Устройство не поддерживает'}
              </small>
            </span>
            <Toggle on={bioOn} />
          </button>
          <p className="hint">
            Система сама выбирает способ: отпечаток, лицо или PIN. Если лицо не срабатывает, включите его в
            настройках телефона или компьютера (Windows Hello, Face ID).
          </p>
          <button
            className="list-row"
            onClick={async () => {
              if (!bioOn) return toast('Сначала включите вход по биометрии')
              try {
                await unlockWithBiometrics()
                toast('Устройство подтвердило вас')
              } catch (e: any) {
                const name = String(e?.name || '')
                toast(
                  name === 'NotAllowedError'
                    ? 'Отменено. Приложите палец или посмотрите в камеру ещё раз'
                    : e?.message || 'Устройство не подтвердило вас'
                )
              }
            }}
          >
            <span className="lr-emoji">🔓</span>
            <span className="lr-main"><b>Проверить сейчас</b><small>Разблокировать MetroChat</small></span>
            <span className="chev">›</span>
          </button>
        </div>

        <div className="set-group">
          <div className="set-group-title">Дополнительно</div>
          <ToggleRow uid={uid} field="openCameraOnStart" label="Сразу открывать камеру" sub="Быстрая отправка фото при запуске" emoji="📷" />
          <ToggleRow uid={uid} field="lockOnLeave" label="Блокировать при сворачивании" sub="Спрашивать лицо при возврате" emoji="🔒" />
          <ToggleRow uid={uid} field="hidePreviews" label="Скрывать превью сообщений" sub="В списке чатов вместо текста точки" emoji="🕶️" />
        </div>

        <div className="set-group">
          <div className="set-group-title">Новое устройство</div>
          <div className="ok-box">
            Когда кто-то войдёт с нового телефона или компьютера, на этом устройстве само откроется окно
            с двумя цифрами. Введите эти цифры на новом устройстве — и вход разрешён.
          </div>
          <p className="hint">Окно показывается, пока 2FA включена. Ничего искать в настройках не нужно.</p>
        </div>

        <div className="set-group">
          <div className="set-group-title">Активные сеансы</div>
          {sessions.length === 0 ? <p className="hint">Нет данных.</p> : null}
          {sessions.map((s) => (
            <div className="list-row" key={s.id}>
              <span className="lr-emoji">{s.device === 'Компьютер' ? '💻' : '📱'}</span>
              <span className="lr-main">
                <b>{s.os} · {s.browser}</b>
                <small>
                  {s.id === localStorage.getItem('mc_session') ? 'Это устройство · ' : ''}
                  {new Date(s.lastActive).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                </small>
              </span>
              {s.id !== localStorage.getItem('mc_session') ? (
                <button
                  className="icon-btn"
                  onClick={async () => {
                    const m = await import('../rtdb')
                    await m.removeSession(uid, s.id)
                    toast('Сеанс завершён')
                  }}
                ><Icon name="trash" size={16} /></button>
              ) : <Badge tone="green">сейчас</Badge>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function ToggleRow({ uid, field, label, sub, emoji }: any) {
  const { settings } = useApp()
  const on = !!settings?.security?.[field]
  return (
    <button className="list-row" onClick={() => saveSettings(uid, { security: { ...(settings.security || {}), [field]: !on } })}>
      <span className="lr-emoji">{emoji}</span>
      <span className="lr-main"><b>{label}</b><small>{sub}</small></span>
      <Toggle on={on} />
    </button>
  )
}
