import path from 'path'
import { validateHttpUrl } from '../../shared/validators/ipc'

const SENSITIVE_ENV = /^(.*(SECRET|TOKEN|PASSWORD|PASS|PRIVATE|API[_-]?KEY|CREDENTIAL|AUTH|CONNECTION_STRING).*)$/i
const MAX_TEXT_FILE_BYTES = 8 * 1024 * 1024
const MAX_CLIPBOARD_CHARS = 500_000

export function maskEnvVars(env: NodeJS.ProcessEnv): Record<string, string> {
  const safe: Record<string, string> = {}
  for (const [key, value] of Object.entries(env)) {
    if (typeof value !== 'string') continue
    safe[key] = SENSITIVE_ENV.test(key) ? '••••••••' : value
  }
  return safe
}

export function assertSafeFilePath(filePath: unknown): string {
  if (typeof filePath !== 'string' || !filePath.trim()) {
    throw new Error('File path is required')
  }
  const resolved = path.resolve(filePath)
  if (resolved.includes('\0')) {
    throw new Error('Invalid file path')
  }
  return resolved
}

export function assertTextContent(content: unknown, label = 'Content'): string {
  if (typeof content !== 'string') {
    throw new Error(`${label} must be a string`)
  }
  if (Buffer.byteLength(content, 'utf8') > MAX_TEXT_FILE_BYTES) {
    throw new Error(`${label} exceeds the ${MAX_TEXT_FILE_BYTES} byte limit`)
  }
  return content
}

export function assertClipboardText(text: unknown): string {
  const value = String(text ?? '')
  if (value.length > MAX_CLIPBOARD_CHARS) {
    throw new Error('Clipboard content exceeds size limit')
  }
  return value
}

export function assertHttpUrl(url: unknown): string {
  if (typeof url !== 'string') throw new Error('URL must be a string')
  const result = validateHttpUrl(url, true)
  if (!result.ok) throw new Error(result.error)
  return result.url.toString()
}

export function assertHostname(hostname: unknown): string {
  if (typeof hostname !== 'string' || !hostname.trim()) {
    throw new Error('Hostname is required')
  }
  const cleaned = hostname.trim().replace(/^https?:\/\//i, '').split('/')[0]
  if (!/^[a-z0-9.-]+$/i.test(cleaned) && !cleaned.includes(':')) {
    // allow IPv6-ish hosts with brackets
    if (!cleaned.startsWith('[')) throw new Error('Invalid hostname')
  }
  return cleaned
}

export { MAX_TEXT_FILE_BYTES }
