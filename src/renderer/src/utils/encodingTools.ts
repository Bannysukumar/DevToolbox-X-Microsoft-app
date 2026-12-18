export function encodeBase64(input: string): string {
  return btoa(unescape(encodeURIComponent(input)))
}

export function decodeBase64(input: string): { ok: true; output: string } | { ok: false; error: string } {
  try {
    const cleaned = input.trim().replace(/\s+/g, '')
    const output = decodeURIComponent(escape(atob(cleaned)))
    return { ok: true, output }
  } catch {
    return { ok: false, error: 'Invalid Base64 input' }
  }
}

export function encodeUrl(input: string): string {
  return encodeURIComponent(input)
}

export function decodeUrl(input: string): { ok: true; output: string } | { ok: false; error: string } {
  try {
    return { ok: true, output: decodeURIComponent(input.replace(/\+/g, ' ')) }
  } catch {
    return { ok: false, error: 'Invalid URL-encoded input' }
  }
}

export function encodeHtmlEntities(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function decodeHtmlEntities(input: string): string {
  const map: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'"
  }
  return input.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (entity) => {
    if (map[entity]) return map[entity]
    if (entity.startsWith('&#x')) return String.fromCodePoint(parseInt(entity.slice(3, -1), 16))
    if (entity.startsWith('&#')) return String.fromCodePoint(parseInt(entity.slice(2, -1), 10))
    return entity
  })
}

export function toHex(input: string): string {
  return Array.from(new TextEncoder().encode(input))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join(' ')
}

export function fromHex(input: string): { ok: true; output: string } | { ok: false; error: string } {
  const cleaned = input.replace(/[^0-9a-f]/gi, '')
  if (cleaned.length % 2 !== 0) return { ok: false, error: 'Hex string must have even length' }
  try {
    const bytes = new Uint8Array(cleaned.match(/.{1,2}/g)!.map((b) => parseInt(b, 16)))
    return { ok: true, output: new TextDecoder().decode(bytes) }
  } catch {
    return { ok: false, error: 'Invalid hex input' }
  }
}

export function toBinary(input: string): string {
  return Array.from(new TextEncoder().encode(input))
    .map((b) => b.toString(2).padStart(8, '0'))
    .join(' ')
}

export function numberConvert(value: string, from: 'dec' | 'hex' | 'bin'): {
  ok: true
  dec: string
  hex: string
  bin: string
} | { ok: false; error: string } {
  try {
    let n: bigint
    if (from === 'dec') n = BigInt(value.trim())
    else if (from === 'hex') n = BigInt(`0x${value.trim().replace(/^0x/i, '')}`)
    else n = BigInt(`0b${value.trim().replace(/\s+/g, '')}`)
    return {
      ok: true,
      dec: n.toString(10),
      hex: n.toString(16),
      bin: n.toString(2)
    }
  } catch {
    return { ok: false, error: 'Invalid number for selected base' }
  }
}

export type JwtDecodeResult =
  | {
      ok: true
      header: unknown
      payload: unknown
      signature: string
      warning: string
    }
  | { ok: false; error: string }

export function decodeJwt(token: string): JwtDecodeResult {
  const parts = token.trim().split('.')
  if (parts.length !== 3) return { ok: false, error: 'JWT must have 3 parts separated by dots' }
  try {
    const header = JSON.parse(base64UrlDecode(parts[0]))
    const payload = JSON.parse(base64UrlDecode(parts[1]))
    return {
      ok: true,
      header,
      payload,
      signature: parts[2],
      warning: 'Decoding does not verify the JWT signature. Do not treat decoded claims as authenticated.'
    }
  } catch {
    return { ok: false, error: 'Failed to decode JWT. Ensure it is a valid Base64URL-encoded token.' }
  }
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4)
  return decodeURIComponent(
    atob(padded)
      .split('')
      .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`)
      .join('')
  )
}

export function inspectUtf8(input: string): { codePoints: { char: string; code: string; utf8: string }[] } {
  const encoder = new TextEncoder()
  return {
    codePoints: Array.from(input).map((char) => {
      const code = char.codePointAt(0) || 0
      const utf8 = Array.from(encoder.encode(char))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join(' ')
      return { char, code: `U+${code.toString(16).toUpperCase().padStart(4, '0')}`, utf8 }
    })
  }
}
