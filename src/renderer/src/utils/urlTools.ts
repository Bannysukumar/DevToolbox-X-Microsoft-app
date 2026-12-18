export function inspectUrl(raw: string): { ok: true; parts: Record<string, string | string[]> } | { ok: false; error: string } {
  try {
    const url = new URL(raw)
    const params: string[] = []
    url.searchParams.forEach((value, key) => params.push(`${key}=${value}`))
    return {
      ok: true,
      parts: {
        href: url.href,
        protocol: url.protocol,
        username: url.username,
        password: url.password ? '••••••' : '',
        hostname: url.hostname,
        port: url.port || '(default)',
        pathname: url.pathname,
        search: url.search,
        hash: url.hash,
        origin: url.origin,
        queryParams: params
      }
    }
  } catch {
    return { ok: false, error: 'Invalid URL' }
  }
}

export function parseUserAgent(ua: string): Record<string, string> {
  const browser =
    /Edg\/([\d.]+)/.exec(ua)?.[0] ||
    /Chrome\/([\d.]+)/.exec(ua)?.[0] ||
    /Firefox\/([\d.]+)/.exec(ua)?.[0] ||
    /Safari\/([\d.]+)/.exec(ua)?.[0] ||
    'Unknown'
  const os =
    /Windows NT [\d.]+/.exec(ua)?.[0] ||
    /Mac OS X [\d._]+/.exec(ua)?.[0] ||
    /Android [\d.]+/.exec(ua)?.[0] ||
    /iPhone OS [\d_]+/.exec(ua)?.[0] ||
    /Linux/.exec(ua)?.[0] ||
    'Unknown'
  const mobile = /Mobile|Android|iPhone|iPad/.test(ua) ? 'Yes' : 'No'
  return { browser, os, mobile, length: String(ua.length) }
}

export function generateCurl(opts: {
  method: string
  url: string
  headers?: Record<string, string>
  body?: string
}): string {
  const parts = [`curl -X ${opts.method.toUpperCase()} '${opts.url}'`]
  for (const [k, v] of Object.entries(opts.headers || {})) {
    parts.push(`  -H '${k}: ${v}'`)
  }
  if (opts.body) {
    parts.push(`  --data '${opts.body.replace(/'/g, `'\\''`)}'`)
  }
  return parts.join(' \\\n')
}

export const HTTP_STATUS_CODES: { code: number; name: string; description: string }[] = [
  { code: 200, name: 'OK', description: 'Request succeeded' },
  { code: 201, name: 'Created', description: 'Resource created' },
  { code: 204, name: 'No Content', description: 'Success with empty body' },
  { code: 301, name: 'Moved Permanently', description: 'Resource permanently relocated' },
  { code: 302, name: 'Found', description: 'Temporary redirect' },
  { code: 304, name: 'Not Modified', description: 'Cached response is still valid' },
  { code: 400, name: 'Bad Request', description: 'Malformed request' },
  { code: 401, name: 'Unauthorized', description: 'Authentication required' },
  { code: 403, name: 'Forbidden', description: 'Authenticated but not allowed' },
  { code: 404, name: 'Not Found', description: 'Resource not found' },
  { code: 405, name: 'Method Not Allowed', description: 'HTTP method not supported' },
  { code: 409, name: 'Conflict', description: 'Request conflicts with current state' },
  { code: 422, name: 'Unprocessable Entity', description: 'Semantic validation failed' },
  { code: 429, name: 'Too Many Requests', description: 'Rate limited' },
  { code: 500, name: 'Internal Server Error', description: 'Server failed unexpectedly' },
  { code: 502, name: 'Bad Gateway', description: 'Invalid upstream response' },
  { code: 503, name: 'Service Unavailable', description: 'Service temporarily unavailable' },
  { code: 504, name: 'Gateway Timeout', description: 'Upstream timed out' }
]

export function explainHeader(name: string): string {
  const map: Record<string, string> = {
    'content-type': 'Describes the media type of the resource',
    authorization: 'Credentials for authenticating the request',
    accept: 'Media types the client is willing to receive',
    'cache-control': 'Directives for caching mechanisms',
    'user-agent': 'Identifies the client software',
    host: 'Domain name of the server',
    origin: 'Origin of a cross-origin request',
    referer: 'Address of the previous web page',
    'x-request-id': 'Correlation ID for tracing requests',
    'access-control-allow-origin': 'CORS allowed origin',
    'strict-transport-security': 'Enforces HTTPS via HSTS',
    'content-security-policy': 'Restricts sources of content',
    etag: 'Validator for cache freshness',
    'set-cookie': 'Sends cookies from server to client'
  }
  return map[name.toLowerCase()] || 'No built-in description for this header'
}
