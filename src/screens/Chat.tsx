import { useEffect, useRef, useState } from 'react'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import { db } from '../firebase'
import { addChatMember, removeChatMember, searchUsers, sendMessage } from '../api'
import { askAI, timeShort, cx } from '../lib'
import { useApp } from '../context'
import { Avatar, Icon, Sheet, Spinner, StatusDot, Badge } from '../ui'

const AI_SYSTEM =
  'Ты Metro AI — умный и дружелюбный помощник внутри мессенджера MetroChat. Отвечай на языке пользователя, чаще всего по-русски. Будь кратким (до 10 предложений), полезным и понятным. Не выдумывай факты. Если не уверен — так и скажи.'

export default function Chat({ chatId, back, push }: { chatId: string; back: () => void; push: (r: any) => void }) {
  const { user, profile } = useApp()
  const [chat, setChat] = useState<any>(null)
  const [messages, setMessages] = useState<any[]>([])
  const [text, setText] = useState('')
  const [typing, setTyping] = useState(false)
  const [info, setInfo] = useState(false)
  const [botConfig, setBotConfig] = useState<any>(null)
  const [addQ, setAddQ] = useState('')
  const [addRes, setAddRes] = useState<any[]>([])
  const [msgCount, setMsgCount] = useState(0)
  const endRef = useRef<HTMLDivElement>(null)
  const lastHandled = useRef<string>('')

  useEffect(() => {
    const un = onSnapshot(doc(db, 'chats', chatId), (s) => setChat(s.exists() ? s.data() : null))
    return un
  }, [chatId])

  useEffect(() => {
    const un = onSnapshot(
      query(collection(db, 'chats', chatId, 'messages'), orderBy('createdAt', 'asc')),
      (snap) => setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    )
    return un
  }, [chatId])

  useEffect(() => {
    if (chat?.type === 'bot' && chat.botId) {
      getDoc(doc(db, 'bots', chat.botId)).then((s) => setBotConfig(s.exists() ? s.data() : null))
    }
    if (chat?.type === 'channel' && !(chat.members || []).includes(user.uid)) {
      updateDoc(doc(db, 'chats', chatId), { members: [...(chat.members || []), user.uid] }).catch(() => {})
    }
  }, [chat?.type, chat?.botId])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, typing])

  useEffect(() => {
    const last = messages[messages.length - 1]
    if (!last || !chat || !user) return
    if (last.sender !== user.uid) return
    if (lastHandled.current === last.id) return
    if (last.createdAt == null) return // wait for server timestamp
    lastHandled.current = last.id

    if (chat.type === 'ai') {
      setTyping(true)
      const history = messages.slice(-12).map((m) => ({
        role: m.sender === user.uid ? ('user' as const) : ('assistant' as const),
        content: String(m.text || ''),
      }))
      askAI(history, { system: AI_SYSTEM })
        .then(async (ans) => {
          await sendMessage(chatId, { sender: 'ai', senderName: 'Metro AI', text: ans })
        })
        .catch(async (e) => {
          await sendMessage(chatId, { sender: 'ai', senderName: 'Metro AI', text: '⚠️ ' + e.message, error: true })
        })
        .finally(() => setTyping(false))
    }

    if (chat.type === 'bot' && botConfig) {
      const t = String(last.text || '').toLowerCase()
      const blocks = botConfig.blocks || []
      let reply = ''
      const exact = blocks.find((b: any) => b.trigger && t.trim() === String(b.trigger).toLowerCase().trim())
      const partial = blocks.find((b: any) => b.trigger && t.includes(String(b.trigger).toLowerCase()))
      reply = (exact || partial)?.reply || botConfig.fallback || 'Я не понял. Напишите другие слова.'
      setTyping(true)
      setTimeout(async () => {
        await sendMessage(chatId, { sender: 'bot', senderName: chat.name, text: reply })
        setTyping(false)
      }, 500)
    }
  }, [messages, chat, botConfig])

  useEffect(() => {
    if (!info || !chat) return
    getDocs(collection(db, 'chats', chatId, 'messages')).then((s) => setMsgCount(s.size))
  }, [info, chatId])

  useEffect(() => {
    if (!addQ.trim()) {
      setAddRes([])
      return
    }
    const t = setTimeout(async () => {
      try {
        const r = await searchUsers(addQ)
        setAddRes(r.filter((u: any) => !(chat?.members || []).includes(u.uid)))
      } catch {
        setAddRes([])
      }
    }, 320)
    return () => clearTimeout(t)
  }, [addQ, chat])

  async function send() {
    const v = text.trim()
    if (!v || !user) return
    setText('')
    await sendMessage(chatId, { sender: user.uid, senderName: profile?.name || 'Я', text: v })
  }

  const isChannel = chat?.type === 'channel'
  const isAdmin = chat?.owner === user?.uid || (chat?.admins || []).includes(user?.uid)
  const canWrite = !isChannel || isAdmin
  const title = chat?.type === 'dm'
    ? chat.memberNames?.[(chat.members || []).find((m: string) => m !== user.uid)] || chat.name
    : chat?.name || 'Чат'

  const subtitle = !chat
    ? ''
    : chat.type === 'dm'
    ? 'личный чат'
    : chat.type === 'ai'
    ? 'бесплатная нейросеть'
    : chat.type === 'bot'
    ? 'бот'
    : chat.type === 'channel'
    ? `${(chat.members || []).length} подписчиков`
    : `${(chat.members || []).length} участников`

  return (
    <div className="screen chat-screen">
      <header className="chat-header">
        <button className="icon-btn" onClick={back}>
          <Icon name="back" size={22} />
        </button>
        <button className="chat-title" onClick={() => setInfo(true)}>
          <Avatar name={title} src={chat?.photoURL} emoji={chat?.type === 'ai' ? '✨' : undefined} size={40} seed={chatId} />
          <span>
            <span className="chat-name">{title}</span>
            <span className="chat-sub">{subtitle}</span>
          </span>
        </button>
        <button className="icon-btn" onClick={() => setInfo(true)}>
          <Icon name="info" size={22} />
        </button>
      </header>

      <div className="messages">
        {chat?.type === 'ai' && (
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
          return (
            <div key={m.id} className={cx('msg-row', mine && 'mine')}>
              {!mine && (chat?.type === 'group' || isChannel) ? (
                <Avatar name={m.senderName} size={30} seed={m.sender} />
              ) : null}
              <div className={cx('msg', mine ? 'msg-mine' : 'msg-other', m.error && 'msg-error')}>
                {!mine && (chat?.type === 'group' || isChannel) ? <div className="msg-author">{m.senderName}</div> : null}
                <div className="msg-text">{m.text}</div>
                <div className="msg-time">{timeShort(m.createdAt)}</div>
              </div>
            </div>
          )
        })}
        {typing ? (
          <div className="msg-row">
            <div className="msg msg-other typing">
              <span /><span /><span />
            </div>
          </div>
        ) : null}
        {messages.length === 0 && chat?.type !== 'ai' && chat?.type !== 'bot' ? (
          <div className="chat-empty">Начните разговор. Напишите первое сообщение.</div>
        ) : null}
        <div ref={endRef} />
      </div>

      {canWrite ? (
        <div className="composer">
          <input
            value={text}
            placeholder={chat?.type === 'ai' ? 'Спросить Metro AI…' : 'Сообщение…'}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
          />
          <button className="send-btn" onClick={send} disabled={!text.trim()}>
            <Icon name="send" size={20} />
          </button>
        </div>
      ) : (
        <div className="composer read-only">
          <Icon name="megaphone" size={18} />
          <span>Писать могут только администраторы канала</span>
        </div>
      )}

      <Sheet open={info} onClose={() => setInfo(false)} title="О чате">
        {chat ? (
          <>
            <div className="chat-info-head">
              <Avatar name={title} src={chat.photoURL} emoji={chat.type === 'ai' ? '✨' : undefined} size={64} seed={chatId} />
              <div>
                <div className="settings-name">
                  {title} {chat.type === 'channel' ? <Badge tone="blue">канал</Badge> : null}
                </div>
                <div className="row-sub">{subtitle}</div>
              </div>
            </div>

            {isChannel ? (
              <div className="stats">
                <div className="stat">
                  <span>{(chat.members || []).length}</span>
                  <small>подписчиков</small>
                </div>
                <div className="stat">
                  <span>{msgCount}</span>
                  <small>сообщений</small>
                </div>
                <div className="stat">
                  <span>{(chat.admins || []).length}</span>
                  <small>админов</small>
                </div>
              </div>
            ) : null}

            <div className="info-line">
              <span>Владелец</span>
              <b>{chat.memberNames?.[chat.owner] || (chat.owner === user.uid ? profile?.name : '—')}</b>
            </div>

            {chat.type === 'group' || isChannel ? (
              <>
                <div className="section-row"><span>Участники</span></div>
                <div className="list list-scroll">
                  {(chat.members || []).map((m: string) => (
                    <div className="row" key={m}>
                      <Avatar name={chat.memberNames?.[m] || 'Гость'} size={38} seed={m} />
                      <div className="row-main">
                        <div className="row-title">{chat.memberNames?.[m] || 'Гость'}</div>
                        <div className="row-sub">
                          {m === chat.owner ? 'владелец' : (chat.admins || []).includes(m) ? 'админ' : 'участник'}
                        </div>
                      </div>
                      {(chat.admins || []).includes(m) ? <StatusDot color="#6c5ce7" /> : null}
                    </div>
                  ))}
                </div>

                {(isAdmin || chat.owner === user.uid) && (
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
                          await addChatMember(chatId, u.uid)
                          await updateDoc(doc(db, 'chats', chatId), {
                            memberNames: { ...(chat.memberNames || {}), [u.uid]: u.name },
                          })
                          setAddQ('')
                        }}
                      >
                        <Avatar name={u.name} size={38} />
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
                        await removeChatMember(chatId, user.uid)
                        setInfo(false)
                        back()
                      }}
                    >
                      Покинуть {isChannel ? 'канал' : 'группу'}
                    </button>
                  </>
                )}
              </>
            ) : null}

            {chat.owner === user.uid && isChannel ? (
              <p className="hint">Вы владелец канала. Статистика, админы и подписчики — в разделе «Каналы».</p>
            ) : null}
          </>
        ) : (
          <div className="center"><Spinner /></div>
        )}
      </Sheet>
    </div>
  )
}
