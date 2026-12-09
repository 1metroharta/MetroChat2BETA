import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context'
import { GIFTS, giftById, dailyTasks, todayKey } from '../data'
import { estimateAge } from '../lib'
import { pushAt, saveProfile, setAt, sub, updateAt, val } from '../rtdb'
import { Avatar, Badge, Icon, Sheet, Spinner, useToast } from '../ui'

type Tab = 'shop' | 'mine' | 'earn' | 'craft'

const RARITY_NAME: Record<string, string> = {
  common: 'обычный',
  rare: 'редкий',
  epic: 'эпический',
  legendary: 'легендарный',
}

export default function Gifts({ back }: { back: () => void }) {
  const { user, profile } = useApp()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('shop')
  const [allGifts, setAllGifts] = useState<any[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [photos, setPhotos] = useState<File[]>([])
  const [age, setAge] = useState<number | null>(null)
  const [craftA, setCraftA] = useState('')
  const [craftB, setCraftB] = useState('')
  const [giveFor, setGiveFor] = useState<any>(null)
  const [username, setUsername] = useState('')

  useEffect(() => {
    if (!user) return
    return sub('gifts', (v) => {
      const list = Object.values(v || {}) as any[]
      setAllGifts(list)
    })
  }, [user?.uid])

  const minds = profile?.minds ?? 0
  const mine = useMemo(() => allGifts.filter((g) => g.owner === user?.uid), [allGifts, user?.uid])
  const tasks = useMemo(() => dailyTasks(user?.uid || 'x'), [user?.uid])
  const doneMap = profile?.daily?.date === todayKey() ? profile.daily?.done || {} : {}
  const earnedToday = Object.keys(doneMap).length

  const weekStart = Date.now() - 7 * 86400000
  const soldThisWeek = allGifts.filter((g) => g.soldBy === user?.uid && (g.soldAt || 0) > weekStart).length
  const soldTotal = allGifts.filter((g) => g.soldBy === user?.uid).length
  const commission = soldThisWeek === 0 ? 0 : soldTotal >= 10 ? 30 : 10

  async function buy(gift: any, targetUid?: string, targetName?: string) {
    if (minds < gift.price) return toast('Не хватает умов. Заработайте их в разделе «Заработать».')
    setBusy(true)
    try {
      const to = targetUid || user.uid
      await saveProfile(user.uid, { minds: minds - gift.price })
      await pushAt('gifts', {
        giftId: gift.id,
        owner: to,
        toName: targetName || profile?.name || '',
        from: user.uid,
        fromName: profile?.name || 'Друг',
        at: Date.now(),
      })
      await pushAt('transactions', { uid: to, kind: 'gift_in', giftId: gift.id, from: user.uid, at: Date.now() })
      setOk(`Подарок «${gift.name}» отправлен!`)
      setGiveFor(null)
      setUsername('')
      toast('Подарок отправлен')
    } catch (e: any) {
      setErr(e.message || 'Не удалось купить подарок')
    } finally {
      setBusy(false)
    }
  }

  async function sell(g: any) {
    const gift = giftById(g.giftId)
    if (!gift) return
    setBusy(true)
    try {
      const price = Math.round(gift.price * 0.8)
      const cut = Math.round(price * (commission / 100))
      await saveProfile(user.uid, { minds: minds + price - cut })
      await updateAt('gifts/' + g.id, { owner: 'market', soldBy: user.uid, soldAt: Date.now(), soldPrice: price })
      setOk(`Подарок продан за ${price} ✦. Комиссия ${commission}% = ${cut} ✦.`)
    } catch (e: any) {
      setErr(e.message || 'Не удалось продать')
    } finally {
      setBusy(false)
    }
  }

  async function craft() {
    if (!craftA || !craftB) return toast('Выберите два подарка')
    const a = mine.find((g) => g.id === craftA)
    const b = mine.find((g) => g.id === craftB)
    const ga = giftById(a?.giftId)
    const gb = giftById(b?.giftId)
    if (!ga || !gb) return
    const value = Math.round((ga.price + gb.price) / 2)
    const result = GIFTS.reduce((best, g) => (Math.abs(g.price - value) < Math.abs(best.price - value) ? g : best), GIFTS[0])
    setBusy(true)
    try {
      await updateAt('gifts/' + craftA, null)
      await updateAt('gifts/' + craftB, null)
      await pushAt('gifts', {
        giftId: result.id,
        owner: user.uid,
        from: 'craft',
        fromName: 'Крафт',
        at: Date.now(),
      })
      setOk(`Крафт удался: «${result.emoji} ${result.name}». Комиссия 0%.`)
      setCraftA('')
      setCraftB('')
    } finally {
      setBusy(false)
    }
  }

  async function verifyAge() {
    if (!photos.length) return toast('Загрузите фото лицом к камере')
    setBusy(true)
    setErr('')
    try {
      const years = await estimateAge(photos[0])
      setAge(years)
      if (years < 18) {
        setErr(`Нейросеть оценила возраст как ${years}. Задания доступны с 18 лет.`)
      } else {
        await saveProfile(user.uid, { ageVerified: { age: years, at: Date.now() }, ageV: true })
        setOk(`Возраст подтверждён: ${years} лет. Можно выполнять задания.`)
      }
    } catch (e: any) {
      setErr(e.message || 'Не удалось проверить фото')
    } finally {
      setBusy(false)
    }
  }

  async function doTask(t: any) {
    if (doneMap[t.id]) return toast('Это задание уже выполнено')
    if (earnedToday >= 5) return toast('5 заданий в день — это максимум')
    if (busy) return
    setBusy(true)
    setErr('')
    try {
      const done = { ...doneMap, [t.id]: true }
      await saveProfile(user.uid, {
        minds: minds + t.reward,
        daily: { date: todayKey(), done },
      })
      await pushAt('transactions', { uid: user.uid, kind: 'task', taskId: t.id, amount: t.reward, at: Date.now() }).catch(() => {})
      setOk(`Задание «${t.subject}» выполнено: +${t.reward} ✦`)
      toast(`+${t.reward} умов`)
    } catch (e: any) {
      setErr(e?.message || 'Не удалось записать задание. Проверьте интернет.')
    } finally {
      setBusy(false)
    }
  }

  async function giveByUsername() {
    const uid = (await val('usernames/' + username.replace(/^@/, '').toLowerCase())) as string
    if (!uid) return setErr('Пользователь с таким @ником не найден.')
    if (!giveFor) return
    await buy(giveFor, uid, username)
  }

  return (
    <div className="screen sub-screen">
      <header className="sub-header">
        <button className="icon-btn" onClick={back}><Icon name="back" size={22} /></button>
        <h1>Подарки</h1>
        <span className="minds-pill">✦ {minds}</span>
      </header>

      <div className="screen-body">
        <div className="balance-card">
          <div className="balance-label">Баланс умов</div>
          <div className="balance-value">{minds} <span>✦</span></div>
          <div className="balance-actions">
            <button onClick={() => setTab('earn')}>Заработать</button>
            <button onClick={() => setTab('mine')}>Мои подарки</button>
            <button onClick={() => setTab('craft')}>Крафт</button>
          </div>
        </div>

        <div className="tabs-row">
          {([
            ['shop', 'Магазин'],
            ['mine', 'Мои'],
            ['earn', 'Заработать'],
            ['craft', 'Крафт'],
          ] as [Tab, string][]).map(([k, label]) => (
            <button key={k} className={tab === k ? 'tab-btn on' : 'tab-btn'} onClick={() => setTab(k)}>{label}</button>
          ))}
        </div>

        {ok ? <div className="ok-box">{ok}</div> : null}
        {err ? <div className="error">{err}</div> : null}

        {tab === 'shop' && (
          <>
            <p className="hint">50 подарков. Цена растёт вместе с редкостью. Нажмите на подарок, чтобы купить или подарить.</p>
            <div className="gift-grid">
              {GIFTS.map((g) => (
                <button className={'gift-card r-' + g.rarity} key={g.id} onClick={() => setGiveFor(g)}>
                  <span className="gift-emoji">{g.emoji}</span>
                  <span className="gift-name">{g.name}</span>
                  <span className="gift-price">{g.price} ✦</span>
                  <small className="gift-rar">{RARITY_NAME[g.rarity]}</small>
                </button>
              ))}
            </div>
          </>
        )}

        {tab === 'mine' && (
          <>
            <p className="hint">
              Комиссия при продаже: сейчас <b>{commission}%</b>. Первая продажа за неделю — 0%, потом 10%, с десятой — 30%.
            </p>
            {mine.length === 0 ? <p className="hint">Подарков нет. Купите первый в магазине.</p> : null}
            <div className="gift-grid">
              {mine.map((g) => {
                const gift = giftById(g.giftId)
                if (!gift) return null
                return (
                  <div className="gift-card r-" key={g.id}>
                    <span className="gift-emoji">{gift.emoji}</span>
                    <span className="gift-name">{gift.name}</span>
                    <button className="btn btn-small" onClick={() => sell(g)}>Продать</button>
                  </div>
                )
              })}
            </div>
          </>
        )}

        {tab === 'earn' && (
          <>
            <div className="earn-card">
              <div className="earn-ico">🪪</div>
              <div className="row-main">
                <b>Проверка возраста</b>
                <small>
                  {profile?.ageVerified
                    ? `Подтверждено: ${profile.ageVerified.age} лет`
                    : 'Один раз. Нейросеть проверит лицо на фото.'}
                </small>
              </div>
              <label className="btn btn-primary btn-small">
                {busy ? <Spinner small /> : profile?.ageVerified ? 'Готово' : 'Фото'}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    setPhotos([f])
                    setAge(null)
                  }}
                />
              </label>
            </div>
            {photos.length ? (
              <button className="btn btn-ghost" onClick={verifyAge} disabled={busy}>
                {busy ? <Spinner small /> : 'Проверить возраст по фото'}
              </button>
            ) : null}
            {age ? <p className="hint">Нейросеть оценила возраст: {age}</p> : null}

            <div className="section-row">
              <span>Задания на день · {earnedToday}/5</span>
              <span>+25 ✦ за каждое</span>
            </div>
            <div className="task-list">
              {tasks.map((t) => (
                <div className={doneMap[t.id] ? 'task done' : 'task'} key={t.id}>
                  <div className="task-main">
                    <b>{t.subject}</b>
                    <div className="row-sub">{t.title}</div>
                  </div>
                  <button
                    className="btn btn-small"
                    disabled={!!doneMap[t.id] || busy}
                    title={doneMap[t.id] ? 'Готово' : 'Выполнить'}
                    onClick={() => doTask(t)}
                  >
                    {doneMap[t.id] ? '✓' : '+25'}
                  </button>
                </div>
              ))}
            </div>
            <p className="hint">Максимум 5 заданий в день. Сброс — в 00:00.</p>
          </>
        )}

        {tab === 'craft' && (
          <>
            <p className="hint">Крафт 1+1: выберите два своих подарка. Комиссия 0%. Результат зависит от суммы цен.</p>
            <div className="craft-pick">
              {[craftA, craftB].map((sel, idx) => (
                <button
                  key={idx}
                  className="craft-slot"
                  onClick={() => (idx === 0 ? setCraftA('') : setCraftB(''))}
                >
                  {sel ? (
                    <>
                      <span className="gift-emoji">{giftById(mine.find((g) => g.id === sel)?.giftId)?.emoji}</span>
                      <small>{giftById(mine.find((g) => g.id === sel)?.giftId)?.name}</small>
                    </>
                  ) : (
                    <span className="craft-plus">+</span>
                  )}
                </button>
              ))}
            </div>
            <div className="list list-scroll">
              {mine.map((g) => {
                const gift = giftById(g.giftId)
                if (!gift) return null
                const picked = craftA === g.id || craftB === g.id
                return (
                  <button
                    className="list-row"
                    key={g.id}
                    onClick={() => {
                      if (picked) {
                        if (craftA === g.id) setCraftA('')
                        else setCraftB('')
                      } else if (!craftA) setCraftA(g.id)
                      else if (!craftB && craftA !== g.id) setCraftB(g.id)
                    }}
                  >
                    <span className="lr-emoji">{gift.emoji}</span>
                    <span className="lr-main"><b>{gift.name}</b><small>{gift.price} ✦</small></span>
                    {picked ? <Icon name="check" size={18} /> : null}
                  </button>
                )
              })}
            </div>
            <button className="btn btn-primary" disabled={!craftA || !craftB || busy} onClick={craft}>Скрафтить</button>
          </>
        )}
      </div>

      <Sheet open={!!giveFor} onClose={() => setGiveFor(null)} title={giveFor ? `Подарить «${giveFor.name}»` : ''}>
        {giveFor ? (
          <>
            <div className="give-preview">
              <span className="gift-emoji big">{giveFor.emoji}</span>
              <div>
                <b>{giveFor.name}</b>
                <div className="row-sub">{giveFor.price} ✦ · у вас {minds} ✦</div>
              </div>
            </div>
            <button className="btn btn-primary" disabled={busy} onClick={() => buy(giveFor)}>
              Купить себе — {giveFor.price} ✦
            </button>
            <label className="field">
              <span className="field-label">Подарить по @нику</span>
              <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" />
            </label>
            {err ? <div className="error">{err}</div> : null}
            <button className="btn btn-ghost" disabled={busy || !username.trim()} onClick={giveByUsername}>
              Подарить другу — {giveFor.price} ✦
            </button>
          </>
        ) : null}
      </Sheet>
    </div>
  )
}
