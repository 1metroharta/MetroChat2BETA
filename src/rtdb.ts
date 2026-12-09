/* MetroChat data layer — Firebase Realtime Database only. */
import { get, onValue, push, ref, remove, set, update } from 'firebase/database'
import { db } from './firebase'
import { dmId, normalizeUsername } from './lib'

export const R = (path: string) => ref(db, path)

export function sub(path: string, cb: (v: any) => void) {
  return onValue(
    R(path),
    (s) => cb(s.val()),
    () => cb(null)
  )
}

export async function val(path: string) {
  return (await get(R(path))).val()
}

export const setAt = (path: string, v: any) => set(R(path), v)
export const updateAt = (path: string, v: any) => update(R(path), v)
export const removeAt = (path: string) => remove(R(path))

export async function pushAt(path: string, v: any) {
  const r = push(R(path))
  const key = r.key!
  await set(r, { ...v, id: key })
  return key
}

export const now = () => Date.now()

/* ------------------------------- users ------------------------------- */

export type Profile = {
  uid: string
  name: string
  username: string
  email?: string
  photoURL?: string
  status?: string
  statusColor?: string
  bio?: string
  minds?: number
  verified?: boolean
  birthday?: string
  onboarded?: boolean
  createdAt?: number
  lastSeen?: number
  emailPending?: boolean
  emailVerified?: boolean
  twoFAEnabled?: boolean
  daily?: { date?: string; done?: Record<string, boolean> }
  ageVerified?: { age: number; at: number }
  ageV?: boolean
  blocked?: Record<string, boolean>
}

export function subscribeProfile(uid: string, cb: (p: Profile | null) => void) {
  return sub('users/' + uid, (v) => cb(v || null))
}

export async function getUser(uid: string) {
  return (await val('users/' + uid)) as Profile | null
}

export async function findUserByUsername(raw: string) {
  const uname = normalizeUsername(String(raw || '').replace(/^@/, ''))
  if (!uname) return null
  const uid = await val('usernames/' + uname)
  if (!uid) return null
  const doc = await getUser(uid)
  return doc ? ({ ...doc, uid } as Profile) : null
}

export async function searchUsers(raw: string, max = 12): Promise<Profile[]> {
  const term = normalizeUsername(String(raw || '').replace(/^@/, ''))
  if (!term) return []
  let all: Record<string, string> = {}
  try {
    // usernames is a flat map name -> uid; read once and filter by prefix.
    all = ((await val('usernames')) || {}) as Record<string, string>
  } catch {
    all = {}
  }
  let names = Object.keys(all)
    .filter((n) => n.startsWith(term))
    .slice(0, max)
  // Fallback: exact username, in case listing the map is not allowed.
  if (!names.length && all[term]) names = [term]
  if (!names.length) {
    const direct = await val('usernames/' + term).catch(() => null)
    if (direct) names = [term]
  }
  const out: Profile[] = []
  for (const n of names) {
    const uid = all[n] || ((await val('usernames/' + n).catch(() => null)) as string)
    if (!uid) continue
    const p = await getUser(uid).catch(() => null)
    if (p) out.push({ ...p, uid })
  }
  return out
}

export const usernameTaken = async (name: string) => !!(await val('usernames/' + name))

export async function claimUsername(uid: string, name: string) {
  const owned = ((await val('usernames/' + name)) || '') as string
  if (owned && owned !== uid) throw new Error('Этот @username уже занят.')
  await setAt('usernames/' + name, uid)
}

export async function saveProfile(uid: string, data: Partial<Profile>) {
  await updateAt('users/' + uid, data)
}

export const touchSeen = (uid: string) => updateAt('users/' + uid, { lastSeen: now() }).catch(() => {})

/* ------------------------------- chats ------------------------------- */

export type Chat = {
  id: string
  type: 'dm' | 'group' | 'channel' | 'bot' | 'ai'
  name: string
  photoURL?: string
  about?: string
  owner?: string
  botId?: string
  username?: string
  isPublic?: boolean
  members?: Record<string, string> // uid -> name
  admins?: Record<string, boolean>
  lastMessage?: string
  lastSender?: string
  updatedAt?: number
  createdAt?: number
  pattern?: string
  boosted?: boolean
  boosts?: number
}

export const chatTitle = (c: Chat | null, uid: string) => {
  if (!c) return 'Чат'
  if (c.type === 'dm') {
    const other = Object.keys(c.members || {}).find((m) => m !== uid)
    return (c.members || {})[other || ''] || c.name || 'Чат'
  }
  return c.name || 'Без названия'
}

export const isMember = (c: Chat | null, uid: string) => !!c?.members && !!c.members[uid]
export const isAdminOf = (c: Chat | null, uid: string) =>
  !!c && (c.owner === uid || !!(c.admins && c.admins[uid]))

export function subscribeMyChats(uid: string, cb: (list: Chat[]) => void) {
  return sub('userChats/' + uid, (v) => {
    const list = Object.values(v || {}) as Chat[]
    list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    cb(list)
  })
}

export function subscribeChat(chatId: string, cb: (c: Chat | null) => void) {
  return sub('chats/' + chatId, (v) => cb(v ? ({ ...v, id: chatId } as Chat) : null))
}

export function subscribeMessages(chatId: string, cb: (m: any[]) => void) {
  return sub(`chats/${chatId}/messages`, (v) => {
    const list = Object.values(v || {}) as any[]
    list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
    cb(list)
  })
}

export function subscribeReactions(chatId: string, cb: (v: Record<string, any>) => void) {
  return sub(`chats/${chatId}/reactions`, (v) => cb(v || {}))
}

export function subscribeTyping(chatId: string, cb: (v: Record<string, any>) => void) {
  return sub(`chats/${chatId}/typing`, (v) => cb(v || {}))
}

export function setTyping(chatId: string, uid: string, name: string, on: boolean) {
  const p = `chats/${chatId}/typing/${uid}`
  return on ? setAt(p, { name, at: now() }) : removeAt(p)
}

export async function mirrorChat(chat: Chat) {
  const updates: any = {}
  const brief = {
    id: chat.id,
    type: chat.type,
    name: chat.name,
    photoURL: chat.photoURL || '',
    lastMessage: chat.lastMessage || '',
    lastSender: chat.lastSender || '',
    updatedAt: chat.updatedAt || now(),
    owner: chat.owner || '',
  }
  Object.keys(chat.members || {}).forEach((m) => {
    updates[`userChats/${m}/${chat.id}`] = brief
  })
  if (Object.keys(updates).length) await update(R('/'), updates)
}

export async function sendMessage(chat: Chat, msg: any) {
  const body = { ...msg, createdAt: now(), at: now() }
  const key = await pushAt(`chats/${chat.id}/messages`, body)
  const preview =
    msg.text ? String(msg.text).slice(0, 120) : msg.kind === 'photo' ? '📷 Фото' : msg.kind === 'poll' ? '📊 Опрос' : '📎 Вложение'
  await updateAt('chats/' + chat.id, {
    lastMessage: preview,
    lastSender: msg.sender || '',
    updatedAt: now(),
  })
  await mirrorChat({ ...chat, lastMessage: preview, lastSender: msg.sender, updatedAt: now() })
  return key
}

export async function toggleReaction(chatId: string, msgId: string, emoji: string, uid: string) {
  const p = `chats/${chatId}/reactions/${msgId}/${encodeURIComponent(emoji)}/${uid}`
  const cur = await val(p)
  if (cur) await removeAt(p)
  else await setAt(p, true)
}

export async function getOrCreateDM(me: Profile, other: Profile) {
  const id = dmId(me.uid, other.uid)
  // A missing chat is not readable under the rules, so an error means "no chat yet".
  const exist = (await val('chats/' + id).catch(() => null)) as Chat | null
  if (exist) return id
  const chat: Chat = {
    id,
    type: 'dm',
    name: other.name,
    photoURL: other.photoURL || '',
    members: { [me.uid]: me.name, [other.uid]: other.name },
    owner: me.uid,
    createdAt: now(),
    updatedAt: now(),
    lastMessage: '',
    lastSender: '',
  }
  await setAt('chats/' + id, chat)
  try {
    await mirrorChat(chat)
  } catch {
    // Keep the chat in my own list even if the short list for the other side fails.
    await setAt(`userChats/${me.uid}/${id}`, {
      id,
      type: 'dm',
      name: other.name,
      photoURL: other.photoURL || '',
      lastMessage: '',
      lastSender: '',
      updatedAt: now(),
      owner: me.uid,
    }).catch(() => {})
  }
  return id
}

export async function createChat(payload: Partial<Chat> & { members: Record<string, string> }) {
  const r = push(R('chats'))
  const id = r.key!
  const chat: Chat = {
    id,
    type: 'group',
    name: 'Новая группа',
    owner: '',
    createdAt: now(),
    updatedAt: now(),
    lastMessage: '',
    lastSender: '',
    ...payload,
  } as Chat
  await set(r, chat)
  await mirrorChat(chat)
  return id
}

export async function addMember(chat: Chat, uid: string, name: string) {
  await updateAt(`chats/${chat.id}/members`, { [uid]: name })
  await setAt(`userChats/${uid}/${chat.id}`, {
    id: chat.id,
    type: chat.type,
    name: chat.name,
    photoURL: chat.photoURL || '',
    lastMessage: chat.lastMessage || '',
    lastSender: chat.lastSender || '',
    updatedAt: chat.updatedAt || now(),
    owner: chat.owner || '',
  })
}

export async function leaveChat(chat: Chat, uid: string) {
  await removeAt(`chats/${chat.id}/members/${uid}`)
  await removeAt(`userChats/${uid}/${chat.id}`)
}

/* ------------------------------- bots ------------------------------- */

export function subscribeBots(cb: (v: any[]) => void) {
  return sub('bots', (v) => cb(Object.values(v || {}) as any[]))
}

export const saveBot = (id: string, data: any) => setAt('bots/' + id, data)

/* ------------------------------ stories ----------------------------- */

export function subscribeStories(cb: (v: any[]) => void) {
  return sub('stories', (v) => {
    const list = Object.values(v || {}) as any[]
    list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    cb(list.filter((s) => (s.expiresAt || 0) > Date.now()))
  })
}

export const publishStory = (data: any) => pushAt('stories', { ...data, expiresAt: Date.now() + 86400000 })

export function subscribeStory(storyId: string, cb: (v: any) => void) {
  return sub('stories/' + storyId, cb)
}

export const viewStory = (storyId: string, uid: string) => setAt(`stories/${storyId}/viewers/${uid}`, Date.now())

export const commentStory = (storyId: string, msg: any) => pushAt(`stories/${storyId}/comments`, msg)

/* ------------------------------ folders ----------------------------- */

export function subscribeFolders(uid: string, cb: (v: any[]) => void) {
  return sub('folders/' + uid, (v) => cb((v || []) as any[]))
}

export const saveFolders = (uid: string, list: any[]) => setAt('folders/' + uid, list)

/* ------------------------------ settings ---------------------------- */

export function subscribeSettings(uid: string, cb: (v: any) => void) {
  return sub('settings/' + uid, (v) => cb(v || {}))
}

export const saveSettings = (uid: string, data: any) => updateAt('settings/' + uid, data)

/* ------------------------------ sessions ---------------------------- */

export type Session = {
  id: string
  device: string
  os: string
  browser: string
  createdAt: number
  lastActive: number
  trusted?: boolean
}

export const sessionId = () => {
  let id = localStorage.getItem('mc_session')
  if (!id) {
    id = 's_' + Math.random().toString(36).slice(2, 12)
    localStorage.setItem('mc_session', id)
  }
  return id
}

export function subscribeSessions(uid: string, cb: (v: Session[]) => void) {
  return sub('sessions/' + uid, (v) => {
    const list = Object.values(v || {}) as Session[]
    list.sort((a, b) => (b.lastActive || 0) - (a.lastActive || 0))
    cb(list)
  })
}

export const removeSession = (uid: string, id: string) => removeAt(`sessions/${uid}/${id}`)

/* ------------------------------- Metro AI --------------------------- */

/** Makes sure the personal AI chat exists, then returns it. Safe to call often. */
export async function ensureAIChat(uid: string, name: string): Promise<Chat> {
  const id = 'ai_' + uid
  const chat: Chat = {
    id,
    type: 'ai',
    name: 'Metro AI',
    about: 'Бесплатная нейросеть',
    owner: uid,
    members: { [uid]: name || 'Я' },
    createdAt: now(),
    updatedAt: now(),
    lastMessage: '',
    lastSender: '',
  }
  // update keeps old messages if the chat already exists
  await updateAt('chats/' + id, chat)
  await setAt(`userChats/${uid}/${id}`, {
    id,
    type: 'ai',
    name: 'Metro AI',
    photoURL: '',
    lastMessage: '',
    lastSender: '',
    updatedAt: now(),
    owner: uid,
  }).catch(() => {})
  return chat
}
