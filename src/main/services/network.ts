import dns from 'dns/promises'
import https from 'https'
import tls from 'tls'
import type { DnsLookupResult, HttpRequestPayload, HttpResponsePayload } from '../../shared/types'
import { isValidHttpMethod, sanitizeHeaders, validateHttpUrl } from '../../shared/validators/ipc'

export async function performHttpRequest(payload: HttpRequestPayload): Promise<HttpResponsePayload> {
  if (!payload?.url || !payload?.method) {
    return emptyError('Missing URL or method')
  }

  if (!isValidHttpMethod(payload.method)) {
    return emptyError('Unsupported HTTP method')
  }

  const validation = validateHttpUrl(payload.url, Boolean(payload.allowPrivateNetwork))
  if (!validation.ok) {
    return emptyError(validation.error)
  }

  const headers = sanitizeHeaders(payload.headers)
  const timeoutMs = Math.min(Math.max(payload.timeoutMs ?? 30000, 1000), 120000)
  const started = Date.now()

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const init: RequestInit = {
      method: payload.method.toUpperCase(),
      headers,
      signal: controller.signal
    }

    if (payload.body && !['GET', 'HEAD'].includes(payload.method.toUpperCase())) {
      init.body = payload.body
    }

    const response = await fetch(validation.url.toString(), init)
    const body = await response.text()
    const responseHeaders: Record<string, string> = {}
    response.headers.forEach((value, key) => {
      responseHeaders[key] = value
    })

    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
      body,
      size: Buffer.byteLength(body, 'utf8'),
      durationMs: Date.now() - started
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Network request failed'
    return {
      ...emptyError(message),
      durationMs: Date.now() - started
    }
  } finally {
    clearTimeout(timer)
  }
}

function emptyError(error: string): HttpResponsePayload {
  return {
    ok: false,
    status: 0,
    statusText: 'Error',
    headers: {},
    body: '',
    size: 0,
    durationMs: 0,
    error
  }
}

export async function lookupDns(hostname: string): Promise<DnsLookupResult> {
  if (!hostname || typeof hostname !== 'string') {
    return { hostname: '', addresses: [], error: 'Hostname is required' }
  }
  const cleaned = hostname.trim().replace(/^https?:\/\//, '').split('/')[0]
  try {
    const addresses = await dns.resolve4(cleaned)
    return { hostname: cleaned, addresses }
  } catch (error) {
    try {
      const lookedUp = await dns.lookup(cleaned, { all: true })
      const addresses = lookedUp.map((item) => item.address)
      if (addresses.length) return { hostname: cleaned, addresses }
    } catch {
      // Fall through to IPv6 and the original resolver error.
    }
    try {
      const addresses = await dns.resolve6(cleaned)
      return { hostname: cleaned, addresses }
    } catch {
      const message = error instanceof Error ? error.message : 'DNS lookup failed'
      return { hostname: cleaned, addresses: [], error: message }
    }
  }
}

export async function getPublicIp(): Promise<{ ip: string; error?: string }> {
  try {
    const result = await performHttpRequest({
      method: 'GET',
      url: 'https://api.ipify.org?format=json',
      timeoutMs: 10000
    })
    if (result.error || !result.body) {
      return { ip: '', error: result.error || 'Failed to fetch public IP' }
    }
    const parsed = JSON.parse(result.body) as { ip?: string }
    return { ip: parsed.ip || '' }
  } catch (error) {
    return { ip: '', error: error instanceof Error ? error.message : 'Failed to fetch public IP' }
  }
}

export async function inspectSsl(
  hostname: string,
  port = 443
): Promise<Record<string, unknown>> {
  const host = hostname.trim().replace(/^https?:\/\//, '').split('/')[0]
  if (!host) return { error: 'Hostname is required' }

  return new Promise((resolve) => {
    const socket = tls.connect(
      {
        host,
        port,
        servername: host,
        rejectUnauthorized: true
      },
      () => {
        const cert = socket.getPeerCertificate()
        socket.end()
        if (!cert || Object.keys(cert).length === 0) {
          resolve({ error: 'No certificate presented' })
          return
        }
        resolve({
          subject: cert.subject,
          issuer: cert.issuer,
          valid_from: cert.valid_from,
          valid_to: cert.valid_to,
          fingerprint: cert.fingerprint,
          serialNumber: cert.serialNumber,
          subjectaltname: cert.subjectaltname
        })
      }
    )

    socket.setTimeout(10000, () => {
      socket.destroy()
      resolve({ error: 'SSL inspection timed out' })
    })

    socket.on('error', (err) => {
      resolve({ error: err.message })
    })
  })
}

// Keep https import used for potential future agent customization
void https
