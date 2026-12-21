// Shared source from lnsflive/realtime. Copy with scripts/sync-client.js.
export const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function newCode(length = 6, pick = randomIndex) {
  return Array.from({ length }, () => alphabet[pick(alphabet.length)]).join('')
}

function randomIndex(limit: number) {
  const ceiling = 256 - (256 % limit)
  const byte = new Uint8Array(1)
  do crypto.getRandomValues(byte)
  while (byte[0]! >= ceiling)
  return byte[0]! % limit
}

export function readInvite(text: string, length = 6, characters = alphabet) {
  if (text.length > 2048) return
  const value = text.trim()
  let candidate = value
  if (value.includes('?') || value.includes('/')) {
    try {
      const url = new URL(value, 'https://example.invalid')
      if (!['https:', 'http:'].includes(url.protocol)) return
      candidate =
        url.searchParams.get('room') ?? url.pathname.match(/\/lobby\/([a-z0-9]+)\/?$/i)?.[1] ?? ''
    } catch {
      return
    }
  }
  const code = candidate.toUpperCase().replace(/[\s-]+/g, '')
  if (code.length === length && [...code].every((c) => characters.includes(c))) return code
}

// Build from a clean path so session data and unrelated queries never enter a link.
export function inviteUrl(origin: string, path: string, code: string) {
  const url = new URL(path, origin)
  url.search = ''
  url.hash = ''
  url.searchParams.set('room', code)
  return url.href
}

export function socketUrl(origin: string, base: string, endpoint: string, path: string) {
  if (origin === 'https://jaimegonzalezjr.com' || origin === 'https://www.jaimegonzalezjr.com') {
    return 'wss://ws.jaimegonzalezjr.com/' + path.replace(/^\/+/, '')
  }
  const url = new URL(base.replace(/\/+$/, '') + '/' + endpoint, origin)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.href
}
