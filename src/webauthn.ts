/* Device unlock with the built-in sensor: fingerprint, face or device PIN.
   Uses WebAuthn platform authenticator with required user verification. */

const b64 = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...Array.from(new Uint8Array(buf))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

const unb64 = (s: string) => {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(pad + '='.repeat((4 - (pad.length % 4)) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

export function biometricsAvailable() {
  return (
    typeof window !== 'undefined' &&
    !!window.PublicKeyCredential &&
    !!navigator.credentials &&
    typeof (window as any).PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
  )
}

export async function canUseBiometrics() {
  if (!biometricsAvailable()) return false
  try {
    return await (window as any).PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
  } catch {
    return false
  }
}

export async function registerBiometrics(uid: string, name: string) {
  const challenge = crypto.getRandomValues(new Uint8Array(32))
  const id = crypto.getRandomValues(new Uint8Array(16))
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: 'MetroChat', id: location.hostname },
      user: { id: new TextEncoder().encode(uid), name: name || uid, displayName: name || 'MetroChat' },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'required',
        requireResidentKey: true,
      },
      timeout: 60000,
      attestation: 'none',
      excludeCredentials: [{ type: 'public-key', id }],
    },
  })) as PublicKeyCredential | null
  if (!cred) throw new Error('Устройство не создало ключ доступа.')
  const credentialId = b64(cred.rawId)
  localStorage.setItem('mc_credential', credentialId)
  return credentialId
}

export async function unlockWithBiometrics() {
  const credentialId = localStorage.getItem('mc_credential')
  if (!credentialId) throw new Error('Сначала включите вход по лицу или отпечатку в настройках.')
  const challenge = crypto.getRandomValues(new Uint8Array(32))
  const res = (await navigator.credentials.get({
    publicKey: {
      challenge,
      rpId: location.hostname,
      allowCredentials: [{ type: 'public-key', id: unb64(credentialId) }],
      userVerification: 'required',
      timeout: 60000,
    },
  })) as PublicKeyCredential | null
  return !!res
}

export const biometricsEnabled = () => !!localStorage.getItem('mc_credential')
export const disableBiometrics = () => localStorage.removeItem('mc_credential')
