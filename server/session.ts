const encoder = new TextEncoder()
const keyFor = (secret: string) => crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign','verify'])
const signature = async (value: string, secret: string) => {
  const bytes = await crypto.subtle.sign('HMAC', await keyFor(secret), encoder.encode(value))
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
}
export async function createSession(secret: string) {
  if (!secret || secret.length < 32) throw new Error('Session signing secret is not configured')
  const expiry = `${Date.now() + 28800000}`
  return `${expiry}.${await signature(expiry, secret)}`
}
export async function authorized(cookie: string | null, secret: string) {
  if (!secret || secret.length < 32 || !cookie) return false
  const token = cookie.split(';').map(x=>x.trim()).find(x=>x.startsWith('babieca_session='))?.slice(16)
  if (!token) return false
  const [expiry, mac] = token.split('.')
  if (!expiry || !mac || Number(expiry) < Date.now()) return false
  return await crypto.subtle.verify('HMAC', await keyFor(secret), Uint8Array.from(atob(mac.replaceAll('-','+').replaceAll('_','/')), c=>c.charCodeAt(0)), encoder.encode(expiry))
}
