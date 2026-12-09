/* Device approval: a new device asks, an already trusted device shows two digits. */
import { pushAt, removeAt, sub, updateAt, sessionId } from './rtdb'
import { deviceInfo } from './device'

export type Approval = {
  id: string
  uid: string
  name: string
  device: string
  os: string
  browser: string
  byDevice: string
  status: 'pending' | 'approved' | 'denied'
  code?: string
  createdAt: number
}

/** Creates a pending request from this (new) device. Returns its id. */
export async function createApproval(uid: string, name: string) {
  const d = deviceInfo()
  return pushAt('approvals', {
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

export const subscribeApproval = (id: string, cb: (v: any) => void) => sub('approvals/' + id, cb)

export const setApprovalCode = (id: string, code: string) =>
  updateAt('approvals/' + id, { code })

export const approveApproval = (id: string, uid: string, name: string) =>
  updateAt('approvals/' + id, { status: 'approved', approvedUid: uid, approvedName: name, approvedAt: Date.now() })

export const denyApproval = (id: string) => updateAt('approvals/' + id, { status: 'denied' })

export const closeApproval = (id: string) => removeAt('approvals/' + id).catch(() => {})

/** All fresh pending requests for one account. */
export function subscribePending(uid: string, cb: (list: Approval[]) => void) {
  return sub('approvals', (v) => {
    const list = Object.entries(v || {}).map(([id, x]: any) => ({ id, ...x })) as Approval[]
    cb(
      list
        .filter((r) => r.uid === uid && r.status === 'pending' && Date.now() - (r.createdAt || 0) < 10 * 60000)
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    )
  })
}

export const twoDigits = () => String(10 + Math.floor(Math.random() * 90))
