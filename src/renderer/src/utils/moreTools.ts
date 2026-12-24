import yaml from 'js-yaml'
import Papa from 'papaparse'
import CryptoJS from 'crypto-js'
import { z } from 'zod'
import { argon2id, argon2Verify } from 'hash-wasm'

export function queryYamlPath(input: string, path: string): string {
  const data = yaml.load(input)
  const cleaned = path.trim().replace(/^\$\.?/, '')
  if (!cleaned) return yaml.dump(data)
  const parts = cleaned.match(/[^.[\]]+/g) ?? []
  let current: unknown = data
  for (const part of parts) {
    if (current == null || typeof current !== 'object') throw new Error(`Path stopped at ${part}`)
    current = (current as Record<string, unknown>)[part]
  }
  return typeof current === 'string' ? current : yaml.dump(current).trim()
}

export function jsonToYaml(input: string): string {
  return yaml.dump(JSON.parse(input))
}

export function yamlToJson(input: string): string {
  return JSON.stringify(yaml.load(input), null, 2)
}

export function csvToYaml(input: string): string {
  const parsed = Papa.parse<Record<string, string>>(input, { header: true, skipEmptyLines: true })
  if (parsed.errors.length) throw new Error(parsed.errors[0].message)
  return yaml.dump(parsed.data)
}

export function validateZodSchema(input: string, schemaText: string): string {
  const shape: Record<string, z.ZodTypeAny> = {}
  for (const line of schemaText.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const [key, type] = trimmed.split(':').map((part) => part.trim())
    if (!key || !type) throw new Error(`Invalid schema line: ${trimmed}`)
    if (type === 'string') shape[key] = z.string()
    else if (type === 'number') shape[key] = z.number()
    else if (type === 'boolean') shape[key] = z.boolean()
    else throw new Error(`Unsupported type: ${type}`)
  }
  const result = z.object(shape).safeParse(JSON.parse(input))
  if (result.success) return 'Valid'
  return result.error.issues.map((issue) => `${issue.path.join('.') || '/'} ${issue.message}`).join('\n')
}

export function verifyJwt(token: string, secret: string): string {
  const parts = token.trim().split('.')
  if (parts.length !== 3) throw new Error('JWT must have three parts')
  const expected = CryptoJS.HmacSHA256(`${parts[0]}.${parts[1]}`, secret).toString(CryptoJS.enc.Base64)
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
  return expected === parts[2] ? 'Valid' : 'Invalid signature'
}

export async function hashArgon2(password: string): Promise<string> {
  const salt = new Uint8Array(16)
  crypto.getRandomValues(salt)
  return argon2id({
    password,
    salt,
    iterations: 2,
    parallelism: 1,
    memorySize: 512,
    hashLength: 32,
    outputType: 'encoded'
  })
}

export async function verifyArgon2(password: string, hash: string): Promise<string> {
  return (await argon2Verify({ password, hash })) ? 'Match' : 'No match'
}

export async function hashPbkdf2(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 },
    key,
    256
  )
  return [...new Uint8Array(bits)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function describeCidr(input: string): string {
  const match = input.trim().match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d|[12]\d|3[0-2])$/)
  if (!match) throw new Error('Use IPv4 CIDR, for example 192.168.1.10/24')
  const octets = match[1].split('.').map(Number)
  if (octets.some((part) => part > 255)) throw new Error('Invalid IPv4 address')
  const prefix = Number(match[2])
  const ip = octets.reduce((acc, part) => (acc << 8) + part, 0) >>> 0
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0
  const network = (ip & mask) >>> 0
  const broadcast = (network | (~mask >>> 0)) >>> 0
  const toIp = (value: number) => [24, 16, 8, 0].map((shift) => (value >>> shift) & 255).join('.')
  const hosts = prefix >= 31 ? 0 : Math.max(0, 2 ** (32 - prefix) - 2)
  return JSON.stringify({
    address: match[1],
    prefix,
    netmask: toIp(mask),
    network: toIp(network),
    broadcast: toIp(broadcast),
    usableHosts: hosts
  }, null, 2)
}

const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
  K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
  U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....',
  '6': '-....', '7': '--...', '8': '---..', '9': '----.', ' ': '/'
}

export function textToMorse(input: string): string {
  return input.toUpperCase().split('').map((char) => {
    if (!(char in MORSE)) throw new Error(`Unsupported character: ${char}`)
    return MORSE[char]
  }).join(' ')
}

export function morseToText(input: string): string {
  const reverse = Object.fromEntries(Object.entries(MORSE).map(([key, value]) => [value, key]))
  return input.trim().split(/\s+/).map((token) => {
    const char = reverse[token]
    if (!char) throw new Error(`Unknown Morse token: ${token}`)
    return char
  }).join('')
}

export function htmlToText(input: string): string {
  const doc = new DOMParser().parseFromString(input, 'text/html')
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim()
}

export function minifyXml(input: string): string {
  return input.replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim()
}

export function encodeBase64Url(input: string): string {
  return btoa(unescape(encodeURIComponent(input))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function decodeBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4)
  return decodeURIComponent(escape(atob(padded)))
}

export function csvToMarkdown(input: string): string {
  const parsed = Papa.parse<string[]>(input, { skipEmptyLines: true })
  if (!parsed.data.length) throw new Error('No CSV rows found')
  const [header, ...rows] = parsed.data
  const line = (cells: string[]) => `| ${cells.join(' | ')} |`
  return [line(header), `| ${header.map(() => '---').join(' | ')} |`, ...rows.map(line)].join('\n')
}

export function punycodeHost(input: string): string {
  const host = input.trim().replace(/^https?:\/\//i, '').split('/')[0]
  if (!host) throw new Error('Hostname is required')
  return new URL(`https://${host}`).hostname
}
