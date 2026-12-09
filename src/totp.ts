/* TOTP (RFC 6238) for app-authenticator 2FA. Runs fully in the browser. */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function randomSecret(bytes = 20) {
  const arr = new Uint8Array(bytes)
  crypto.getRandomValues(arr)
  return base32Encode(arr)
}

export function base32Encode(bytes: Uint8Array) {
  let bits = 0
  let value = 0
  let out = ''
  for (const b of Array.from(bytes)) {
    value = (value << 8) | b
    bits += 8
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31]
  return out
}

export function base32Decode(input: string) {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '')
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const ch of clean) {
    const idx = ALPHABET.indexOf(ch)
    if (idx < 0) continue
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return new Uint8Array(out)
}

async function hmac(secret: string, counter: number) {
  const key = await crypto.subtle.importKey(
    'raw',
    base32Decode(secret),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  )
  const buf = new ArrayBuffer(8)
  const view = new DataView(buf)
  view.setUint32(0, Math.floor(counter / 2 ** 32))
  view.setUint32(4, counter >>> 0)
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf))
  const off = sig[sig.length - 1] & 0x0f
  const code =
    ((sig[off] & 0x7f) << 24) | (sig[off + 1] << 16) | (sig[off + 2] << 8) | sig[off + 3]
  return code % 1_000_000
}

export async function totp(secret: string, step = 30, at = Date.now()) {
  const counter = Math.floor(at / 1000 / step)
  return String(await hmac(secret, counter)).padStart(6, '0')
}

/** Accepts the current code and one step before/after (clock drift). */
export async function checkTotp(secret: string, code: string) {
  const clean = code.replace(/\D/g, '')
  if (clean.length !== 6) return false
  const now = Date.now()
  for (const drift of [-1, 0, 1]) {
    if ((await totp(secret, 30, now + drift * 30000)) === clean) return true
  }
  return false
}

export function otpauthUrl(secret: string, label: string, issuer = 'MetroChat') {
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(
    label
  )}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`
}

export function qrImage(url: string, size = 200) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(url)}`
}

export function backupCodes(count = 10) {
  const out: string[] = []
  for (let i = 0; i < count; i++) {
    const bytes = new Uint8Array(5)
    crypto.getRandomValues(bytes)
    const hex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
    out.push(hex.slice(0, 5) + '-' + hex.slice(5, 10))
  }
  return out
}
