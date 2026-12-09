import { useEffect, useState } from 'react'
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore'
import { db } from '../firebase'
import { useApp } from '../context'
import { createChat, sendMessage } from '../api'
import { normalizeUsername } from '../lib'
import { Avatar, Badge, Empty, Icon, Sheet, Spinner } from '../ui'

type Block = { trigger: string; reply: string }

const emptyBlock = (): Block => ({ trigger: '', reply: '' })

export default function Bots({ back, push, openChat }: { back: () => void; push: (r: any) => void; openChat: (id: string) => void }) {
  const { user, profile } = useApp()
  const [view, setView] = useState<'list' | 'builder'>('list')
  const [myBots, setMyBots] = useState<any[]>([])
  const [publicBots, setPublicBots] = useState<any[]>([])
  const [myBotChats, setMyBotChats] = useState<any[]>([])

  const [botId, setBotId] = useState('')
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [description, setDescription] = useState('')
  const [welcome, setWelcome] = useState('Добро пожаловать! Что вы хотите сделать?')
  const [fallback, setFallback] = useState('Я не понял. Напишите другие слова.')
  const [blocks, setBlocks] = useState<Block[]>([
    { trigger: 'Привет', reply: 'Добро пожаловать! Что вы хотите сделать?' },
  ])
  const [isPublic, setIsPublic] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')

  useEffect(() => {
    if (!user) return
    const un1 = onSnapshot(query(collection(db, 'bots'), where('owner', '==', user.uid)), (s) =>
      setMyBots(s.docs.map((d) => ({ id: d.id, ...d.data() })))
    )
    const un2 = onSnapshot(query(collection(db, 'chats'), where('members', 'array-contains', user.uid)), (s) =>
      setMyBotChats(s.docs.map((d) => d.data()).filter((c: any) => c.type === 'bot'))
    )
    getDocs(query(collection(db, 'bots'), where('isPublic', '==', true), limit(40)))
      .then((s) => setPublicBots(s.docs.map((d) => ({ id: d.id, ...d.data() }))))
      .catch(() => setPublicBots([]))
    return () => {
      un1()
      un2()
    }
  }, [user])

  function reset() {
    setBotId('')
    setName('')
    setUsername('')
    setDescription('')
    setWelcome('Добро пожаловать! Что вы хотите сделать?')
    setFallback('Я не понял. Напишите другие слова.')
    setBlocks([{ trigger: 'Привет', reply: 'Добро пожаловать! Что вы хотите сделать?' }])
    setIsPublic(false)
    setErr('')
    setOk('')
  }

  function startEdit(b: any) {
    setBotId(b.id)
    setName(b.name || '')
    setUsername(b.username || '')
    setDescription(b.description || '')
    setWelcome(b.welcome || '')
    setFallback(b.fallback || '')
    setBlocks(b.blocks?.length ? b.blocks : [emptyBlock()])
    setIsPublic(!!b.isPublic)
    setView('builder')
  }

  async function checkUsername(uname: string) {
    const snap = await getDocs(query(collection(db, 'bots'), where('username', '==', uname), limit(5)))
    return !snap.docs.some((d) => d.id !== botId)
  }

  async function save(publish: boolean) {
    setErr('')
    setOk('')
    const uname = normalizeUsername(username)
    if (name.trim().length < 2) return setErr('Введите название бота.')
    if (uname.length < 3) return setErr('Username: не меньше 3 символов (латиница, цифры, _).')
    if (blocks.some((b) => !b.trigger.trim() || !b.reply.trim())) return setErr('У всех блоков должны быть «Когда» и «Ответ».')
    setBusy(true)
    try {
      if (!(await checkUsername(uname))) throw new Error('Этот @username занят другим ботом.')
      const id = botId || doc(collection(db, 'bots')).id
      await setDoc(doc(db, 'bots', id), {
        id,
        owner: user.uid,
        ownerName: profile?.name || '',
        name: name.trim(),
        username: uname,
        description: description.trim(),
        welcome: welcome.trim(),
        fallback: fallback.trim(),
        blocks: blocks.map((b) => ({ trigger: b.trigger.trim(), reply: b.reply.trim() })),
        isPublic: publish ? true : isPublic,
        updatedAt: new Date(),
      })
      setBotId(id)
      setIsPublic(publish ? true : isPublic)
      setOk(publish ? 'Бот запущен. Он появился в поиске.' : 'Сохранено.')
      if (publish) {
        const existing = myBotChats.find((c: any) => c.botId === id)
        if (existing) {
          openChat(existing.id)
        } else {
          const chatId = await createChat({
            type: 'bot',
            botId: id,
            name: name.trim(),
            about: description.trim(),
            owner: user.uid,
            members: [user.uid],
            memberNames: { [user.uid]: profile?.name || '' },
          })
          await sendMessage(chatId, { sender: 'bot', senderName: name.trim(), text: welcome.trim() })
          openChat(chatId)
        }
      }
    } catch (e: any) {
      setErr(e.message || 'Не удалось сохранить бота.')
    } finally {
      setBusy(false)
    }
  }

  async function startBot(b: any) {
    const existing = myBotChats.find((c: any) => c.botId === b.id)
    if (existing) return openChat(existing.id)
    const chatId = await createChat({
      type: 'bot',
      botId: b.id,
      name: b.name,
      about: b.description || '',
      owner: b.owner,
      members: [user.uid],
      memberNames: { [user.uid]: profile?.name || '' },
    })
    await sendMessage(chatId, { sender: 'bot', senderName: b.name, text: b.welcome || 'Привет!' })
    openChat(chatId)
  }

  function move(i: number, dir: -1 | 1) {
    const j = i + dir
    if (j < 0 || j >= blocks.length) return
    const arr = [...blocks]
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
    setBlocks(arr)
  }

  if (view === 'list') {
    return (
      <div className="screen sub-screen">
        <header className="sub-header">
          <button className="icon-btn" onClick={back}><Icon name="back" size={22} /></button>
          <h1>Боты</h1>
          <button className="icon-btn" onClick={() => { reset(); setView('builder') }}><Icon name="plus" size={22} /></button>
        </header>
        <div className="screen-body">
          <div className="section-row"><span>Мои боты · {myBots.length}</span></div>
          {myBots.length === 0 ? (
            <p className="hint">Создайте первого бота: ответ на «Привет» и другие команды.</p>
          ) : (
            myBots.map((b) => (
              <div className="card-row" key={b.id}>
                <Avatar name={b.name} emoji="🤖" size={44} seed={b.id} />
                <div className="row-main">
                  <div className="row-title">
                    {b.name} {b.isPublic ? <Badge tone="green">в поиске</Badge> : <Badge tone="gray">черновик</Badge>}
                  </div>
                  <div className="row-sub">@{b.username} · {b.blocks?.length || 0} блоков</div>
                </div>
                <button className="btn btn-small" onClick={() => startEdit(b)}>Изменить</button>
              </div>
            ))
          )}

          {publicBots.filter((b) => b.owner !== user.uid).length > 0 ? (
            <>
              <div className="section-row"><span>Публичные боты</span></div>
              {publicBots.filter((b) => b.owner !== user.uid).map((b) => (
                <button className="row" key={b.id} onClick={() => startBot(b)}>
                  <Avatar name={b.name} emoji="🤖" size={44} seed={b.id} />
                  <div className="row-main">
                    <div className="row-title">{b.name}</div>
                    <div className="row-sub">@{b.username} · {b.description || 'Бот'}</div>
                  </div>
                  <Icon name="play" size={18} />
                </button>
              ))}
            </>
          ) : null}

          <button className="btn btn-primary" onClick={() => { reset(); setView('builder') }}>
            Создать бота
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="screen sub-screen">
      <header className="sub-header">
        <button className="icon-btn" onClick={() => setView('list')}><Icon name="back" size={22} /></button>
        <h1>{botId ? 'Редактор бота' : 'Новый бот'}</h1>
        <span style={{ width: 40 }} />
      </header>

      <div className="screen-body builder">
        <label className="field">
          <span className="field-label">Название</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Мой помощник" />
        </label>
        <label className="field">
          <span className="field-label">Username</span>
          <input value={username} onChange={(e) => setUsername(normalizeUsername(e.target.value))} placeholder="my_bot" />
        </label>
        <label className="field">
          <span className="field-label">Описание</span>
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Что делает бот" />
        </label>

        <div className="section-row"><span>Блоки: «когда пишут → отвечай»</span></div>
        {blocks.map((b, i) => (
          <div className="block-card" key={i}>
            <div className="block-head">
              <span className="block-num">Блок {i + 1}</span>
              <div className="block-tools">
                <button onClick={() => move(i, -1)} title="Выше"><Icon name="arrowUp" size={16} /></button>
                <button onClick={() => move(i, 1)} title="Ниже"><Icon name="arrowDown" size={16} /></button>
                <button onClick={() => setBlocks(blocks.filter((_, x) => x !== i))} title="Удалить"><Icon name="trash" size={16} /></button>
              </div>
            </div>
            <label className="field">
              <span className="field-label">Когда пользователь пишет</span>
              <input
                value={b.trigger}
                onChange={(e) => setBlocks(blocks.map((x, xi) => (xi === i ? { ...x, trigger: e.target.value } : x)))}
                placeholder="Привет"
              />
            </label>
            <label className="field">
              <span className="field-label">Ответ бота</span>
              <textarea
                rows={2}
                value={b.reply}
                onChange={(e) => setBlocks(blocks.map((x, xi) => (xi === i ? { ...x, reply: e.target.value } : x)))}
                placeholder="Добро пожаловать! Что вы хотите сделать?"
              />
            </label>
          </div>
        ))}
        <button className="btn btn-ghost" onClick={() => setBlocks([...blocks, emptyBlock()])}>
          <Icon name="plus" size={18} /> Добавить блок
        </button>

        <label className="field">
          <span className="field-label">Приветствие (первое сообщение)</span>
          <input value={welcome} onChange={(e) => setWelcome(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Ответ, если команда не найдена</span>
          <input value={fallback} onChange={(e) => setFallback(e.target.value)} />
        </label>

        {err ? <div className="error">{err}</div> : null}
        {ok ? <div className="ok-box">{ok}</div> : null}
        <button className="btn btn-ghost" disabled={busy} onClick={() => save(false)}>Сохранить черновик</button>

        <div className="start-dock">
          <button className="btn btn-primary btn-start" disabled={busy} onClick={() => save(true)}>
            {busy ? <Spinner small /> : <><Icon name="play" size={18} /> Старт</>}
          </button>
          <p className="hint">После «Старт» бот станет публичным. Люди найдут его в поиске по @username.</p>
        </div>
      </div>
    </div>
  )
}
