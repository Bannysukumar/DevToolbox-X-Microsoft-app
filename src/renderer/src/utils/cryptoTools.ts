import CryptoJS from 'crypto-js'
import { v4 as uuidv4, validate as validateUuid } from 'uuid'

export type HashAlgo = 'SHA-256' | 'SHA-384' | 'SHA-512' | 'SHA-1' | 'MD5'

export function hashText(input: string, algo: HashAlgo): string {
  switch (algo) {
    case 'SHA-256':
      return CryptoJS.SHA256(input).toString(CryptoJS.enc.Hex)
    case 'SHA-384':
      return CryptoJS.SHA384(input).toString(CryptoJS.enc.Hex)
    case 'SHA-512':
      return CryptoJS.SHA512(input).toString(CryptoJS.enc.Hex)
    case 'SHA-1':
      return CryptoJS.SHA1(input).toString(CryptoJS.enc.Hex)
    case 'MD5':
      return CryptoJS.MD5(input).toString(CryptoJS.enc.Hex)
  }
}

export function hmacText(input: string, secret: string, algo: HashAlgo = 'SHA-256'): string {
  const fn =
    algo === 'SHA-512'
      ? CryptoJS.HmacSHA512
      : algo === 'SHA-384'
        ? CryptoJS.HmacSHA384
        : algo === 'SHA-1'
          ? CryptoJS.HmacSHA1
          : algo === 'MD5'
            ? CryptoJS.HmacMD5
            : CryptoJS.HmacSHA256
  return fn(input, secret).toString(CryptoJS.enc.Hex)
}

export function validateHmac(input: string, secret: string, expected: string, algo: HashAlgo = 'SHA-256'): boolean {
  const actual = hmacText(input, secret, algo)
  return actual.toLowerCase() === expected.trim().toLowerCase()
}

export function generateUuid(): string {
  return uuidv4()
}

export function isValidUuid(value: string): boolean {
  return validateUuid(value.trim())
}

export function generatePassword(options: {
  length: number
  upper?: boolean
  lower?: boolean
  numbers?: boolean
  symbols?: boolean
}): string {
  const length = Math.min(Math.max(options.length || 16, 4), 128)
  let alphabet = ''
  if (options.upper !== false) alphabet += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  if (options.lower !== false) alphabet += 'abcdefghijklmnopqrstuvwxyz'
  if (options.numbers !== false) alphabet += '0123456789'
  if (options.symbols) alphabet += '!@#$%^&*()-_=+[]{};:,.<>?'
  if (!alphabet) alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789'

  const bytes = new Uint32Array(length)
  crypto.getRandomValues(bytes)
  let result = ''
  for (let i = 0; i < length; i++) {
    result += alphabet[bytes[i] % alphabet.length]
  }
  return result
}

export function generateRandomString(length = 32): string {
  const bytes = new Uint8Array(Math.min(Math.max(length, 1), 256))
  crypto.getRandomValues(bytes)
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, length)
}

export function analyzePasswordStrength(password: string): {
  score: number
  label: string
  suggestions: string[]
} {
  const suggestions: string[] = []
  let score = 0
  if (password.length >= 8) score += 1
  else suggestions.push('Use at least 8 characters')
  if (password.length >= 12) score += 1
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1
  else suggestions.push('Mix upper and lower case letters')
  if (/\d/.test(password)) score += 1
  else suggestions.push('Add numbers')
  if (/[^A-Za-z0-9]/.test(password)) score += 1
  else suggestions.push('Add symbols')

  const label = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong', 'Excellent'][score] || 'Very weak'
  return { score, label, suggestions }
}

export function inspectPem(pem: string): { ok: true; type: string; blocks: number; info: string } | { ok: false; error: string } {
  const matches = [...pem.matchAll(/-----BEGIN ([^-]+)-----([\s\S]*?)-----END \1-----/g)]
  if (matches.length === 0) return { ok: false, error: 'No PEM blocks found' }
  const type = matches[0][1]
  const body = matches[0][2].replace(/\s+/g, '')
  return {
    ok: true,
    type,
    blocks: matches.length,
    info: `Found ${matches.length} PEM block(s). First block type: ${type}. Encoded length: ${body.length} chars.`
  }
}
