import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context'
import { chatsCol, query, where, onSnapshot, getOrCreateDM, searchUsers } from '../api'
import { db } from '../firebase'
import { collection, getDocs, limit } from 'firebase/firestore'
import { dayShort, normalizeUsername, colorFromId } from '../lib'
import { Avatar, Icon, Empty, Spinner, StatusDot, Sheet } from '../ui'
import { STATUSES } from '../data'
import Composer from './Composer'
import More from './More'

const TABS = [
  { key: 'chats', label: 'Чаты', icon: 'chat' },
  { key: 'groups', label: 'Группы', icon: 'users' },
  { key: 'more', label: 'Ещё', icon: 'more' },
  { key: 'settings', label: 'Настройки', icon: 'settings' },
]

function chatTitle(chat: any, uid: string) {
  if (chat.type === 'dm') {
    const other = (chat.members || []).find((m: string) => m !== uid)
    return chat.memberNames?.[other] || chat.name || 'Чат'
  }
  return chat.name || 'Без названия'
}

function chatEmoji(chat: any) {
  if (chat.type === 'channel') return '📣'
  if (chat.type === 'bot') return '🤖'
  if (chat.type === 'ai') return '✨'
  if (chat.type === 'group') return '👥'
  return ''
}

export default function Home({ push }: { push: (r: any) => void }) {
  const { user, profile, logout } = useApp()
  const [tab, setTab] = useState('chats')
  const [chats, setChats] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [searchUsersRes, setSearchUsersRes] = useState<any[]>([])
  const [searchBots, setSearchBots] = useState<any[]>([])
  const [searching, setSearching] = useState(false)
  const [composer, setComposer] = useState(false)
  const [statusSheet, setStatusSheet] = useState(false)

  useEffect(() => {
    if (!user) return
    const un = onSnapshot(
      query(chatsCol, where('members', 'array-contains', user.uid)),
      (snap) => {
        const list = snap.docs.map((d) => d.data())
        list.sort((a: any, b: any) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0))
        setChats(list)
        setLoading(false)
      },
      () => setLoading(false)
    )
    return un
  }, [user])

  useEffect(() => {
    const term = normalizeUsername(q.replace(/^@/, ''))
    if (!term) {
      setSearchUsersRes([])
      setSearchBots([])
      return
    }
    let alive = true
    setSearching(true)
    const t = setTimeout(async () => {
      try {
        const [users, bots] = await Promise.all([
          searchUsers(term, 8),
          getDocs(query(collection(db, 'bots'), where('username', '>=', term), where('username', '<=', term + '\uf8ff'), limit(8))),
        ])
        if (!alive) return
        setSearchUsersRes((users || []).filter((u: any) => u.uid !== user.uid))
        setSearchBots(bots.docs.map((d) => d.data()).filter((b: any) => b.isPublic || b.owner === user.uid))
      } catch {
        if (alive) {
          setSearchUsersRes([])
          setSearchBots([])
        }
      } finally {
        if (alive) setSearching(false)
      }
    }, 350)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [q])

  const visibleChats = useMemo(() => {
    if (tab === 'groups') return chats.filter((c) => c.type === 'group' || c.type === 'channel')
    return chats.filter((c) => c.type !== 'group' || tab === 'chats')
  }, [chats, tab])

  async function openUser(u: any) {
    const id = await getOrCreateDM({ ...profile, uid: user.uid }, u)
    setComposer(false)
    setQ('')
    push({ name: 'chat', chatId: id })
  }

  async function startBot(bot: any) {
    const existing = chats.find((c) => c.type === 'bot' && c.botId === bot.id)
    if (existing) {
      setQ('')
      push({ name: 'chat', chatId: existing.id })
      return
    }
    const { createChat } = await import('../api')
    const id = await createChat({
      type: 'bot',
      botId: bot.id,
      name: bot.name,
      photoURL: '',
      about: bot.description || '',
      members: [user.uid],
      memberNames: { [user.uid]: profile.name },
      owner: user.uid,
    })
    setQ('')
    push({ name: 'chat', chatId: id })
  }

  const statusColor = profile?.statusColor || '#2ecc71'

  return (
    <div className="screen">
      <div className="home-header">
        <button className="me" onClick={() => push({ name: 'profile' })}>
          <Avatar name={profile?.name} src={profile?.photoURL} size={48} online />
          <span className="me-text">
            <span className="me-name-line">
              <span className="me-name">{profile?.name || 'Профиль'}</span>
              <span className="status-pill">
                <StatusDot color={statusColor} />
                {profile?.status || 'В сети'}
              </span>
            </span>
            <span className="me-sub">@{profile?.username || '...'}</span>
          </span>
        </button>
        <button className="icon-btn" onClick={() => push({ name: 'profile' })} title="Профиль">
          <Icon name="settings" size={21} />
        </button>
      </div>

      <div className="search-inline search-home">
        <Icon name="search" size={19} />
        <input
          placeholder="Поиск: люди, @ник, чаты"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {searching ? <Spinner small /> : null}
        {q ? <button className="clear" onClick={() => setQ('')}>×</button> : null}
      </div>

      <div className="screen-body">
        {q ? (
          <div className="search-results">
            {searchBots.map((b) => (
              <button className="row" key={b.id} onClick={() => startBot(b)}>
                <Avatar name={b.name} emoji="🤖" size={44} seed={b.id} />
                <div className="row-main">
                  <div className="row-title">
                    {b.name} <span className="badge badge-green">бот</span>
                  </div>
                  <div className="row-sub">@{b.username} · {b.description || 'Бот'}</div>
                </div>
                <span className="link">Запустить</span>
              </button>
            ))}
            {searchUsersRes.map((u) => (
              <button className="row" key={u.uid} onClick={() => openUser(u)}>
                <Avatar name={u.name} src={u.photoURL} size={44} />
                <div className="row-main">
                  <div className="row-title">
                    {u.name} {u.verified ? <span className="verified">✓</span> : null}
                  </div>
                  <div className="row-sub">@{u.username} · {u.status}</div>
                </div>
                <span className="link">Написать</span>
              </button>
            ))}
            {!searching && searchBots.length === 0 && searchUsersRes.length === 0 ? (
              <Empty emoji="🔍" title="Ничего не нашли" sub="Ищите по @username или названию бота." />
            ) : null}
          </div>
        ) : tab === 'more' ? (
          <More push={push} />
        ) : tab === 'settings' ? (
          <div className="settings">
            <div className="settings-head">
              <Avatar name={profile?.name} src={profile?.photoURL} size={64} />
              <div>
                <div className="settings-name">{profile?.name}</div>
                <div className="row-sub">@{profile?.username}</div>
              </div>
            </div>
            <button className="row" onClick={() => push({ name: 'profile' })}>
              <span className="row-emoji">👤</span>
              <div className="row-main">
                <div className="row-title">Мой профиль</div>
                <div className="row-sub">Имя, фото, подарки</div>
              </div>
              <span className="chev">›</span>
            </button>
            <button className="row" onClick={() => setStatusSheet(true)}>
              <span className="row-emoji">🟢</span>
              <div className="row-main">
                <div className="row-title">Статус</div>
                <div className="row-sub">{profile?.status}</div>
              </div>
              <span className="chev">›</span>
            </button>
            <button className="row" onClick={() => push({ name: 'verify' })}>
              <span className="row-emoji">✅</span>
              <div className="row-main">
                <div className="row-title">Верификация</div>
                <div className="row-sub">{profile?.verified ? 'Профиль подтверждён' : 'Получить галочку'}</div>
              </div>
              <span className="chev">›</span>
            </button>
            <button className="row" onClick={() => push({ name: 'gifts' })}>
              <span className="row-emoji">🎁</span>
              <div className="row-main">
                <div className="row-title">Подарки и умы</div>
                <div className="row-sub">Баланс: {profile?.minds ?? 0} умов</div>
              </div>
              <span className="chev">›</span>
            </button>
            <button className="row row-danger" onClick={logout}>
              <span className="row-emoji">🚪</span>
              <div className="row-main">
                <div className="row-title">Выйти</div>
                <div className="row-sub">Завершить сеанс</div>
              </div>
            </button>
            <p className="hint">MetroChat Beta · Firebase: metrochat-2</p>
          </div>
        ) : (
          <>
            {loading ? (
              <div className="center"><Spinner /></div>
            ) : visibleChats.length === 0 ? (
              <Empty
                emoji="💬"
                title={tab === 'groups' ? 'Групп пока нет' : 'Чатов пока нет'}
                sub="Нажмите на карандаш внизу справа."
              />
            ) : (
              <div className="list">
                {visibleChats.map((c) => {
                  const title = chatTitle(c, user.uid)
                  const emoji = chatEmoji(c)
                  const other = c.type === 'dm' ? (c.members || []).find((m: string) => m !== user.uid) : ''
                  return (
                    <button className="chat-row" key={c.id} onClick={() => push({ name: 'chat', chatId: c.id })}>
                      <Avatar
                        name={title}
                        src={c.photoURL}
                        emoji={emoji || undefined}
                        seed={other || c.id}
                        size={50}
                      />
                      <div className="row-main">
                        <div className="row-title">
                          {title}
                          {c.type === 'channel' ? <span className="badge badge-blue">канал</span> : null}
                          {c.type === 'bot' ? <span className="badge badge-green">бот</span> : null}
                        </div>
                        <div className="row-sub">
                          {c.lastSender === 'ai' ? 'Metro AI: ' : c.lastSender === 'bot' ? 'Бот: ' : ''}
                          {c.lastMessage || 'Нет сообщений'}
                        </div>
                      </div>
                      <div className="chat-meta">
                        <span className="time">{dayShort(c.updatedAt)}</span>
                      </div>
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
                const { setDoc } = await import('firebase/firestore')
                const { doc } = await import('firebase/firestore')
                await setDoc(doc(db, 'users', user.uid), { status: s.label, statusColor: s.color }, { merge: true })
                setStatusSheet(false)
              }}
            >
              <StatusDot color={s.color} />
              {s.label}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}
