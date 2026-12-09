import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  addDoc,
  query,
  where,
  limit,
  serverTimestamp,
  deleteDoc,
  increment,
  arrayUnion,
  arrayRemove,
  onSnapshot,
  orderBy,
} from 'firebase/firestore'
import { db } from './firebase'
import { dmId, normalizeUsername } from './lib'

export const usersCol = collection(db, 'users')
export const chatsCol = collection(db, 'chats')
export const botsCol = collection(db, 'bots')
export const giftsCol = collection(db, 'gifts')

export async function isUsernameFree(username: string) {
  const snap = await getDoc(doc(db, 'usernames', username))
  return !snap.exists()
}

export async function claimUsername(uid: string, username: string) {
  await setDoc(doc(db, 'usernames', username), { uid })
}

export async function createUserDoc(uid: string, data: any) {
  await setDoc(doc(db, 'users', uid), {
    uid,
    name: data.name,
    username: data.username,
    email: data.email || '',
    photoURL: '',
    status: data.status || 'В сети',
    statusColor: data.statusColor || '#2ecc71',
    minds: 200,
    verified: false,
    ageVerified: null,
    daily: null,
    createdAt: serverTimestamp(),
  })
}

export async function findUserByUsername(raw: string) {
  const username = normalizeUsername(raw.replace(/^@/, ''))
  if (!username) return null
  const s = await getDoc(doc(db, 'users', username))
  return s
}

export async function searchUsers(q: string, max = 12) {
  const term = normalizeUsername(q.replace(/^@/, ''))
  if (!term) return []
  const snap = await getDocs(
    query(usersCol, where('username', '>=', term), where('username', '<=', term + '\uf8ff'), limit(max))
  )
  return snap.docs.map((d) => d.data())
}

export async function getOrCreateDM(me: any, other: any) {
  const id = dmId(me.uid, other.uid)
  const ref = doc(db, 'chats', id)
  const s = await getDoc(ref)
  if (s.exists()) return id
  await setDoc(ref, {
    id,
    type: 'dm',
    name: other.name,
    photoURL: other.photoURL || '',
    members: [me.uid, other.uid].sort(),
    memberNames: { [me.uid]: me.name, [other.uid]: other.name },
    owner: me.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastMessage: '',
    lastSender: '',
  })
  return id
}

export async function createChat(payload: any) {
  const ref = doc(chatsCol)
  await setDoc(ref, {
    id: ref.id,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastMessage: '',
    lastSender: '',
    ...payload,
  })
  return ref.id
}

export async function sendMessage(chatId: string, msg: any) {
  const chatRef = doc(db, 'chats', chatId)
  await addDoc(collection(db, 'chats', chatId, 'messages'), {
    createdAt: serverTimestamp(),
    ...msg,
  })
  await updateDoc(chatRef, {
    lastMessage: msg.text ? String(msg.text).slice(0, 120) : '📎 Вложение',
    lastSender: msg.sender || '',
    updatedAt: serverTimestamp(),
  })
}

export async function setChatField(chatId: string, data: any) {
  await updateDoc(doc(db, 'chats', chatId), data)
}

export async function addChatMember(chatId: string, uid: string) {
  await updateDoc(doc(db, 'chats', chatId), { members: arrayUnion(uid) })
}

export async function removeChatMember(chatId: string, uid: string) {
  await updateDoc(doc(db, 'chats', chatId), { members: arrayRemove(uid) })
}

export { getDoc, getDocs, setDoc, updateDoc, addDoc, deleteDoc, increment, arrayUnion, arrayRemove, serverTimestamp, query, where, limit, onSnapshot, orderBy }
