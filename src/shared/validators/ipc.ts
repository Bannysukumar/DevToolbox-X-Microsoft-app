const PRIVATE_IPV4 =
  /^(10\.|127\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.|192\.168\.|0\.|255\.)/

const BLOCKED_PROTOCOLS = new Set(['file:', 'javascript:', 'data:', 'vbscript:'])

export function isValidHttpMethod(method: string): boolean {
  return ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())
}

export function validateHttpUrl(
  rawUrl: string,
  allowPrivateNetwork = false
): { ok: true; url: URL } | { ok: false; error: string } {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    return { ok: false, error: 'Invalid URL' }
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    return { ok: false, error: 'Only http and https URLs are allowed' }
  }

  if (BLOCKED_PROTOCOLS.has(url.protocol)) {
    return { ok: false, error: 'Blocked URL protocol' }
  }

  const host = url.hostname.toLowerCase()
  if (host === 'localhost' || host === '::1' || host.endsWith('.local')) {
    if (!allowPrivateNetwork) {
      return {
        ok: false,
        error: 'Private network destinations require explicit allowPrivateNetwork'
      }
    }
  }

  if (PRIVATE_IPV4.test(host) && !allowPrivateNetwork) {
    return {
      ok: false,
      error: 'Private IP destinations require explicit allowPrivateNetwork'
    }
  }

  return { ok: true, url }
}

export function sanitizeHeaders(headers: Record<string, string> | undefined): Record<string, string> {
  if (!headers) return {}
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(headers)) {
    if (!key || /[\r\n]/.test(key) || /[\r\n]/.test(value)) continue
    result[key] = value
  }
  return result
}

export function isSafeSqlReadOnly(sql: string): boolean {
  const normalized = sql.trim().replace(/\s+/g, ' ').toLowerCase()
  if (!normalized) return false
  const forbidden = [
    'insert ',
    'update ',
    'delete ',
    'drop ',
    'alter ',
    'create ',
    'attach ',
    'detach ',
    'pragma ',
    'vacuum ',
    'reindex ',
    'replace '
  ]
  if (forbidden.some((f) => normalized.includes(f))) return false
  return normalized.startsWith('select') || normalized.startsWith('with') || normalized.startsWith('explain')
}

export function isDestructiveGitArgs(args: string[]): boolean {
  const joined = args.map((a) => a.toLowerCase()).join(' ')
  return (
    joined.includes('reset --hard') ||
    joined.includes('clean -fd') ||
    joined.includes('push --force') ||
    joined.includes('push -f') ||
    joined.includes('branch -d') ||
    joined.includes('branch -D') ||
    joined.includes('checkout --') ||
    joined.startsWith('rm ')
  )
}
