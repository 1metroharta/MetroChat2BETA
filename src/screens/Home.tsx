import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context'
import {
  Chat,
  chatTitle,
  getOrCreateDM,
  subscribeBots,
  subscribeFolders,
  subscribeMyChats,
  subscribeStories,
  searchUsers,
  createChat,
} from '../rtdb'
import { dayShort, normalizeUsername, colorFromId } from '../lib'
import { Avatar, Icon, Empty, Spinner, StatusDot, Sheet, Badge } from '../ui'
import { STATUSES, MORE_SERVICES, statusEmoji } from '../data'
import { saveProfile } from '../rtdb'
import { playTrack, trackById } from '../music'
import Composer from './Composer'
import { useToast } from '../ui'

const TABS = [
  { key: 'chats', label: 'Чаты', icon: 'chat' },
  { key: 'groups', label: 'Группы', icon: 'users' },
  { key: 'more', label: 'Ещё', icon: 'more' },
  { key: 'settings', label: 'Настройки', icon: 'settings' },
]

function chatEmoji(c: Chat) {
  if (c.type === 'channel') return '📣'
  if (c.type === 'bot') return '🤖'
  if (c.type === 'ai') return '✨'
  if (c.type === 'group') return '👥'
  return ''
}

export default function Home({ push }: { push: (r: any) => void }) {
  const { user, profile, settings, logout } = useApp()
  const toast = useToast()
  const [tab, setTab] = useState('chats')
  const [chats, setChats] = useState<Chat[]>([])
  const [stories, setStories] = useState<any[]>([])
  const [folders, setFolders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [userRes, setUserRes] = useState<any[]>([])
  const [botRes, setBotRes] = useState<any[]>([])
  const [searching, setSearching] = useState(false)
  const [composer, setComposer] = useState(false)
  const [statusSheet, setStatusSheet] = useState(false)
  const [folder, setFolder] = useState('all')
  const [storyView, setStoryView] = useState<any[] | null>(null)
  const [storyIdx, setStoryIdx] = useState(0)
  const [storiesHidden, setStoriesHidden] = useState(() => {
    try {
      return localStorage.getItem('mc_stories_hidden') === '1'
    } catch {
      return false
    }
  })
  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      localStorage.setItem('mc_stories_hidden', storiesHidden ? '1' : '0')
    } catch {}
  }, [storiesHidden])

  // Swipe up on the chat list hides the stories. Swipe down shows them again.
  useEffect(() => {
    const el = bodyRef.current
    if (!el) return
    let x0 = 0
    let y0 = 0
    let active = false
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        active = false
        return
      }
      active = true
      x0 = e.touches[0].clientX
      y0 = e.touches[0].clientY
    }
    const end = (e: TouchEvent) => {
      if (!active) return
      active = false
      const t = e.changedTouches[0]
      if (!t) return
      const dx = t.clientX - x0
      const dy = t.clientY - y0
      if (Math.abs(dy) < 55 || Math.abs(dx) > Math.abs(dy)) return
      if (el.scrollTop > 4) return
      setStoriesHidden(dy < 0)
    }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchend', end, { passive: true })
    return () => {
      el.removeEventListener('touchstart', start)
      el.removeEventListener('touchend', end)
    }
  }, [])

  useEffect(() => {
    if (!user) return
    const a = subscribeMyChats(user.uid, (l) => {
      setChats(l)
      setLoading(false)
    })
    const b = subscribeStories(setStories)
    const c = subscribeFolders(user.uid, setFolders)
    return () => {
      a()
      b()
      c()
    }
  }, [user?.uid])

  useEffect(() => {
    const term = normalizeUsername(q.replace(/^@/, ''))
    if (!term) {
      setUserRes([])
      setBotRes([])
      return
    }
    let alive = true
    setSearching(true)
    const t = setTimeout(async () => {
      try {
        const [users, bots] = await Promise.all([searchUsers(term, 8), subscribeBotsOnce()])
        if (!alive) return
        setUserRes((users || []).filter((u: any) => u.uid !== user.uid))
        setBotRes(
          (bots || []).filter(
            (b: any) => (b.username || '').startsWith(term) && (b.isPublic || b.owner === user.uid)
          )
        )
      } finally {
        if (alive) setSearching(false)
      }
    }, 300)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [q])

  const myStories = useMemo(() => stories.filter((s) => s.authorId === user?.uid), [stories, user?.uid])
  const otherStories = useMemo(() => {
    const map = new Map<string, any[]>()
    stories
      .filter((s) => s.authorId !== user?.uid)
      .forEach((s) => {
        const arr = map.get(s.authorId) || []
        arr.push(s)
        map.set(s.authorId, arr)
      })
    return Array.from(map.entries()).map(([id, list]) => ({ authorId: id, list: list.reverse() }))
  }, [stories, user?.uid])

  const visibleChats = useMemo(() => {
    let list = chats
    // Channels live with the chats, not inside "Группы".
    if (tab === 'groups') list = chats.filter((c) => c.type === 'group')
    else if (tab === 'chats') list = chats.filter((c) => c.type !== 'group')
    if (folder !== 'all') {
      const f = folders.find((x) => x.id === folder)
      if (f) list = list.filter((c) => (f.chats || []).includes(c.id))
    }
    return list
  }, [chats, tab, folder, folders])

  async function openUser(u: any) {
    if (!u?.uid) return
    setComposer(false)
    setQ('')
    try {
      const id = await getOrCreateDM({ ...profile, uid: user.uid }, u)
      push({ name: 'chat', chatId: id })
    } catch (e: any) {
      const msg = String(e?.message || '')
      toast(msg.includes('PERMISSION') ? 'База закрыта правилами. Вставьте правила из README.' : 'Не удалось открыть чат. Проверьте интернет.')
    }
  }

  async function startBot(bot: any) {
    const existing = chats.find((c) => c.type === 'bot' && c.botId === bot.id)
    if (existing) {
      setQ('')
      return push({ name: 'chat', chatId: existing.id })
    }
    const id = await createChat({
      type: 'bot',
      botId: bot.id,
      name: bot.name,
      about: bot.description || '',
      owner: user.uid,
      members: { [user.uid]: profile.name },
    })
    setQ('')
    push({ name: 'chat', chatId: id })
  }

  function openStories(list: any[], idx = 0) {
    setStoryView(list)
    setStoryIdx(idx)
  }

  const statusColor = profile?.statusColor || '#10b981'

  return (
    <div className="screen">
      <div className="home-header">
        <button className="me" onClick={() => push({ name: 'profile' })}>
          <Avatar name={profile?.name} src={profile?.photoURL} size={44} online />
          <span className="me-text">
            <span className="me-name-line">
              <span className="me-name">{profile?.name || 'Профиль'}</span>
            </span>
            <span className="me-sub">@{profile?.username || '...'}</span>
          </span>
        </button>
        <button
          className="status-pill"
          onClick={() => setStatusSheet(true)}
          title={'Статус: ' + (profile?.status || 'В сети')}
        >
          <StatusDot color={statusColor} />
          <span className="status-emoji">{statusEmoji(profile?.status)}</span>
        </button>
        <button className="icon-btn" onClick={() => push({ name: 'settings' })} title="Настройки">
          <Icon name="settings" size={21} />
        </button>
      </div>

      <div className="search-inline search-home">
        <Icon name="search" size={19} />
        <input placeholder="Поиск: люди, @ник, боты, чаты" value={q} onChange={(e) => setQ(e.target.value)} />
        {searching ? <Spinner small /> : null}
        {q ? <button className="clear" onClick={() => setQ('')}>×</button> : null}
      </div>

      <div className="screen-body no-pad-top" ref={bodyRef}>
        {q ? (
          <div className="search-results">
            {botRes.map((b) => (
              <button className="row" key={b.id} onClick={() => startBot(b)}>
                <Avatar name={b.name} emoji="🤖" size={44} seed={b.id} />
                <div className="row-main">
                  <div className="row-title">{b.name} <Badge tone="green">бот</Badge></div>
                  <div className="row-sub">@{b.username} · {b.description || 'Бот'}</div>
                </div>
                <span className="link">Запустить</span>
              </button>
            ))}
            {userRes.map((u) => (
              <button className="row" key={u.uid} onClick={() => openUser(u)}>
                <Avatar name={u.name} src={u.photoURL} size={44} seed={u.uid} />
                <div className="row-main">
                  <div className="row-title">
                    {u.name} {u.verified ? <span className="verified">✓</span> : null}
                  </div>
                  <div className="row-sub">@{u.username} · {statusEmoji(u.status)} {u.status}</div>
                </div>
                <span className="link">Написать</span>
              </button>
            ))}
            {!searching && userRes.length === 0 && botRes.length === 0 ? (
              <Empty emoji="🔍" title="Ничего не нашли" sub="Ищите по @username или названию бота." />
            ) : null}
          </div>
        ) : tab === 'more' ? (
          <div className="more">
            <div className="more-hero">
              <h2>Сервисы MetroChat</h2>
              <p>ИИ, подарки, боты, каналы и истории.</p>
            </div>
            <button className="row story-entry" onClick={() => push({ name: 'stories' })}>
              <span className="row-emoji">🌈</span>
              <div className="row-main">
                <div className="row-title">Истории</div>
                <div className="row-sub">24 часа, музыку и просмотры</div>
              </div>
              <span className="chev">›</span>
            </button>
            <div className="more-grid">
              {MORE_SERVICES.map((s) => (
                <button className="more-card" key={s.key} onClick={() => push({ name: s.key })}>
                  <span className="more-icon" style={{ background: s.color }}>{s.emoji}</span>
                  <span className="more-title">{s.title}</span>
                  <span className="more-sub">{s.sub}</span>
                </button>
              ))}
            </div>
          </div>
        ) : tab === 'settings' ? (
          <div className="settings">
            <button className="settings-head" onClick={() => push({ name: 'profile' })}>
              <Avatar name={profile?.name} src={profile?.photoURL} size={62} />
              <div className="row-main">
                <div className="settings-name">
                  {profile?.name}
                  {profile?.verified ? <span className="verified">✓</span> : null}
                </div>
                <div className="row-sub">@{profile?.username}</div>
              </div>
              <span className="chev">›</span>
            </button>
            {[
              ['appearance', '🎨', 'Оформление', 'Тема, цвет, иконка, жидкое стекло'],
              ['notifications', '🔔', 'Уведомления и звук', 'Громкость и звуки чатов'],
              ['folders', '📁', 'Папка с чатами', 'До 20 групп чатов'],
              ['security', '🛡️', 'Безопасность', '2FA, вход по лицу, сеансы'],
              ['privacy', '👁️', 'Конфиденциальность', '«Печатает», видимость и другое'],
              ['support', '💬', 'Поддержка', 'Почта и политика'],
            ].map(([key, emoji, title, sub]) => (
              <button className="row" key={key} onClick={() => push({ name: key })}>
                <span className="row-emoji">{emoji}</span>
                <div className="row-main">
                  <div className="row-title">{title}</div>
                  <div className="row-sub">{sub}</div>
                </div>
                <span className="chev">›</span>
              </button>
            ))}
            <button className="row row-danger" onClick={logout}>
              <span className="row-emoji">🚪</span>
              <div className="row-main">
                <div className="row-title">Выйти</div>
                <div className="row-sub">Завершить сеанс на этом устройстве</div>
              </div>
            </button>
            <p className="hint">MetroChat Beta · Realtime Database: metrochat-2</p>
          </div>
        ) : (
          <>
            {storiesHidden && (tab === 'chats' || tab === 'groups') ? (
              <button className="stories-hint" onClick={() => setStoriesHidden(false)}>
                <span>📖 Истории скрыты</span>
                <span className="stories-hint-sub">Свайп вниз, чтобы открыть</span>
              </button>
            ) : null}

            {tab === 'chats' || tab === 'groups' ? (
              <>
                <div className={storiesHidden ? 'stories-wrap hidden' : 'stories-wrap'} aria-hidden={storiesHidden}>
                <div className="stories-bar">
                  <button className="story-bubble" onClick={() => push({ name: 'stories' })}>
                    <span className="story-ring add">
                      <Avatar name={profile?.name} src={profile?.photoURL} size={54} />
                      <i className="story-plus">+</i>
                    </span>
                    <small>Ваша</small>
                  </button>
                  {myStories.length ? (
                    <button className="story-bubble" onClick={() => openStories(myStories)}>
                      <span className="story-ring">
                        <Avatar name={profile?.name} src={profile?.photoURL} size={54} />
                      </span>
                      <small>Мои · {myStories.length}</small>
                    </button>
                  ) : null}
                  {otherStories.map((g) => {
                    const first = g.list[0]
                    return (
                      <button className="story-bubble" key={g.authorId} onClick={() => openStories(g.list)}>
                        <span className="story-ring">
                          <Avatar
                            name={first.authorName}
                            src={first.authorPhoto || first.media || ''}
                            size={54}
                            seed={g.authorId}
                          />
                          <i className="story-dot" />
                        </span>
                        <small>{first.authorName?.split(' ')[0] || 'Друг'}</small>
                      </button>
                    )
                  })}
                </div>
                </div>

                {folders.length && tab === 'chats' ? (
                  <div className="folder-bar">
                    <button className={folder === 'all' ? 'folder-chip on' : 'folder-chip'} onClick={() => setFolder('all')}>
                      Все
                    </button>
                    {folders.map((f) => (
                      <button
                        key={f.id}
                        className={folder === f.id ? 'folder-chip on' : 'folder-chip'}
                        onClick={() => setFolder(f.id)}
                      >
                        {f.emoji || '📁'} {f.name}
                      </button>
                    ))}
                  </div>
                ) : null}
              </>
            ) : null}

            {loading ? (
              <div className="center"><Spinner /></div>
            ) : visibleChats.length === 0 ? (
              <Empty
                emoji={tab === 'groups' ? '👥' : '💬'}
                title={tab === 'groups' ? 'Групп пока нет' : 'Чатов пока нет'}
                sub="Нажмите на карандаш внизу справа."
              />
            ) : (
              <div className="list">
                {visibleChats.map((c) => {
                  const title = chatTitle(c, user.uid)
                  return (
                    <button className="chat-row" key={c.id} onClick={() => push({ name: 'chat', chatId: c.id })}>
                      <Avatar name={title} src={c.photoURL} emoji={chatEmoji(c) || undefined} seed={c.id} size={50} />
                      <div className="row-main">
                        <div className="row-title">
                          {title}
                          {c.type === 'channel' ? <Badge tone="blue">канал</Badge> : null}
                          {c.type === 'bot' ? <Badge tone="green">бот</Badge> : null}
                          {c.boosted ? <Badge tone="orange">⚡</Badge> : null}
                        </div>
                        <div className="row-sub">
                          {c.lastSender === 'ai' ? 'Metro AI: ' : c.lastSender === 'bot' ? 'Бот: ' : ''}
                          {c.lastMessage || 'Нет сообщений'}
                        </div>
                      </div>
                      <div className="chat-meta"><span className="time">{dayShort(c.updatedAt)}</span></div>
                    </button>
                  )
                })}
              </div>
            )}
          </>
        )}
      </div>

      {tab === 'chats' || tab === 'groups' ? (
        <button className="fab" onClick={() => setComposer(true)} title="Новое">
          <Icon name="pencil" size={22} />
        </button>
      ) : null}

      <nav className="bottomnav">
        <span
          className="nav-pill"
          style={{ transform: `translateX(${TABS.findIndex((t) => t.key === tab) * 100}%)` }}
        />
        {TABS.map((t) => (
          <button key={t.key} className={tab === t.key ? 'nav-item active' : 'nav-item'} onClick={() => setTab(t.key)}>
            <Icon name={t.icon} size={21} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      <Composer
        open={composer}
        onClose={() => setComposer(false)}
        onOpenChat={(id) => push({ name: 'chat', chatId: id })}
        onOpenUser={openUser}
      />

      <Sheet open={statusSheet} onClose={() => setStatusSheet(false)} title="Выберите статус (50 вариантов)">
        <div className="status-grid">
          {STATUSES.map((s) => (
            <button
              key={s.label}
              className={profile?.status === s.label ? 'status-opt on' : 'status-opt'}
              onClick={async () => {
                await saveProfile(user.uid, { status: s.label, statusColor: s.color })
                toast(`Статус: ${s.emoji} ${s.label}`)
                setStatusSheet(false)
              }}
            >
              <span className="status-emoji big">{s.emoji}</span>
              <StatusDot color={s.color} />
              {s.label}
            </button>
          ))}
        </div>
      </Sheet>

      {storyView ? (
        <StoryViewer
          list={storyView}
          startIndex={storyIdx}
          onClose={() => setStoryView(null)}
          onSeen={(id) => {
            import('../rtdb').then((m) => m.viewStory(id, user.uid))
          }}
        />
      ) : null}
    </div>
  )
}

let botsCache: any[] = []
function subscribeBotsOnce() {
  return new Promise<any[]>((resolve) => {
    const off = subscribeBots((list) => {
      botsCache = list
      resolve(list)
      setTimeout(off, 0)
    })
    setTimeout(() => resolve(botsCache), 1500)
  })
}

export function StoryViewer({
  list,
  startIndex = 0,
  onClose,
  onSeen,
}: {
  list: any[]
  startIndex?: number
  onClose: () => void
  onSeen?: (id: string) => void
}) {
  const [i, setI] = useState(startIndex)
  const [muted, setMuted] = useState(false)
  const s = list[i]
  const player = useRef<any>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    if (!s) return
    onSeen?.(s.id)
  }, [s?.id])

  /* Story music: a built-in melody or the uploaded audio file. */
  useEffect(() => {
    const stop = () => {
      player.current?.stop()
      player.current = null
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }
    }
    stop()
    if (!s || muted) return stop
    if (s.audio) {
      const a = new Audio(s.audio)
      a.loop = true
      a.volume = 0.85
      a.play().catch(() => {})
      audioRef.current = a
    } else if (s.musicTrack) {
      const t = trackById(s.musicTrack)
      if (t) player.current = playTrack(t)
    }
    return stop
  }, [s?.id, muted])

  useEffect(() => {
    const t = setTimeout(() => {
      if (i + 1 < list.length) setI(i + 1)
      else onClose()
    }, 6000)
    return () => clearTimeout(t)
  }, [i, list.length])

  if (!s) return null
  return (
    <div className="story-viewer" onClick={onClose}>
      <div className="story-card" onClick={(e) => e.stopPropagation()}>
        <div className="story-bars">
          {list.map((_, idx) => (
            <i key={idx} className={idx <= i ? 'on' : ''} />
          ))}
        </div>
        <div className="story-head">
          <Avatar name={s.authorName} src={s.authorPhoto} size={34} seed={s.authorId} />
          <div className="row-main">
            <div className="story-author">{s.authorName}</div>
            <div className="story-time">{new Date(s.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</div>
          </div>
          <button className="icon-btn light" onClick={onClose}><Icon name="close" size={20} /></button>
        </div>
        <div className="story-media" style={{ background: s.bg || 'linear-gradient(135deg,#10b981,#0ea5e9)' }}>
          {s.video ? <video src={s.video} autoPlay muted loop playsInline /> : s.media ? <img src={s.media} alt="" /> : null}
          {s.text ? <div className={s.media || s.video ? 'story-text overlay' : 'story-text'}>{s.text}</div> : null}
        </div>
        {s.music || s.audio || s.musicTrack ? (
          <button className="story-music" onClick={() => setMuted((v) => !v)}>
            <b>{muted ? '🔇' : '🎵'}</b>
            <span>{s.music || (s.audio ? 'Своя музыка' : 'Музыка')}</span>
            <i>{muted ? 'включить' : 'выключить'}</i>
          </button>
        ) : null}
        <div className="story-nav">
          <button onClick={() => setI(Math.max(0, i - 1))}>‹</button>
          <span>{i + 1} / {list.length}</span>
          <button onClick={() => (i + 1 < list.length ? setI(i + 1) : onClose())}>›</button>
        </div>
      </div>
    </div>
  )
}
