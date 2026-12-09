import { useEffect, useRef, useState } from 'react'
import { closeApproval, denyApproval, setApprovalCode, subscribeApproval, twoDigits } from '../approvals'
import { sessionId } from '../rtdb'
import { useToast } from '../ui'

/** Runs on a trusted device: shows two digits when a new device wants in. */
export function ApprovalWatcher({ me }: { me: any }) {
  const toast = useToast()
  const [req, setReq] = useState<any>(null)
  const [done, setDone] = useState(false)
  const given = useRef('')
  const timer = useRef<any>(null)

  useEffect(() => {
    if (!me?.uid) return
    return subscribeApproval(me.uid, (v: any) => {
      // Ignore the request made by this very device.
      if (!v || v.byDevice === sessionId()) {
        if (!done) setReq(null)
        return
      }
      if (v.status === 'denied') {
        setReq(null)
        return
      }
      if (v.status === 'approved') {
        setReq(v)
        setDone(true)
        clearTimeout(timer.current)
        timer.current = setTimeout(() => {
          closeApproval(me.uid)
          setReq(null)
          setDone(false)
        }, 2200)
        return
      }
      // Pending: show the digits once.
      setReq(v)
      if (!v.code && given.current !== String(v.createdAt)) {
        given.current = String(v.createdAt)
        const code = twoDigits()
        setApprovalCode(me.uid, code).catch(() => {})
        setReq({ ...v, code })
      }
    })
  }, [me?.uid, done])

  useEffect(() => () => clearTimeout(timer.current), [])

  if (!req) return null

  return (
    <div className="approve-overlay">
      <div className="approve-card">
        {done ? (
          <>
            <div className="approve-emoji">✅</div>
            <h3>Устройство подтверждено</h3>
            <p>Вход разрешён. Окно закроется само.</p>
          </>
        ) : (
          <>
            <div className="approve-emoji">🔐</div>
            <h3>Вход с нового устройства</h3>
            <p className="approve-device">
              {req.device === 'Компьютер' ? '💻' : '📱'} {req.device} · {req.os} · {req.browser}
            </p>
            <div className="approve-code">
              {String(req.code || '••').split('').map((d: string, i: number) => (
                <span key={i}>{d}</span>
              ))}
            </div>
            <p className="hint">Введите эти две цифры на новом устройстве.</p>
            <button
              className="btn btn-ghost"
              onClick={async () => {
                await denyApproval(me.uid).catch(() => {})
                closeApproval(me.uid)
                setReq(null)
                toast('Вход отклонён')
              }}
            >
              Это не я — отклонить
            </button>
          </>
        )}
      </div>
    </div>
  )
}
