import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context'
import { commentStory, publishStory, subscribeStories, viewStory } from '../rtdb'
import { Avatar, Icon, Sheet, Spinner, useToast } from '../ui'
import { StoryViewer } from './Home'
import { TRACKS, playTrack, trackById } from '../music'

const BGS = [
  'linear-gradient(135deg,#10b981,#0ea5e9)',
  'linear-gradient(135deg,#8b5cf6,#ec4899)',
  'linear-gradient(135deg,#f59e0b,#f43f5e)',
  'linear-gradient(135deg,#0ea5e9,#22d3ee)',
  'linear-gradient(135deg,#111827,#374151)',
  'linear-gradient(135deg,#84cc16,#14b8a6)',
]


function compress(file: File, max = 900): Promise<string> {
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
      resolve(c.toDataURL('image/jpeg', 0.8))
    }
    img.onerror = () => reject(new Error('Не удалось открыть фото'))
    img.src = url
  })
}

export default function Stories({
  back,
  me,
  openChat,
}: {
  back: () => void
  me: any
  openChat: (id: string) => void
}) {
  const { user } = useApp()
  const toast = useToast()
  const [stories, setStories] = useState<any[]>([])
  const [creating, setCreating] = useState(false)
  const [text, setText] = useState('')
  const [media, setMedia] = useState('')
  const [video, setVideo] = useState('')
  const [bg, setBg] = useState(BGS[0])
  const [music, setMusic] = useState('')
  const [audio, setAudio] = useState('')
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState<any[] | null>(null)
  const [commentsFor, setCommentsFor] = useState<any>(null)
  const [comment, setComment] = useState('')

  useEffect(() => subscribeStories(setStories), [])

  /* Short preview of the chosen melody or uploaded file. */
  useEffect(() => {
    if (!playing) return
    let stop: any
    let el: HTMLAudioElement | null = null
    if (audio) {
      el = new Audio(audio)
      el.volume = 0.85
      el.play().catch(() => {})
    } else if (music) {
      const t = trackById(music)
      if (t) stop = playTrack(t)
    }
    return () => {
      stop?.stop()
      el?.pause()
    }
  }, [playing, audio, music])

  const mine = useMemo(() => stories.filter((s) => s.authorId === user?.uid), [stories, user?.uid])
  const others = useMemo(() => stories.filter((s) => s.authorId !== user?.uid), [stories, user?.uid])

  async function publish() {
    if (!text.trim() && !media && !video) return toast('Добавьте текст, фото или видео')
    setBusy(true)
    try {
      await publishStory({
        authorId: user.uid,
        authorName: me?.name || 'Я',
        authorPhoto: me?.photoURL || '',
        text: text.trim(),
        media,
        video,
        bg,
        music: audio ? 'Своя музыка' : trackById(music)?.name || '',
        musicTrack: audio ? '' : music,
        audio,
        createdAt: Date.now(),
        viewers: {},
      })
      setCreating(false)
      setText('')
      setMedia('')
      setVideo('')
      toast('История опубликована на 24 часа')
    } catch (e: any) {
      toast(e.message || 'Не удалось опубликовать')
    } finally {
      setBusy(false)
    }
  }

  const viewers = commentsFor ? Object.keys(commentsFor.viewers || {}).length : 0

  return (
    <div className="screen sub-screen">
      <header className="sub-header">
        <button className="icon-btn" onClick={back}><Icon name="back" size={22} /></button>
        <h1>Истории</h1>
        <button className="icon-btn" onClick={() => setCreating(true)}><Icon name="plus" size={22} /></button>
      </header>

      <div className="screen-body">
        <div className="story-hero">
          <div>
            <h2>Ваша история</h2>
            <p>Фото, видео, музыка и текст. Живёт 24 часа.</p>
          </div>
          <button className="btn btn-primary btn-small" onClick={() => setCreating(true)}>Создать</button>
        </div>

        {mine.length ? (
          <>
            <div className="section-row"><span>Мои истории · {mine.length}</span></div>
            <div className="story-list">
              {mine.map((s) => (
                <div className="story-item" key={s.id}>
                  <button className="story-thumb" style={{ background: s.bg }} onClick={() => setView(mine)}>
                    {s.media ? <img src={s.media} alt="" /> : <span>{s.text || '🖼️'}</span>}
                  </button>
                  <div className="row-main">
                    <b>{new Date(s.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</b>
                    <small>👁 {Object.keys(s.viewers || {}).length} просмотров · 💬 {Object.keys(s.comments || {}).length}</small>
                  </div>
                  <button className="btn btn-ghost btn-small" onClick={() => setCommentsFor(s)}>Кто смотрел</button>
                </div>
              ))}
            </div>
          </>
        ) : null}

        <div className="section-row"><span>Истории друзей · {others.length}</span></div>
        {others.length === 0 ? (
          <p className="hint">Пока никто не выложил историю. Вы будете видеть точку у контакта.</p>
        ) : (
          <div className="story-list">
            {others.map((s) => (
              <button
                className="story-item as-btn"
                key={s.id}
                onClick={() => {
                  viewStory(s.id, user.uid)
                  setView([s])
                }}
              >
                <Avatar name={s.authorName} src={s.authorPhoto} size={40} seed={s.authorId} />
                <div className="row-main">
                  <b>{s.authorName}</b>
                  <small>{s.text ? s.text.slice(0, 40) : 'Фото'} · {s.music || 'без музыки'}</small>
                </div>
                <span className="story-live">смотреть</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <Sheet open={creating} onClose={() => setCreating(false)} title="Новая история">
        <div className="story-preview" style={{ background: bg }}>
          {media ? <img src={media} alt="" /> : null}
          {video ? <video src={video} autoPlay muted loop playsInline /> : null}
          {text ? <div className={media || video ? 'story-text overlay' : 'story-text'}>{text}</div> : null}
        </div>
        <label className="field">
          <span className="field-label">Текст</span>
          <input value={text} maxLength={120} onChange={(e) => setText(e.target.value)} placeholder="Что нового?" />
        </label>
        <div className="row-2">
          <label className="btn btn-ghost btn-small">
            📷 Фото
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (f) setMedia(await compress(f, 700))
              }}
            />
          </label>
          <label className="btn btn-ghost btn-small">
            🎬 Видео
            <input
              type="file"
              accept="video/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (!f) return
                if (f.size > 3.5 * 1024 * 1024) return toast('Видео до 3,5 МБ')
                const r = new FileReader()
                r.onload = () => setVideo(String(r.result))
                r.readAsDataURL(f)
              }}
            />
          </label>
        </div>
        <div className="field-label">Фон</div>
        <div className="bg-grid">
          {BGS.map((b) => (
            <button key={b} className={bg === b ? 'bg-dot on' : 'bg-dot'} style={{ background: b }} onClick={() => setBg(b)} />
          ))}
        </div>
        <label className="field">
          <span className="field-label">Музыка</span>
          <select
            value={music}
            onChange={(e) => {
              setMusic(e.target.value)
              setAudio('')
              setPlaying(false)
            }}
          >
            <option value="">Без музыки</option>
            {TRACKS.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </label>
        <div className="row-2">
          <label className="btn btn-ghost btn-small">
            🎧 Своя музыка
            <input
              type="file"
              accept="audio/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (!f) return
                if (f.size > 1.5 * 1024 * 1024) return toast('Аудио до 1,5 МБ')
                const r = new FileReader()
                r.onload = () => {
                  setAudio(String(r.result))
                  setMusic('')
                  setPlaying(false)
                  toast('Музыка добавлена')
                }
                r.readAsDataURL(f)
              }}
            />
          </label>
          {music || audio ? (
            <button className="btn btn-ghost btn-small" onClick={() => setPlaying((p) => !p)}>
              {playing ? '⏸ Пауза' : '▶ Прослушать'}
            </button>
          ) : null}
        </div>
        <button className="btn btn-primary" onClick={publish} disabled={busy}>
          {busy ? <Spinner small /> : 'Опубликовать'}
        </button>
      </Sheet>

      <Sheet open={!!commentsFor} onClose={() => setCommentsFor(null)} title="Просмотры и комментарии">
        {commentsFor ? (
          <>
            <div className="ok-box">👁 {viewers} просмотров · 💬 {Object.keys(commentsFor.comments || {}).length} комментариев</div>
            <div className="list">
              {Object.values(commentsFor.comments || {}).map((c: any) => (
                <div className="row" key={c.id}>
                  <Avatar name={c.name} size={34} />
                  <div className="row-main">
                    <div className="row-title">{c.name}</div>
                    <div className="row-sub">{c.text}</div>
                  </div>
                </div>
              ))}
              {Object.keys(commentsFor.comments || {}).length === 0 ? <p className="hint">Комментариев пока нет.</p> : null}
            </div>
            <div className="folder-add">
              <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Комментарий" />
              <button
                className="btn btn-primary btn-small"
                onClick={async () => {
                  if (!comment.trim()) return
                  await commentStory(commentsFor.id, { id: 'c' + Date.now(), name: me?.name, text: comment.trim(), at: Date.now() })
                  setComment('')
                  toast('Комментарий отправлен')
                }}
              >
                <Icon name="send" size={18} />
              </button>
            </div>
          </>
        ) : null}
      </Sheet>

      {view ? <StoryViewer list={view} onClose={() => setView(null)} onSeen={(id) => viewStory(id, user.uid)} /> : null}
    </div>
  )
}
