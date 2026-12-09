import { useEffect, useRef, useState } from 'react'
import { closeApproval, denyApproval, setApprovalCode, subscribeApproval, subscribePending, twoDigits } from '../approvals'
import { useToast } from '../ui'

/** Runs on a trusted device: shows two digits when a new device wants in. */
export function ApprovalWatcher({ me }: { me: any }) {
  const toast = useToast()
  const [req, setReq] = useState<any>(null)
  const [done, setDone] = useState(false)
  const active = useRef(false)

  useEffect(() => {
    if (!me?.uid) return
    return subscribePending(me.uid, (list) => {
      if (active.current) return
      const next = list[0]
      if (!next) return
      active.current = true
      const code = next.code || twoDigits()
      setReq({ ...next, code })
      if (!next.code) setApprovalCode(next.id, code).catch(() => {})
    })
  }, [me?.uid])

  // Watch the request we show, to catch the answer from the new device.
  useEffect(() => {
    if (!req?.id) return
    const id = req.id
    return subscribeApproval(id, (v) => {
      if (!v) {
        active.current = false
        setReq(null)
        return
      }
      if (v.status === 'approved') {
        setDone(true)
        setTimeout(() => {
          closeApproval(id)
          active.current = false
          setDone(false)
          setReq(null)
        }, 2200)
      }
      if (v.status === 'denied') {
        closeApproval(id)
        active.current = false
        setReq(null)
        toast('Вход с нового устройства отклонён')
      }
    })
  }, [req?.id])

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
                await denyApproval(req.id).catch(() => {})
                closeApproval(req.id)
                active.current = false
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
