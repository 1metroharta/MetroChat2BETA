import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context'
import {
  Chat as ChatType,
  addMember,
  chatTitle,
  ensureAIChat,
  isAdminOf,
  isMember,
  leaveChat,
  pushAt,
  removeAt,
  saveProfile,
  searchUsers,
  sendMessage,
  setAt,
  setTyping as setTypingNode,
  subscribeChat,
  subscribeMessages,
  subscribeReactions,
  subscribeTyping,
  toggleReaction,
  updateAt,
} from '../rtdb'
import { askAI, cx, timeShort } from '../lib'
import { Avatar, Badge, Icon, Sheet, Spinner, StatusDot, useToast } from '../ui'

const AI_SYSTEM =
  'Ты Metro AI — умный и дружелюбный помощник внутри мессенджера MetroChat. Отвечай на языке пользователя, чаще всего по-русски. Будь кратким (до 10 предложений), полезным и понятным. Не выдумывай факты. Если не уверен — так и скажи.'

const QUICK_REACTIONS = ['❤️', '👍', '🔥', '😂', '😮', '😢', '🎉', '🙏']

function compress(file: File, max = 1000): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * scale)
      c.height = Math.round(img.height * scale)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.78))
    }
    img.onerror = () => reject(new Error('Не удалось открыть фото'))
    img.src = url
  })
}

const WEATHER_CODES: Record<number, [string, string]> = {
  0: ['☀️', 'Ясно'],
  1: ['🌤️', 'Почти ясно'],
  2: ['⛅', 'Переменная облачность'],
  3: ['☁️', 'Пасмурно'],
  45: ['🌫️', 'Туман'],
  48: ['🌫️', 'Туман'],
  51: ['🌦️', 'Морось'],
  61: ['🌧️', 'Дождь'],
  63: ['🌧️', 'Дождь'],
  65: ['🌧️', 'Сильный дождь'],
  71: ['🌨️', 'Снег'],
  73: ['🌨️', 'Снег'],
  75: ['❄️', 'Снегопад'],
  80: ['🌦️', 'Ливень'],
  95: ['⛈️', 'Гроза'],
  96: ['⛈️', 'Гроза'],
  99: ['⛈️', 'Гроза'],
}

export default function Chat({ chatId, back, push }: { chatId: string; back: () => void; push: (r: any) => void }) {
  const { user, profile, theme, settings } = useApp()
  const toast = useToast()
  const [chat, setChat] = useState<ChatType | null>(null)
  const [messages, setMessages] = useState<any[]>([])
  const [reactions, setReactions] = useState<Record<string, any>>({})
  const [typingMap, setTypingMap] = useState<Record<string, any>>({})
  const [text, setText] = useState('')
  const [typing, setTyping] = useState(false)
  const [info, setInfo] = useState(false)
  const [botConfig, setBotConfig] = useState<any>(null)
  const [addQ, setAddQ] = useState('')
  const [addRes, setAddRes] = useState<any[]>([])
  const [msgCount, setMsgCount] = useState(0)
  const [plus, setPlus] = useState(false)
  const [pollFor, setPollFor] = useState(false)
  const [weatherFor, setWeatherFor] = useState(false)
  const [tableFor, setTableFor] = useState(false)
  const [schedFor, setSchedFor] = useState(false)
  const [reactFor, setReactFor] = useState<string | null>(null)
  const [patternFor, setPatternFor] = useState(false)
  const [commentsFor, setCommentsFor] = useState<any>(null)
  const [commentText, setCommentText] = useState('')
  const endRef = useRef<HTMLDivElement>(null)
  const lastHandled = useRef<string>('')
  const pressTimer = useRef<any>(null)

  const isAI = chat?.type === 'ai' || chatId.startsWith('ai_')

  /* The AI chat must exist even if the first try failed. */
  useEffect(() => {
    if (!user || chat || !chatId.startsWith('ai_')) return
    ensureAIChat(user.uid, profile?.name || 'Я')
      .then(setChat)
      .catch(() => {})
  }, [chatId, chat, user?.uid])

  useEffect(() => {
    const a = subscribeChat(chatId, setChat)
    const b = subscribeMessages(chatId, setMessages)
    const c = subscribeReactions(chatId, setReactions)
    const d = subscribeTyping(chatId, setTypingMap)
    return () => {
      a(); b(); c(); d()
    }
  }, [chatId])

  useEffect(() => {
    if (chat?.type === 'bot' && chat.botId) {
      import('firebase/database').then(async ({ get, ref }) => {
        const { db } = await import('../firebase')
        const s = await get(ref(db, 'bots/' + chat.botId))
        setBotConfig(s.val())
      })
    }
    if (chat?.type === 'channel' && user && !isMember(chat, user.uid)) {
      addMember(chat, user.uid, profile?.name || 'Я').catch(() => {})
    }
  }, [chat?.type, chat?.botId])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, typing])

  /* scheduled messages: sent when the app is open and the time is due */
  useEffect(() => {
    if (!chat) return
    const check = async () => {
      const list = chat.scheduled ? Object.values(chat.scheduled) as any[] : []
      for (const s of list) {
        if ((s.at || 0) <= Date.now()) {
          await sendMessage(chat, { sender: user.uid, senderName: profile?.name || 'Я', text: s.text })
          if (s.repeatMin) await updateAt(`chats/${chat.id}/scheduled/${s.id}`, { at: Date.now() + s.repeatMin * 60000 })
          else await removeAt(`chats/${chat.id}/scheduled/${s.id}`)
        }
      }
    }
    check()
    const t = setInterval(check, 20000)
    return () => clearInterval(t)
  }, [chat?.id, chat?.scheduled])

  /* AI and bot replies */
  useEffect(() => {
    const last = messages[messages.length - 1]
    if (!last || !chat || !user) return
    if (last.sender !== user.uid) return
    if (lastHandled.current === last.id) return
    lastHandled.current = last.id

    if (chat.type === 'ai') {
      setTyping(true)
      const history = messages
        .filter((m) => m.kind === 'text' || m.text)
        .slice(-12)
        .map((m) => ({
          role: m.sender === user.uid ? ('user' as const) : ('assistant' as const),
          content: String(m.text || ''),
        }))
      askAI(history, { system: AI_SYSTEM })
        .then((ans) => sendMessage(chat, { sender: 'ai', senderName: 'Metro AI', text: ans }))
        .catch((e) => sendMessage(chat, { sender: 'ai', senderName: 'Metro AI', text: '⚠️ ' + e.message }))
        .finally(() => setTyping(false))
    }

    if (chat.type === 'bot' && botConfig) {
      const t = String(last.text || '').toLowerCase().trim()
      const blocks = botConfig.blocks || []
      const exact = blocks.find((b: any) => b.trigger && t === String(b.trigger).toLowerCase().trim())
      const partial = blocks.find((b: any) => b.trigger && t.includes(String(b.trigger).toLowerCase()))
      const reply = (exact || partial)?.reply || botConfig.fallback || 'Я не понял. Напишите другие слова.'
      setTyping(true)
      setTimeout(async () => {
        await sendMessage(chat, { sender: 'bot', senderName: chat.name, text: reply })
        setTyping(false)
      }, 500)
    }
  }, [messages.length, chat?.id, botConfig])

  useEffect(() => {
    if (!info || !chat) return
    setMsgCount(messages.length)
  }, [info, messages.length])

  useEffect(() => {
    if (!addQ.trim()) {
      setAddRes([])
      return
    }
    const t = setTimeout(async () => {
      try {
        const r = await searchUsers(addQ)
        setAddRes(r.filter((u: any) => !(chat?.members || {})[u.uid]))
      } catch {
        setAddRes([])
      }
    }, 320)
    return () => clearTimeout(t)
  }, [addQ, chat])

  const isChannel = chat?.type === 'channel'
  const isAdmin = isAdminOf(chat, user?.uid || '')
  const canWrite = !isChannel || isAdmin
  const title = useMemo(
    () => (isAI && !chat ? 'Metro AI' : chatTitle(chat, user?.uid || '')),
    [chat, user?.uid, isAI]
  )

  const subtitle = !chat
    ? ''
    : chat.type === 'dm'
    ? 'личный чат'
    : chat.type === 'ai'
    ? 'бесплатная нейросеть'
    : chat.type === 'bot'
    ? 'бот'
    : `${
        Object.keys(chat.members || {}).length
      } ${chat.type === 'channel' ? 'подписчиков' : 'участников'}${chat.boosted ? ' · ⚡ буст' : ''}`

  const activeTypers = Object.entries(typingMap).filter(
    ([uid, v]: any) => uid !== user.uid && Date.now() - (v.at || 0) < 6000 && !settings?.privacy?.typingOff
  )

  async function send(kind = 'text', extra: any = {}) {
    const target = chat || (isAI && user ? ({ id: chatId, type: 'ai', name: 'Metro AI', members: { [user.uid]: profile?.name || 'Я' } } as any) : null)
    if (!target || !user) return
    if (!chat && isAI) ensureAIChat(user.uid, profile?.name || 'Я').then(setChat).catch(() => {})
    const v = text.trim()
    if (kind === 'text' && !v) return
    setText('')
    await setTypingNode(target.id, user.uid, profile?.name || '', false).catch(() => {})
    try {
      await sendMessage(target, {
        sender: user.uid,
        senderName: profile?.name || 'Я',
        kind,
        text: kind === 'text' ? v : extra.caption || '',
        ...extra,
      })
    } catch (e: any) {
      if (kind === 'text') setText(v)
      toast('Сообщение не отправлено. Проверьте интернет.')
    }
  }

  function onType(v: string) {
    setText(v)
    if (!chat || settings?.privacy?.typingOff) return
    if (v) setTypingNode(chat.id, user.uid, profile?.name || '', true).catch(() => {})
    else setTypingNode(chat.id, user.uid, profile?.name || '', false).catch(() => {})
  }

  async function likeChannelMsg(m: any) {
    if (!chat) return
    await toggleReaction(chat.id, m.id, '❤️', user.uid)
  }

  const pattern = theme.bubbles || 'soft'

  return (
    <div className={'screen chat-screen pattern-' + pattern}>
      <header className="chat-header">
        <button className="icon-btn" onClick={back}><Icon name="back" size={22} /></button>
        <button className="chat-title" onClick={() => setInfo(true)}>
          <Avatar name={title} src={chat?.photoURL} emoji={isAI ? '✨' : undefined} size={40} seed={chatId} />
          <span>
            <span className="chat-name">{title}</span>
            <span className="chat-sub">
              {activeTypers.length
                ? `${activeTypers[0][1].name} печатает…`
                : typing
                ? 'печатает…'
                : subtitle}
            </span>
          </span>
        </button>
        <button className="icon-btn" onClick={() => setInfo(true)}><Icon name="info" size={22} /></button>
      </header>

      <div className="messages">
        {isAI && (
          <div className="ai-hero">
            <div className="ai-orb">✦</div>
            <div className="ai-title">Metro AI</div>
            <div className="ai-sub">Бесплатная нейросеть. Спросите что угодно.</div>
          </div>
        )}
        {chat?.type === 'bot' && (
          <div className="ai-hero">
            <div className="ai-orb">🤖</div>
            <div className="ai-title">{chat.name}</div>
            <div className="ai-sub">{chat.about || 'Напишите боту сообщение.'}</div>
          </div>
        )}

        {messages.map((m) => {
          const mine = m.sender === user.uid
          const rx = reactions[m.id] || {}
          const rxList = Object.entries(rx)
            .map(([emoji, users]: any) => ({ emoji: decodeURIComponent(emoji), count: Object.keys(users || {}).length, mine: !!users?.[user.uid] }))
            .filter((r) => r.count > 0)
          return (
            <div key={m.id} className={cx('msg-row', mine && 'mine')}>
              {!mine && (chat?.type === 'group' || isChannel) ? (
                <Avatar name={m.senderName} size={30} seed={m.sender} />
              ) : null}
              <div className={cx('msg', mine ? 'msg-mine' : 'msg-other')}>
                {!mine && (chat?.type === 'group' || isChannel) ? <div className="msg-author">{m.senderName}</div> : null}

                {m.kind === 'photo' && m.media ? (
                  <img className="msg-photo" src={m.media} alt="" />
                ) : null}

                {m.kind === 'poll' && m.poll ? (
                  <div className="poll">
                    <b>{m.poll.question}</b>
                    {(m.poll.options || []).map((o: any, i: number) => {
                      const votes = Object.keys(o.votes || {}).length
                      const total = (m.poll.options || []).reduce((s: number, x: any) => s + Object.keys(x.votes || {}).length, 0) || 1
                      return (
                        <button
                          key={i}
                          className={o.votes?.[user.uid] ? 'poll-opt on' : 'poll-opt'}
                          onClick={() =>
                            setAt(`chats/${chatId}/messages/${m.id}/poll/options/${i}/votes/${user.uid}`, o.votes?.[user.uid] ? null : true)
                          }
                        >
                          <span className="poll-bar" style={{ width: (votes / total) * 100 + '%' }} />
                          <span className="poll-text">{o.text}</span>
                          <span className="poll-count">{votes}</span>
                        </button>
                      )
                    })}
                  </div>
                ) : null}

                {m.kind === 'weather' && m.weather ? (
                  <div className="weather-card">
                    <div className="weather-top">
                      <span className="weather-ico">{WEATHER_CODES[m.weather.code]?.[0] || '🌡️'}</span>
                      <div>
                        <b>{Math.round(m.weather.temp)}°C</b>
                        <small>{WEATHER_CODES[m.weather.code]?.[1] || 'Погода'} · {m.weather.city}</small>
                      </div>
                    </div>
                    {m.weather.days?.length ? (
                      <div className="weather-days">
                        {m.weather.days.map((d: any, i: number) => (
                          <div key={i}>
                            <small>{new Date(d.date).toLocaleDateString('ru-RU', { weekday: 'short' })}</small>
                            <b>{Math.round(d.tmax)}°</b>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {m.kind === 'table' && m.table ? (
                  <div className="msg-table">
                    <table>
                      <tbody>
                        {(m.table.rows || []).map((row: string[], i: number) => (
                          <tr key={i}>
                            {row.map((cell, j) => (
                              <td key={j}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {isAdmin || mine ? (
                      <div className="table-tools">
                        <button onClick={() => updateAt(`chats/${chatId}/messages/${m.id}/table`, { rows: [...m.table.rows, [...m.table.rows[0]]] })}>+ строка</button>
                        <button onClick={() => updateAt(`chats/${chatId}/messages/${m.id}/table`, { rows: m.table.rows.map((r: string[]) => [...r, '']) })}>+ столбец</button>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {m.text ? <div className="msg-text">{m.text}</div> : null}

                {isChannel ? (
                  <div className="msg-actions">
                    <button className="like-btn" onClick={() => likeChannelMsg(m)}>
                      ❤️ {Object.keys(rx['❤️'] || {}).length || ''}
                    </button>
                    <button className="like-btn" onClick={() => setCommentsFor(m)}>
                      💬 {messages.filter((x) => x.replyTo === m.id).length || 'Комментарии'}
                    </button>
                    <button className="like-btn" onClick={() => setReactFor(m.id)}>+</button>
                  </div>
                ) : null}

                {rxList.length ? (
                  <div className="reactions">
                    {rxList.map((r) => (
                      <button
                        key={r.emoji}
                        className={r.mine ? 'reaction on' : 'reaction'}
                        onClick={() => toggleReaction(chatId, m.id, r.emoji, user.uid)}
                      >
                        {r.emoji} {r.count}
                      </button>
                    ))}
                  </div>
                ) : null}

                <div className="msg-footer">
                  <span className="msg-time">{timeShort(m.createdAt)}</span>
                  <button className="react-trigger" onClick={() => setReactFor(m.id)} title="Реакция">☺</button>
                </div>
              </div>
            </div>
          )
        })}

        {(typing || activeTypers.length) && !settings?.privacy?.typingOff ? (
          <div className="msg-row">
            <div className="msg msg-other typing"><span /><span /><span /></div>
          </div>
        ) : null}
        {messages.length === 0 && chat?.type !== 'ai' && chat?.type !== 'bot' ? (
          <div className="chat-empty">Начните разговор. Напишите первое сообщение.</div>
        ) : null}
        <div ref={endRef} />
      </div>

      {canWrite ? (
        <div className="composer">
          <button className="plus-btn" onClick={() => setPlus(true)}><Icon name="plus" size={20} /></button>
          <input
            value={text}
            placeholder={isAI ? 'Спросить Metro AI…' : 'Сообщение…'}
            onChange={(e) => onType(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
          />
          <button
            className="send-btn"
            disabled={!text.trim()}
            onPointerDown={() => {
              pressTimer.current = setTimeout(() => setSchedFor(true), 550)
            }}
            onPointerUp={() => clearTimeout(pressTimer.current)}
            onPointerLeave={() => clearTimeout(pressTimer.current)}
            onClick={() => {
              clearTimeout(pressTimer.current)
              send()
            }}
            title="Отправить (зажмите для отложенного)"
          >
            <Icon name="send" size={20} />
          </button>
        </div>
      ) : (
        <div className="composer read-only">
          <Icon name="megaphone" size={18} />
          <span>Писать могут только администраторы канала</span>
        </div>
      )}

      {/* ---------------- attachments ---------------- */}
      <Sheet open={plus} onClose={() => setPlus(false)} title="Отправить">
        <div className="attach-grid">
          <label className="attach">
            <span>📷</span>Фото
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                const media = await compress(f)
                setPlus(false)
                await send('photo', { media })
              }}
            />
          </label>
          <button className="attach" onClick={() => { setPlus(false); setPollFor(true) }}>
            <span>📊</span>Опрос
          </button>
          <button className="attach" onClick={() => { setPlus(false); setWeatherFor(true) }}>
            <span>🌤️</span>Погода
          </button>
          <button className="attach" onClick={() => { setPlus(false); setTableFor(true) }}>
            <span>🧮</span>Таблица
          </button>
          <button className="attach" onClick={() => { setPlus(false); setSchedFor(true) }}>
            <span>⏰</span>Отложить
          </button>
          <button className="attach" onClick={() => { setPlus(false); setPatternFor(true) }}>
            <span>🎨</span>Фон чата
          </button>
        </div>
      </Sheet>

      <Sheet open={!!reactFor} onClose={() => setReactFor(null)} title="Реакция">
        <div className="react-grid">
          {QUICK_REACTIONS.map((r) => (
            <button
              key={r}
              onClick={async () => {
                if (reactFor) await toggleReaction(chatId, reactFor, r, user.uid)
                setReactFor(null)
              }}
            >
              {r}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={schedFor} onClose={() => setSchedFor(false)} title="Отложенное сообщение">
        <p className="hint">Сообщение уйдёт автоматически, когда MetroChat открыт. Можно задать повтор.</p>
        <Scheduler
          text={text}
          onCancel={() => setSchedFor(false)}
          onSubmit={async (payload) => {
            const id = await pushAt(`chats/${chatId}/scheduled`, payload)
            await updateAt(`chats/${chatId}/scheduled/${id}`, { id })
            setText('')
            setSchedFor(false)
            toast('Сообщение запланировано')
          }}
        />
      </Sheet>

      <PollSheet
        open={pollFor}
        onClose={() => setPollFor(false)}
        onCreate={async (poll) => {
          await send('poll', { poll })
          setPollFor(false)
        }}
      />

      <WeatherSheet
        open={weatherFor}
        onClose={() => setWeatherFor(false)}
        onCreate={async (weather) => {
          await send('weather', { weather })
          setWeatherFor(false)
        }}
      />

      <TableSheet
        open={tableFor}
        onClose={() => setTableFor(false)}
        onCreate={async (table) => {
          await send('table', { table })
          setTableFor(false)
        }}
      />

      <Sheet open={patternFor} onClose={() => setPatternFor(false)} title="Фон этого чата">
        <div className="pattern-grid">
          {['soft', 'dots', 'grid', 'waves', 'aurora', 'paper'].map((p) => (
            <button
              key={p}
              className={chat?.pattern === p ? 'pattern on' : 'pattern'}
              onClick={async () => {
                await updateAt('chats/' + chatId, { pattern: p })
                setPatternFor(false)
              }}
            >
              <span className={'pattern-prev p-' + p} />
              <small>{p}</small>
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={!!commentsFor} onClose={() => setCommentsFor(null)} title="Комментарии">
        <div className="list">
          {messages
            .filter((m) => commentsFor && m.replyTo === commentsFor.id)
            .map((m) => (
              <div className="row" key={m.id}>
                <Avatar name={m.senderName} size={32} seed={m.sender} />
                <div className="row-main">
                  <div className="row-title">{m.senderName}</div>
                  <div className="row-sub">{m.text}</div>
                </div>
              </div>
            ))}
        </div>
        <div className="folder-add">
          <input value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Комментарий" />
          <button
            className="btn btn-primary btn-small"
            onClick={async () => {
              if (!commentText.trim() || !commentsFor) return
              await sendMessage(chat!, {
                sender: user.uid,
                senderName: profile?.name || 'Я',
                text: commentText.trim(),
                replyTo: commentsFor.id,
              })
              setCommentText('')
              toast('Комментарий добавлен')
            }}
          >
            <Icon name="send" size={18} />
          </button>
        </div>
      </Sheet>

      {/* ---------------- chat info ---------------- */}
      <Sheet open={info} onClose={() => setInfo(false)} title="О чате">
        {chat ? (
          <>
            <div className="chat-info-head">
              <Avatar name={title} src={chat.photoURL} emoji={chat.type === 'ai' ? '✨' : undefined} size={64} seed={chatId} />
              <div>
                <div className="settings-name">
                  {title} {isChannel ? <Badge tone="blue">канал</Badge> : null}
                  {chat.boosted ? <Badge tone="orange">⚡ буст</Badge> : null}
                </div>
                <div className="row-sub">{subtitle}</div>
              </div>
            </div>

            <div className="stats">
              <div className="stat"><span>{Object.keys(chat.members || {}).length}</span><small>{isChannel ? 'подписчиков' : 'участников'}</small></div>
              <div className="stat"><span>{msgCount}</span><small>сообщений</small></div>
              <div className="stat"><span>{chat.boosts || 0}</span><small>бустов</small></div>
            </div>

            <div className="info-line">
              <span>Владелец</span>
              <b>{(chat.members || {})[chat.owner || ''] || '—'}</b>
            </div>

            {isChannel ? (
              <button
                className="btn btn-ghost"
                onClick={async () => {
                  await updateAt('chats/' + chatId, { boosts: (chat.boosts || 0) + 1, boosted: true })
                  toast('Канал получил буст ⚡')
                }}
              >
                ⚡ Бустнуть канал
              </button>
            ) : null}

            {chat.type === 'group' || isChannel ? (
              <>
                <div className="section-row"><span>Участники</span></div>
                <div className="list list-scroll">
                  {Object.entries(chat.members || {}).map(([uid, name]) => (
                    <div className="row" key={uid}>
                      <Avatar name={String(name)} size={38} seed={uid} />
                      <div className="row-main">
                        <div className="row-title">{String(name)}</div>
                        <div className="row-sub">
                          {uid === chat.owner ? 'владелец' : (chat.admins || {})[uid] ? 'админ' : 'участник'}
                        </div>
                      </div>
                      {(chat.admins || {})[uid] ? <StatusDot color="#10b981" /> : null}
                    </div>
                  ))}
                </div>

                {isAdmin ? (
                  <>
                    <label className="field">
                      <span className="field-label">Добавить участника по @username</span>
                      <input value={addQ} onChange={(e) => setAddQ(e.target.value)} placeholder="username" />
                    </label>
                    {addRes.map((u) => (
                      <button
                        className="row"
                        key={u.uid}
                        onClick={async () => {
                          await addMember(chat, u.uid, u.name)
                          setAddQ('')
                        }}
                      >
                        <Avatar name={u.name} size={38} src={u.photoURL} />
                        <div className="row-main">
                          <div className="row-title">{u.name}</div>
                          <div className="row-sub">@{u.username}</div>
                        </div>
                        <Icon name="plus" size={18} />
                      </button>
                    ))}
                    <button
                      className="btn btn-ghost"
                      onClick={async () => {
                        await leaveChat(chat, user.uid)
                        setInfo(false)
                        back()
                      }}
                    >
                      Покинуть {isChannel ? 'канал' : 'группу'}
                    </button>
                  </>
                ) : null}
              </>
            ) : null}

            {chat.type === 'dm' && (
              <button
                className="btn btn-ghost"
                onClick={async () => {
                  const other = Object.keys(chat.members || {}).find((m) => m !== user.uid)
                  if (other) await saveProfile(user.uid, { blocked: { ...(profile?.blocked || {}), [other]: true } })
                  toast('Пользователь заблокирован')
                }}
              >
                Заблокировать
              </button>
            )}
          </>
        ) : (
          <div className="center"><Spinner /></div>
        )}
      </Sheet>
    </div>
  )
}

/* ------------------------------ sub sheets ------------------------------ */

function Scheduler({
  text,
  onSubmit,
  onCancel,
}: {
  text: string
  onSubmit: (p: any) => void
  onCancel: () => void
}) {
  const [body, setBody] = useState(text)
  const [minutes, setMinutes] = useState(30)
  const [repeat, setRepeat] = useState(0)
  return (
    <>
      <label className="field">
        <span className="field-label">Текст</span>
        <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Что отправить" />
      </label>
      <label className="field">
        <span className="field-label">Через сколько минут</span>
        <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
          {[1, 5, 15, 30, 60, 180, 720, 1440].map((m) => (
            <option key={m} value={m}>{m < 60 ? `${m} мин` : m < 1440 ? `${m / 60} ч` : '24 ч'}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field-label">Цикл</span>
        <select value={repeat} onChange={(e) => setRepeat(Number(e.target.value))}>
          <option value={0}>Один раз</option>
          <option value={60}>Каждый час</option>
          <option value={720}>Каждые 12 часов</option>
          <option value={1440}>Каждый день</option>
          <option value={10080}>Каждую неделю</option>
        </select>
      </label>
      <button
        className="btn btn-primary"
        disabled={!body.trim()}
        onClick={() => onSubmit({ text: body.trim(), at: Date.now() + minutes * 60000, repeatMin: repeat })}
      >
        Запланировать
      </button>
      <button className="btn btn-ghost" onClick={onCancel}>Отмена</button>
    </>
  )
}

function PollSheet({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (p: any) => void }) {
  const [q, setQ] = useState('')
  const [opts, setOpts] = useState(['', ''])
  return (
    <Sheet open={open} onClose={onClose} title="Новый опрос">
      <label className="field">
        <span className="field-label">Вопрос</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Что выбираем?" />
      </label>
      {opts.map((o, i) => (
        <label className="field" key={i}>
          <span className="field-label">Вариант {i + 1}</span>
          <input
            value={o}
            onChange={(e) => setOpts(opts.map((x, xi) => (xi === i ? e.target.value : x)))}
            placeholder={'Ответ ' + (i + 1)}
          />
        </label>
      ))}
      <button className="btn btn-ghost btn-small" onClick={() => setOpts([...opts, ''])}>+ Вариант</button>
      <button
        className="btn btn-primary"
        disabled={!q.trim() || opts.filter((o) => o.trim()).length < 2}
        onClick={() =>
          onCreate({
            question: q.trim(),
            options: opts.filter((o) => o.trim()).map((o) => ({ text: o.trim(), votes: {} })),
          })
        }
      >
        Отправить опрос
      </button>
    </Sheet>
  )
}

function WeatherSheet({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (w: any) => void }) {
  const [city, setCity] = useState('Москва')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const toast = useToast()

  async function load() {
    setBusy(true)
    setErr('')
    try {
      const g = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=ru&name=' + encodeURIComponent(city))
      const gj = await g.json()
      const place = gj?.results?.[0]
      if (!place) throw new Error('Город не найден')
      const w = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,weather_code&daily=temperature_2m_max,weather_code&timezone=auto&forecast_days=4`
      )
      const wj = await w.json()
      const days = (wj?.daily?.time || []).map((d: string, i: number) => ({
        date: d,
        tmax: wj.daily.temperature_2m_max[i],
        code: wj.daily.weather_code[i],
      }))
      onCreate({
        city: place.name + (place.country ? ', ' + place.country : ''),
        temp: wj?.current?.temperature_2m ?? days[0]?.tmax ?? 0,
        code: wj?.current?.weather_code ?? 0,
        days,
      })
      toast('Погода отправлена')
    } catch (e: any) {
      setErr(e.message || 'Не удалось получить погоду')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Погода">
      <label className="field">
        <span className="field-label">Город</span>
        <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Москва" />
      </label>
      {err ? <div className="error">{err}</div> : null}
      <button className="btn btn-primary" onClick={load} disabled={busy}>
        {busy ? <Spinner small /> : 'Показать и отправить'}
      </button>
      <p className="hint">Данные берём у Open-Meteo. Ключ не нужен.</p>
    </Sheet>
  )
}

function TableSheet({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (t: any) => void }) {
  const [rows, setRows] = useState<string[][]>([
    ['Предмет', 'Кол-во', 'Цена'],
    ['', '', ''],
  ])
  const set = (r: number, c: number, v: string) => setRows(rows.map((row, ri) => (ri === r ? row.map((cell, ci) => (ci === c ? v : cell)) : row)))
  return (
    <Sheet open={open} onClose={onClose} title="Таблица">
      <div className="table-editor">
        {rows.map((row, ri) => (
          <div className="te-row" key={ri}>
            {row.map((cell, ci) => (
              <input key={ci} value={cell} onChange={(e) => set(ri, ci, e.target.value)} placeholder="…" />
            ))}
          </div>
        ))}
      </div>
      <div className="row-2">
        <button className="btn btn-ghost btn-small" onClick={() => setRows([...rows, new Array(rows[0].length).fill('')])}>+ строка</button>
        <button className="btn btn-ghost btn-small" onClick={() => setRows(rows.map((r) => [...r, '']))}>+ столбец</button>
      </div>
      <button className="btn btn-primary" onClick={() => onCreate({ rows })}>Отправить таблицу</button>
    </Sheet>
  )
}
