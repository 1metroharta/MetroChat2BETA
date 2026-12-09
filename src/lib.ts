import * as faceapi from '@vladmandic/face-api'

export const cx = (...v: (string | false | null | undefined)[]) => v.filter(Boolean).join(' ')

export function initials(name?: string) {
  if (!name) return '?'
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')
}

export function timeShort(ts?: any) {
  if (!ts) return ''
  const d = ts.toDate ? ts.toDate() : new Date(ts)
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

export function dayShort(ts?: any) {
  if (!ts) return ''
  const d = ts.toDate ? ts.toDate() : new Date(ts)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) return timeShort(ts)
  const y = new Date(now.getTime() - 86400000)
  if (d.toDateString() === y.toDateString()) return 'вчера'
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })
}

export const dmId = (a: string, b: string) => 'dm_' + [a, b].sort().join('_')

export function colorFromId(id = '') {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  const palette = ['#6c5ce7', '#00b894', '#e84393', '#0984e3', '#e17055', '#00cec9', '#fd79a8', '#a29bfe']
  return palette[h % palette.length]
}

export function normalizeUsername(v: string) {
  return v.trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24)
}

/* ---------------- AI (Pollinations, free, no key) ---------------- */

export type ChatMsg = { role: 'system' | 'user' | 'assistant'; content: string }

const AI_URL = 'https://text.pollinations.ai/openai'
const AI_MODEL = (import.meta as any).env?.VITE_POLLINATIONS_MODEL || 'openai'

export async function askAI(messages: ChatMsg[], opts: { system?: string; temperature?: number } = {}): Promise<string> {
  const msgs = opts.system ? [{ role: 'system' as const, content: opts.system }, ...messages] : messages
  const body = {
    model: AI_MODEL,
    messages: msgs,
    temperature: opts.temperature ?? 0.7,
    referrer: 'metrochat',
  }
  try {
    const r = await fetch(AI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!r.ok) throw new Error('HTTP ' + r.status)
    const j = await r.json()
    const text = j?.choices?.[0]?.message?.content
    if (typeof text === 'string' && text.trim()) return text.trim()
    throw new Error('empty answer')
  } catch (e) {
    // GET fallback of the same free API
    const last = msgs.filter((m) => m.role !== 'system').slice(-1)[0]
    const prompt = (opts.system ? opts.system + '\n\n' : '') + (last?.content || 'Привет')
    const r2 = await fetch(
      `https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=${encodeURIComponent(AI_MODEL)}&temperature=${opts.temperature ?? 0.7}`
    )
    if (!r2.ok) throw new Error('Metro AI сейчас недоступен. Попробуйте через минуту.')
    const txt = await r2.text()
    if (!txt || txt.length < 2) throw new Error('Metro AI не ответил. Попробуйте снова.')
    return txt.trim()
  }
}

/* ---------------- Age check with a real local neural network ---------------- */

let modelsReady: Promise<void> | null = null
// Models are copied from @vladmandic/face-api into public/models (works offline).
const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model'
const LOCAL_MODEL_URL = '/models'

function loadModels() {
  if (!modelsReady) {
    const tryLoad = (base: string) =>
      Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(base),
        faceapi.nets.ageGenderNet.loadFromUri(base),
      ])
    modelsReady = tryLoad(LOCAL_MODEL_URL)
      .catch(() => tryLoad(MODEL_URL))
      .then(() => undefined)
    modelsReady.catch(() => {
      modelsReady = null
    })
  }
  return modelsReady
}

export async function estimateAge(file: File | Blob): Promise<number> {
  await loadModels()
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image()
      i.onload = () => res(i)
      i.onerror = () => rej(new Error('Не удалось открыть фото'))
      i.src = url
    })
    const opts = new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.35 })
    const det = await (faceapi.detectSingleFace(img, opts) as any).withAgeAndGender()
    if (!det) throw new Error('Лицо не найдено. Сделайте фото анфас при хорошем свете.')
    const age = Math.round(det.age)
    return Math.max(1, Math.min(100, age))
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result))
    r.onerror = () => rej(new Error('Не удалось прочитать файл'))
    r.readAsDataURL(file)
  })
}

/* ---------------- Device contacts ---------------- */

export type DeviceContact = { name: string; tel?: string }

export function deviceContactsSupported() {
  return typeof navigator !== 'undefined' && !!(navigator as any).contacts?.select
}

export async function pickDeviceContacts(): Promise<DeviceContact[]> {
  const c = (navigator as any).contacts
  if (!c?.select) throw new Error('Телефон не даёт доступ к контактам. Найдите людей по @username.')
  const res = await c.select(['name', 'tel'], { multiple: true })
  return (res || []).map((r: any) => ({ name: r.name?.[0] || 'Без имени', tel: r.tel?.[0] }))
}
