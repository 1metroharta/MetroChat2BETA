/* Device approval: a new device asks, an already trusted device shows two digits.
   One fixed path per account, so both sides can read it with the current rules. */
import { removeAt, setAt, sub, updateAt, sessionId } from './rtdb'
import { deviceInfo } from './device'

export type Approval = {
  uid: string
  name: string
  device: string
  os: string
  browser: string
  byDevice: string
  status: 'pending' | 'approved' | 'denied'
  code?: string
  createdAt: number
  approvedAt?: number
}

const path = (uid: string) => 'approvals/u_' + uid

/** The new device asks for access. */
export async function createApproval(uid: string, name: string) {
  const d = deviceInfo()
  await setAt(path(uid), {
    uid,
    name,
    device: d.device,
    os: d.os,
    browser: d.browser,
    byDevice: sessionId(),
    status: 'pending',
    code: '',
    createdAt: Date.now(),
  })
}

export const subscribeApproval = (uid: string, cb: (v: Approval | null) => void) =>
  sub(path(uid), cb as (v: any) => void)

/** The trusted device writes the two digits it shows on screen. */
export const setApprovalCode = (uid: string, code: string) => updateAt(path(uid), { code })

export const approveApproval = (uid: string, approverUid: string, name: string) =>
  updateAt(path(uid), { status: 'approved', approvedUid: approverUid, approvedName: name, approvedAt: Date.now() })

export const denyApproval = (uid: string) => updateAt(path(uid), { status: 'denied' })

export const closeApproval = (uid: string) => removeAt(path(uid)).catch(() => {})

export const twoDigits = () => String(10 + Math.floor(Math.random() * 90))
