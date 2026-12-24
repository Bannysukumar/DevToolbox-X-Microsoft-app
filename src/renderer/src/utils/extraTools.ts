import Ajv from 'ajv'
import jsonata from 'jsonata'
import Papa from 'papaparse'
import { bcrypt, bcryptVerify } from 'hash-wasm'
import CryptoJS from 'crypto-js'

export function queryJsonPath(input: string, path: string): string {
  const data = JSON.parse(input) as unknown
  const cleaned = path.trim().replace(/^\$\.?/, '')
  if (!cleaned) return JSON.stringify(data, null, 2)
  const parts = cleaned.match(/[^.[\]]+/g) ?? []
  let current: unknown = data
  for (const part of parts) {
    if (current == null || typeof current !== 'object') throw new Error(`Path stopped at ${part}`)
    current = (current as Record<string, unknown>)[part]
  }
  return JSON.stringify(current, null, 2)
}

export function validateJsonSchema(input: string, schemaText: string): string {
  const ajv = new Ajv({ allErrors: true })
  const validate = ajv.compile(JSON.parse(schemaText))
  const ok = validate(JSON.parse(input))
  if (ok) return 'Valid'
  return (validate.errors ?? []).map((error) => `${error.dataPath || '/'} ${error.message ?? 'invalid'}`).join('\n')
}

export async function runJsonata(input: string, expression: string): Promise<string> {
  const result = await jsonata(expression).evaluate(JSON.parse(input))
  return JSON.stringify(result, null, 2)
}

export function flattenJson(input: string): string {
  const data = JSON.parse(input) as unknown
  const out: Record<string, unknown> = {}
  const walk = (value: unknown, prefix: string) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
        walk(child, prefix ? `${prefix}.${key}` : key)
      }
      return
    }
    if (Array.isArray(value)) {
      value.forEach((child, index) => walk(child, `${prefix}[${index}]`))
      return
    }
    out[prefix || '$'] = value
  }
  walk(data, '')
  return JSON.stringify(out, null, 2)
}

export function xmlToJson(input: string): string {
  const doc = new DOMParser().parseFromString(input, 'application/xml')
  const error = doc.querySelector('parsererror')
  if (error) throw new Error(error.textContent?.trim() || 'Invalid XML')
  const convert = (node: Element): unknown => {
    const children = [...node.children]
    const attrs = [...node.attributes].reduce<Record<string, string>>((acc, attr) => {
      acc[`@${attr.name}`] = attr.value
      return acc
    }, {})
    if (!children.length) {
      const text = node.textContent?.trim() ?? ''
      return Object.keys(attrs).length ? { ...attrs, '#text': text } : text
    }
    const grouped: Record<string, unknown> = { ...attrs }
    for (const child of children) {
      const value = convert(child)
      const existing = grouped[child.tagName]
      if (existing === undefined) grouped[child.tagName] = value
      else grouped[child.tagName] = Array.isArray(existing) ? [...existing, value] : [existing, value]
    }
    return grouped
  }
  return JSON.stringify({ [doc.documentElement.tagName]: convert(doc.documentElement) }, null, 2)
}

export function selectCsvColumns(input: string, columns: string): string {
  const parsed = Papa.parse<Record<string, string>>(input, { header: true, skipEmptyLines: true })
  if (parsed.errors.length) throw new Error(parsed.errors[0].message)
  const wanted = columns.split(',').map((item) => item.trim()).filter(Boolean)
  const rows = parsed.data.map((row) => Object.fromEntries(wanted.map((column) => [column, row[column] ?? ''])))
  return Papa.unparse(rows)
}

export async function hashBcrypt(password: string, rounds: number): Promise<string> {
  const salt = new Uint8Array(16)
  crypto.getRandomValues(salt)
  return bcrypt({ password, salt, costFactor: rounds, outputType: 'encoded' })
}

export async function verifyBcrypt(password: string, hash: string): Promise<string> {
  return (await bcryptVerify({ password, hash })) ? 'Match' : 'No match'
}

export function aesTransform(mode: 'encrypt' | 'decrypt', text: string, passphrase: string): string {
  if (!passphrase) throw new Error('Passphrase is required')
  if (mode === 'encrypt') return CryptoJS.AES.encrypt(text, passphrase).toString()
  const decrypted = CryptoJS.AES.decrypt(text, passphrase).toString(CryptoJS.enc.Utf8)
  if (!decrypted) throw new Error('Decrypt failed')
  return decrypted
}

function base64Url(value: string): string {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function encodeJwt(payloadText: string, secret: string): string {
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = base64Url(JSON.stringify(JSON.parse(payloadText)))
  const signature = CryptoJS.HmacSHA256(`${header}.${payload}`, secret).toString(CryptoJS.enc.Base64)
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
  return `${header}.${payload}.${signature}`
}

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function encodeBase32(input: string): string {
  const bytes = new TextEncoder().encode(input)
  let bits = ''
  for (const byte of bytes) bits += byte.toString(2).padStart(8, '0')
  let output = ''
  for (let i = 0; i < bits.length; i += 5) {
    output += BASE32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)]
  }
  return output + '='.repeat((8 - (output.length % 8)) % 8)
}

export function decodeBase32(input: string): string {
  const cleaned = input.replace(/=+$/g, '').toUpperCase().replace(/[^A-Z2-7]/g, '')
  let bits = ''
  for (const char of cleaned) {
    const index = BASE32.indexOf(char)
    if (index < 0) throw new Error('Invalid Base32')
    bits += index.toString(2).padStart(5, '0')
  }
  const bytes = []
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2))
  return new TextDecoder().decode(Uint8Array.from(bytes))
}

export function transformLines(input: string, mode: 'sort' | 'unique' | 'reverse' | 'trim'): string {
  const lines = input.split(/\r?\n/)
  if (mode === 'sort') return [...lines].sort((a, b) => a.localeCompare(b)).join('\n')
  if (mode === 'unique') return [...new Set(lines)].join('\n')
  if (mode === 'reverse') return [...lines].reverse().join('\n')
  return lines.map((line) => line.trim()).filter(Boolean).join('\n')
}

export function slugify(input: string): string {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export function convertTimestamp(input: string): string {
  const trimmed = input.trim()
  const date = /^\d+$/.test(trimmed)
    ? new Date(Number(trimmed) * (trimmed.length > 10 ? 1 : 1000))
    : new Date(trimmed)
  if (Number.isNaN(date.getTime())) throw new Error('Invalid timestamp')
  return JSON.stringify({
    iso: date.toISOString(),
    unixSeconds: Math.floor(date.getTime() / 1000),
    unixMillis: date.getTime(),
    local: date.toString()
  }, null, 2)
}

export function describeCron(expression: string): string {
  const parts = expression.trim().split(/\s+/)
  if (parts.length !== 5) throw new Error('Use a 5-field cron expression')
  const labels = ['minute', 'hour', 'day of month', 'month', 'day of week']
  return parts.map((part, index) => `${labels[index]}: ${part}`).join('\n')
}

export function textToHex(input: string): string {
  return [...new TextEncoder().encode(input)].map((byte) => byte.toString(16).padStart(2, '0')).join(' ')
}

export function hexToText(input: string): string {
  const hex = input.replace(/[^0-9a-f]/gi, '')
  if (hex.length % 2) throw new Error('Hex length must be even')
  const bytes = hex.match(/../g)?.map((pair) => parseInt(pair, 16)) ?? []
  return new TextDecoder().decode(Uint8Array.from(bytes))
}

const SECRET_PATTERNS = [
  { name: 'Private key', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'AWS access key', pattern: /AKIA[0-9A-Z]{16}/ },
  { name: 'GitHub token', pattern: /gh[pousr]_[A-Za-z0-9]{20,}/ },
  { name: 'Generic secret assignment', pattern: /(api[_-]?key|secret|token|password)\s*[:=]\s*['"][^'"]{8,}['"]/i }
]

export function scanSecrets(input: string): string {
  const hits = SECRET_PATTERNS.flatMap((item) => {
    const match = input.match(item.pattern)
    return match ? [`${item.name}: ${match[0].slice(0, 48)}`] : []
  })
  return hits.length ? hits.join('\n') : 'No common secrets found'
}

export function minifySvg(input: string): string {
  return input.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim()
}
