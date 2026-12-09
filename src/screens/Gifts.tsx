import { useEffect, useMemo, useState } from 'react'
import { collection, deleteDoc, doc, getDocs, onSnapshot, query, setDoc, updateDoc, where, increment } from 'firebase/firestore'
import { db } from '../firebase'
import { useApp } from '../context'
import { GIFTS, dailyTasks, todayKey, giftById } from '../data'
import { estimateAge, cx, fileToDataUrl } from '../lib'
import { searchUsers } from '../api'
import { Avatar, Badge, Empty, Icon, Sheet, Spinner } from '../ui'

function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const day = (t.getUTCDay() + 6) % 7
  t.setUTCDate(t.getUTCDate() - day)
  return t.toISOString().slice(0, 10)
}

const commissionFor = (count: number) => (count === 0 ? 0 : count < 9 ? 0.1 : 0.3)

export default function Gifts({ back }: { back: () => void }) {
  const { user, profile } = useApp()
  const [mine, setMine] = useState<any[]>([])
  const [sheet, setSheet] = useState<'' | 'earn' | 'craft' | 'gift'>('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  // earn state
  const [ageBusy, setAgeBusy] = useState(false)
  const [photo, setPhoto] = useState('')
  const [detected, setDetected] = useState<number | null>(null)
  const tasks = useMemo(() => (user ? dailyTasks(user.uid) : []), [user])

  // craft state
  const [pick, setPick] = useState<string[]>([])
  const [target, setTarget] = useState<string>('')

  // gift state
  const [recipientQ, setRecipientQ] = useState('')
  const [recipients, setRecipients] = useState<any[]>([])
  const [sendGiftId, setSendGiftId] = useState('')
  const [recipient, setRecipient] = useState<any>(null)

  useEffect(() => {
    if (!user) return
    const un = onSnapshot(query(collection(db, 'gifts'), where('owner', '==', user.uid)), (s) =>
      setMine(s.docs.map((d) => ({ docId: d.id, ...d.data() })))
    )
    return un
  }, [user])

  useEffect(() => {
    if (!recipientQ.trim()) {
      setRecipients([])
      return
    }
    const t = setTimeout(async () => {
      try {
        const r = await searchUsers(recipientQ)
        setRecipients(r.filter((u: any) => u.uid !== user.uid))
      } catch {
        setRecipients([])
      }
    }, 320)
    return () => clearTimeout(t)
  }, [recipientQ])

  const daily = profile?.daily?.date === todayKey() ? profile.daily.done || [] : []
  const ageVerified = profile?.ageVerified

  function flash(t: string) {
    setMsg(t)
    setErr('')
    setTimeout(() => setMsg(''), 3500)
  }
  function fail(t: string) {
    setErr(t)
    setTimeout(() => setErr(''), 4000)
  }

  async function addGift(giftId: string, ownerUid: string, from?: string) {
    await setDoc(doc(collection(db, 'gifts')), {
      giftId,
      owner: ownerUid,
      createdBy: user.uid,
      from: from || user.uid,
      createdAt: new Date(),
    })
  }

  async function checkAge(file: File) {
    setAgeBusy(true)
    setErr('')
    try {
      const data = await fileToDataUrl(file)
      setPhoto(data)
      const age = await estimateAge(file)
      setDetected(age)
      await updateDoc(doc(db, 'users', user.uid), { ageVerified: { age, at: new Date().toISOString() } })
    } catch (e: any) {
      fail(e.message || 'Не удалось проверить возраст. Попробуйте другое фото.')
    } finally {
      setAgeBusy(false)
    }
  }

  async function claim(taskId: string) {
    if (daily.includes(taskId)) return
    const done = [...daily, taskId]
    await updateDoc(doc(db, 'users', user.uid), {
      minds: increment(25),
      daily: { date: todayKey(), done },
    })
    flash('+25 умов')
  }

  async function buy(giftId: string) {
    const g = giftById(giftId)!
    if ((profile?.minds || 0) < g.price) return fail('Не хватает умов. Выполните задания.')
    setBusy(true)
    try {
      await updateDoc(doc(db, 'users', user.uid), { minds: increment(-g.price) })
      await addGift(giftId, user.uid)
      flash(`Куплено: ${g.emoji} ${g.name}`)
    } catch (e: any) {
      fail(e.message || 'Не удалось купить подарок.')
    } finally {
      setBusy(false)
    }
  }

  const sales = profile?.sales?.week === weekKey() ? profile.sales.count || 0 : 0
  const sellRate = commissionFor(sales)

  async function sell(docId: string, giftId: string) {
    const g = giftById(giftId)!
    const fee = Math.round(g.price * sellRate)
    setBusy(true)
    try {
      await deleteDoc(doc(db, 'gifts', docId))
      await updateDoc(doc(db, 'users', user.uid), {
        minds: increment(g.price - fee),
        sales: { week: weekKey(), count: sales + 1 },
      })
      flash(`Продано за ${g.price - fee} умов (комиссия ${Math.round(sellRate * 100)}%)`)
    } catch (e: any) {
      fail(e.message || 'Не удалось продать подарок.')
    } finally {
      setBusy(false)
    }
  }

  const sum = pick.reduce((a, id) => a + (giftById(mine.find((m) => m.docId === id)?.giftId || '')?.price || 0), 0)
  const targetGift = target ? giftById(target) : null
  const delta = targetGift ? targetGift.price - sum : 0

  async function craft() {
    if (pick.length !== 2 || !targetGift) return
    if (delta > 0 && (profile?.minds || 0) < delta) return fail('Не хватает умов для доплаты.')
    setBusy(true)
    try {
      for (const docId of pick) await deleteDoc(doc(db, 'gifts', docId))
      await addGift(targetGift.id, user.uid)
      await updateDoc(doc(db, 'users', user.uid), { minds: increment(-delta) })
      flash(delta === 0 ? 'Готово! Новый подарок без комиссии.' : delta > 0 ? `Готово! Доплата ${delta} умов.` : `Готово! Возврат ${-delta} умов.`)
      setPick([])
      setTarget('')
      setSheet('')
    } catch (e: any) {
      fail(e.message || 'Крафт не удался.')
    } finally {
      setBusy(false)
    }
  }

  async function giveGift() {
    if (!recipient || !sendGiftId) return
    const row = mine.find((m) => m.docId === sendGiftId)
    if (!row) return
    setBusy(true)
    try {
      await deleteDoc(doc(db, 'gifts', row.docId))
      await addGift(row.giftId, recipient.uid, user.uid)
      flash(`Подарок отправлен: ${recipient.name}`)
      setSheet('')
      setSendGiftId('')
      setRecipient(null)
      setRecipientQ('')
    } catch (e: any) {
      fail(e.message || 'Не удалось подарить подарок.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen sub-screen">
      <header className="sub-header">
        <button className="icon-btn" onClick={back}><Icon name="back" size={22} /></button>
        <h1>Подарки</h1>
        <span style={{ width: 40 }} />
      </header>

      <div className="screen-body">
        <div className="balance-card">
          <div className="balance-label">Баланс умов</div>
          <div className="balance-value">
            <span>✦</span> {profile?.minds ?? 0}
          </div>
          <div className="balance-actions">
            <button onClick={() => setSheet('earn')}>Заработать</button>
            <button onClick={() => setSheet('craft')}>Крафт</button>
            <button onClick={() => setSheet('gift')}>Подарить</button>
          </div>
        </div>

        {msg ? <div className="toast ok">{msg}</div> : null}
        {err ? <div className="toast bad">{err}</div> : null}

        <div className="section-row">
          <span>Мои подарки · {mine.length}</span>
          <button className="link" onClick={() => setSheet('gift')}>Подарить</button>
        </div>
        {mine.length === 0 ? (
          <p className="hint">Пока пусто. Купите подарок ниже или выполните задания.</p>
        ) : (
          <div className="gift-grid small">
            {mine.map((g) => {
              const gift = giftById(g.giftId)
              if (!gift) return null
              return (
                <button
                  className="gift-card"
                  key={g.docId}
                  onClick={() => {
                    if (confirm(`Продать «${gift.name}» за ${gift.price} умов? Комиссия ${Math.round(sellRate * 100)}%.`))
                      sell(g.docId, g.giftId)
                  }}
                >
                  <span className="gift-emoji">{gift.emoji}</span>
                  <span className="gift-name">{gift.name}</span>
                  <span className="gift-price">{gift.price} ✦</span>
                </button>
              )
            })}
          </div>
        )}
        <p className="hint">
          Продажа: комиссия 0% за первую сделку недели, 10% до 9 сделок, 30% с 10-й. Нажмите на подарок, чтобы продать.
        </p>

        <div className="section-row">
          <span>Магазин · 50 подарков</span>
          <Badge tone="pink">комиссия при покупке 0%</Badge>
        </div>
        <div className="gift-grid">
          {GIFTS.map((g) => (
            <button className={cx('gift-card', 'r-' + g.rarity)} key={g.id} disabled={busy} onClick={() => buy(g.id)}>
              <span className="gift-emoji">{g.emoji}</span>
              <span className="gift-name">{g.name}</span>
              <span className="gift-price">{g.price} ✦</span>
            </button>
          ))}
        </div>
      </div>

      {/* EARN */}
      <Sheet open={sheet === 'earn'} onClose={() => setSheet('')} title="Заработать умы">
        {!ageVerified ? (
          <>
            <p className="hint">
              Один раз укажите возраст. Нейросеть проверит лицо на фото прямо на устройстве. Фото не отправляется на сервер.
            </p>
            <label className="upload-photo">
              {photo ? <img src={photo} alt="" /> : <span className="upload-ph"><Icon name="camera" size={26} /> Сделать или выбрать фото</span>}
              <input
                type="file"
                accept="image/*"
                capture="user"
                onChange={(e) => e.target.files?.[0] && checkAge(e.target.files[0])}
              />
            </label>
            {ageBusy ? <div className="center"><Spinner /> Проверяем лицо…</div> : null}
            {detected != null ? (
              detected < 13 ? (
                <div className="error">Возраст: {detected}. MetroChat доступен с 13 лет.</div>
              ) : (
                <div className="ok-box">Возраст: {detected}. Проверка пройдена. Теперь берите задания.</div>
              )
            ) : null}
          </>
        ) : (
          <>
            <div className="ok-box">Возраст проверен: {ageVerified.age}. Задания обновляются каждый день.</div>
            <div className="task-list">
              {tasks.map((t) => {
                const done = daily.includes(t.id)
                return (
                  <div className={cx('task', done && 'done')} key={t.id}>
                    <div className="task-main">
                      <div className="row-title">{t.subject}</div>
                      <div className="row-sub">{t.title}</div>
                    </div>
                    <button className={done ? 'btn btn-done' : 'btn btn-small'} disabled={done} onClick={() => claim(t.id)}>
                      {done ? '✓' : `+${t.reward}`}
                    </button>
                  </div>
                )
              })}
            </div>
            <p className="hint">Выполнено {daily.length} из 5. За предмет — 25 умов.</p>
          </>
        )}
      </Sheet>

      {/* CRAFT */}
      <Sheet open={sheet === 'craft'} onClose={() => setSheet('')} title="Крафт подарков">
        <p className="hint">Выберите 2 подарка и новый подарок из магазина. Комиссия 0%. Разницу можно доплатить или вернуть.</p>
        <div className="section-row"><span>1. Два ваших подарка</span><span>{pick.length}/2</span></div>
        <div className="gift-grid small">
          {mine.map((g) => {
            const gift = giftById(g.giftId)
            if (!gift) return null
            const on = pick.includes(g.docId)
            return (
              <button
                className={cx('gift-card', on && 'picked')}
                key={g.docId}
                onClick={() =>
                  setPick(on ? pick.filter((x) => x !== g.docId) : pick.length < 2 ? [...pick, g.docId] : pick)
                }
              >
                <span className="gift-emoji">{gift.emoji}</span>
                <span className="gift-name">{gift.name}</span>
                <span className="gift-price">{gift.price} ✦</span>
              </button>
            )
          })}
        </div>
        {pick.length === 2 ? (
          <>
            <div className="section-row"><span>2. Новый подарок</span><span>Сумма: {sum} ✦</span></div>
            <div className="gift-grid small">
              {GIFTS.map((g) => (
                <button
                  className={cx('gift-card', target === g.id && 'picked')}
                  key={g.id}
                  onClick={() => setTarget(g.id)}
                >
                  <span className="gift-emoji">{g.emoji}</span>
                  <span className="gift-name">{g.name}</span>
                  <span className="gift-price">{g.price} ✦</span>
                </button>
              ))}
            </div>
          </>
        ) : null}
        {targetGift ? (
          <div className="craft-summary">
            {delta > 0 ? `Доплата: ${delta} умов` : delta < 0 ? `Возврат: ${-delta} умов` : 'Ровно, без доплаты'}
          </div>
        ) : null}
        <button className="btn btn-primary" disabled={pick.length !== 2 || !target || busy} onClick={craft}>
          {busy ? <Spinner small /> : 'Скрафтить (0% комиссии)'}
        </button>
      </Sheet>

      {/* GIFT TO FRIEND */}
      <Sheet open={sheet === 'gift'} onClose={() => setSheet('')} title="Подарить подарок">
        <label className="field">
          <span className="field-label">Получатель (@username)</span>
          <input value={recipient?.name || recipientQ} onChange={(e) => { setRecipient(null); setRecipientQ(e.target.value) }} placeholder="username" />
        </label>
        {!recipient && recipients.map((u) => (
          <button className="row" key={u.uid} onClick={() => { setRecipient(u); setRecipientQ('') }}>
            <Avatar name={u.name} src={u.photoURL} size={38} />
            <div className="row-main">
              <div className="row-title">{u.name}</div>
              <div className="row-sub">@{u.username}</div>
            </div>
          </button>
        ))}
        <div className="section-row"><span>Выберите подарок</span></div>
        <div className="gift-grid small">
          {mine.map((g) => {
            const gift = giftById(g.giftId)
            if (!gift) return null
            return (
              <button
                className={cx('gift-card', sendGiftId === g.docId && 'picked')}
                key={g.docId}
                onClick={() => setSendGiftId(g.docId)}
              >
                <span className="gift-emoji">{gift.emoji}</span>
                <span className="gift-name">{gift.name}</span>
              </button>
            )
          })}
        </div>
        {mine.length === 0 ? <Empty emoji="🎁" title="Нет подарков" sub="Купите подарок в магазине." /> : null}
        <button className="btn btn-primary" disabled={!recipient || !sendGiftId || busy} onClick={giveGift}>
          {busy ? <Spinner small /> : 'Подарить'}
        </button>
      </Sheet>
    </div>
  )
}
