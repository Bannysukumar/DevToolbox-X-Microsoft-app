import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Badge } from '@/components/ui/Badge'
import { useAppStore } from '@/stores/appStore'
import { toast } from '@/components/ui/Toast'
import {
  explainHeader,
  generateCurl,
  HTTP_STATUS_CODES,
  inspectUrl,
  parseUserAgent
} from '@/utils/urlTools'

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']

export function ApiTesterTool() {
  const [method, setMethod] = useState('GET')
  const [url, setUrl] = useState('https://httpbin.org/get')
  const [headersText, setHeadersText] = useState('{\n  "Accept": "application/json"\n}')
  const [authType, setAuthType] = useState<'none' | 'bearer' | 'basic' | 'apikey'>('none')
  const [authValue, setAuthValue] = useState('')
  const [apiKeyHeader, setApiKeyHeader] = useState('X-API-Key')
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(false)
  const [response, setResponse] = useState('')
  const [meta, setMeta] = useState('')
  const [error, setError] = useState('')
  const online = useAppStore((s) => s.online)
  const allowPrivate = useAppStore((s) => s.allowPrivateNetwork)
  const record = useAppStore((s) => s.recordOperation)
  const addApiHistory = useAppStore((s) => s.addApiHistory)

  const send = async () => {
    if (!window.electronAPI) {
      setError('Electron networking bridge unavailable')
      return
    }
    if (!online) {
      setError('You are offline. API Tester requires internet for remote hosts.')
      return
    }
    setLoading(true)
    setError('')
    try {
      let headers: Record<string, string> = {}
      if (headersText.trim()) headers = JSON.parse(headersText)
      if (authType === 'bearer' && authValue) headers.Authorization = `Bearer ${authValue}`
      if (authType === 'basic' && authValue) headers.Authorization = `Basic ${btoa(authValue)}`
      if (authType === 'apikey' && authValue) headers[apiKeyHeader || 'X-API-Key'] = authValue

      const result = await window.electronAPI.httpRequest({
        method,
        url,
        headers,
        body: body || undefined,
        timeoutMs: 30000,
        allowPrivateNetwork: allowPrivate
      })
      if (result.error && result.status === 0) {
        setError(result.error)
        setResponse('')
        setMeta('')
      } else {
        setResponse(result.body)
        setMeta(`Status ${result.status} ${result.statusText} · ${result.durationMs} ms · ${result.size} bytes`)
        record()
        addApiHistory({
          id: crypto.randomUUID(),
          method,
          url,
          status: result.status,
          durationMs: result.durationMs,
          timestamp: Date.now()
        })
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <ToolShell toolId="api-tester" output={response} status={loading ? 'loading' : error ? 'error' : response ? 'success' : 'idle'} statusText={error || meta}>
      {!online && <Badge variant="warning" className="mb-3">Offline — remote requests unavailable</Badge>}
      <div className="mb-3 flex flex-wrap gap-2">
        <select value={method} onChange={(e) => setMethod(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
          {METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <Input value={url} onChange={(e) => setUrl(e.target.value)} className="min-w-[280px] flex-1" placeholder="https://api.example.com/..." />
        <Button onClick={send} disabled={loading}>{loading ? 'Sending…' : 'Send'}</Button>
      </div>
      <div className="mb-3 grid gap-3 lg:grid-cols-2">
        <div>
          <div className="mb-1 text-xs text-muted-foreground">Headers (JSON)</div>
          <Textarea value={headersText} onChange={(e) => setHeadersText(e.target.value)} className="min-h-[140px]" />
        </div>
        <div>
          <div className="mb-1 text-xs text-muted-foreground">Auth</div>
          <div className="mb-2 flex flex-wrap gap-2">
            {(['none', 'bearer', 'basic', 'apikey'] as const).map((t) => (
              <Button key={t} size="sm" variant={authType === t ? 'default' : 'outline'} onClick={() => setAuthType(t)}>{t}</Button>
            ))}
          </div>
          {authType === 'apikey' && <Input className="mb-2" value={apiKeyHeader} onChange={(e) => setApiKeyHeader(e.target.value)} placeholder="Header name" />}
          {authType !== 'none' && <Input value={authValue} onChange={(e) => setAuthValue(e.target.value)} placeholder={authType === 'basic' ? 'username:password' : 'token / key'} />}
          <div className="mb-1 mt-3 text-xs text-muted-foreground">Body</div>
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} className="min-h-[100px]" placeholder="JSON / raw body" />
        </div>
      </div>
      {error && <div className="mb-2 text-sm text-destructive">{error}</div>}
      {meta && <div className="mb-2 text-sm text-muted-foreground">{meta}</div>}
      <Textarea value={response} readOnly className="min-h-[260px]" placeholder="Response body" />
    </ToolShell>
  )
}

export function HeaderAnalyzerTool() {
  const [input, setInput] = useState('Content-Type: application/json\nAuthorization: Bearer xxx\nCache-Control: no-cache')
  const rows = useMemo(() => input.split(/\r?\n/).filter(Boolean).map((line) => {
    const idx = line.indexOf(':')
    if (idx === -1) return { name: line, value: '', note: 'Malformed header line' }
    const name = line.slice(0, idx).trim()
    const value = line.slice(idx + 1).trim()
    return { name, value, note: explainHeader(name) }
  }), [input])
  return (
    <ToolShell toolId="header-analyzer" output={JSON.stringify(rows, null, 2)} status="success">
      <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="mb-3 min-h-[160px]" />
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="surface-card p-3">
            <div className="font-medium">{r.name}</div>
            <div className="font-mono text-sm text-muted-foreground">{r.value}</div>
            <div className="mt-1 text-xs text-primary">{r.note}</div>
          </div>
        ))}
      </div>
    </ToolShell>
  )
}

export function UrlInspectorTool() {
  const [input, setInput] = useState('https://example.com:443/path?x=1&y=2#hash')
  const result = useMemo(() => inspectUrl(input), [input])
  return (
    <ToolShell toolId="url-inspector" output={result.ok ? JSON.stringify(result.parts, null, 2) : result.error} status={result.ok ? 'success' : 'error'}>
      <Input value={input} onChange={(e) => setInput(e.target.value)} className="mb-3" />
      {result.ok ? (
        <div className="grid gap-2 md:grid-cols-2">
          {Object.entries(result.parts).map(([k, v]) => (
            <div key={k} className="surface-card p-3 text-sm">
              <div className="text-xs uppercase text-muted-foreground">{k}</div>
              <div className="break-all font-mono">{Array.isArray(v) ? v.join('\n') : String(v)}</div>
            </div>
          ))}
        </div>
      ) : <div className="text-destructive">{result.error}</div>}
    </ToolShell>
  )
}

export function DnsLookupTool() {
  const [host, setHost] = useState('example.com')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const record = useAppStore((s) => s.recordOperation)
  const run = async () => {
    if (!window.electronAPI) return
    setLoading(true)
    const result = await window.electronAPI.dnsLookup(host)
    setLoading(false)
    if (result.error) { setError(result.error); setOutput(''); return }
    setError('')
    setOutput(result.addresses.join('\n'))
    record()
  }
  return (
    <ToolShell toolId="dns-lookup" output={output} status={loading ? 'loading' : error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      <div className="mb-3 flex gap-2">
        <Input value={host} onChange={(e) => setHost(e.target.value)} />
        <Button onClick={run} disabled={loading}>Lookup</Button>
      </div>
      <Textarea value={output || error} readOnly className="min-h-[200px]" />
    </ToolShell>
  )
}

export function IpLookupTool() {
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useAppStore((s) => s.recordOperation)
  const run = async () => {
    if (!window.electronAPI) return
    const result = await window.electronAPI.getPublicIp()
    if (result.error) { setError(result.error); setOutput(''); return }
    setError(''); setOutput(result.ip); record()
  }
  return (
    <ToolShell toolId="ip-lookup" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      <Button className="mb-3" onClick={run}>Fetch Public IP</Button>
      <div className="mono-box p-4 text-lg">{output || error || 'Not fetched yet'}</div>
    </ToolShell>
  )
}

export function SslInspectorTool() {
  const [host, setHost] = useState('example.com')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useAppStore((s) => s.recordOperation)
  const run = async () => {
    if (!window.electronAPI) return
    const result = await window.electronAPI.inspectSsl(host)
    if (result.error) { setError(String(result.error)); setOutput(''); return }
    setError('')
    setOutput(JSON.stringify(result, null, 2))
    record()
  }
  return (
    <ToolShell toolId="ssl-inspector" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      <div className="mb-3 flex gap-2">
        <Input value={host} onChange={(e) => setHost(e.target.value)} />
        <Button onClick={run}>Inspect</Button>
      </div>
      <Textarea value={output || error} readOnly className="min-h-[320px]" />
    </ToolShell>
  )
}

export function StatusCodesTool() {
  const [q, setQ] = useState('')
  const filtered = HTTP_STATUS_CODES.filter((c) => `${c.code} ${c.name} ${c.description}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <ToolShell toolId="status-codes" output={JSON.stringify(filtered, null, 2)} status="success">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter status codes…" className="mb-3" />
      <div className="grid gap-2 md:grid-cols-2">
        {filtered.map((c) => (
          <div key={c.code} className="surface-card p-3">
            <div className="font-display text-lg font-semibold">{c.code} · {c.name}</div>
            <div className="text-sm text-muted-foreground">{c.description}</div>
          </div>
        ))}
      </div>
    </ToolShell>
  )
}

export function WebhookBuilderTool() {
  const [event, setEvent] = useState('user.created')
  const [payload, setPayload] = useState('{\n  "id": "usr_123",\n  "email": "ada@example.com"\n}')
  const output = useMemo(() => {
    try {
      return JSON.stringify({ event, timestamp: new Date().toISOString(), data: JSON.parse(payload) }, null, 2)
    } catch (e) {
      return e instanceof Error ? e.message : 'Invalid payload JSON'
    }
  }, [event, payload])
  return (
    <ToolShell toolId="webhook-builder" output={output} status={output.startsWith('{') ? 'success' : 'error'}>
      <Input value={event} onChange={(e) => setEvent(e.target.value)} className="mb-3" placeholder="Event name" />
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={payload} onChange={(e) => setPayload(e.target.value)} className="min-h-[260px]" />
        <Textarea value={output} readOnly className="min-h-[260px]" />
      </div>
    </ToolShell>
  )
}

export function WebSocketClientTool() {
  const [url, setUrl] = useState('wss://ws.postman-echo.com/raw')
  const [message, setMessage] = useState('hello')
  const [log, setLog] = useState('')
  const [socket, setSocket] = useState<WebSocket | null>(null)

  const connect = () => {
    try {
      const ws = new WebSocket(url)
      ws.onopen = () => setLog((l) => l + '\n[open] connected')
      ws.onmessage = (e) => setLog((l) => l + `\n[message] ${e.data}`)
      ws.onerror = () => setLog((l) => l + '\n[error] WebSocket error')
      ws.onclose = () => { setLog((l) => l + '\n[close]'); setSocket(null) }
      setSocket(ws)
    } catch (e) {
      toast('WebSocket failed', { kind: 'error', description: e instanceof Error ? e.message : 'Error' })
    }
  }

  return (
    <ToolShell toolId="websocket-client" output={log} status={socket ? 'success' : 'idle'} statusText={socket ? 'Connected' : 'Disconnected'}>
      <div className="mb-3 flex flex-wrap gap-2">
        <Input value={url} onChange={(e) => setUrl(e.target.value)} className="min-w-[280px] flex-1" />
        <Button onClick={connect} disabled={!!socket}>Connect</Button>
        <Button variant="outline" onClick={() => socket?.close()} disabled={!socket}>Disconnect</Button>
      </div>
      <div className="mb-3 flex gap-2">
        <Input value={message} onChange={(e) => setMessage(e.target.value)} />
        <Button onClick={() => socket?.send(message)} disabled={!socket}>Send</Button>
      </div>
      <Textarea value={log} readOnly className="min-h-[280px]" />
    </ToolShell>
  )
}

export function CurlGeneratorTool() {
  const [method, setMethod] = useState('POST')
  const [url, setUrl] = useState('https://api.example.com/v1/items')
  const [headers, setHeaders] = useState('{"Content-Type":"application/json"}')
  const [body, setBody] = useState('{"name":"Ada"}')
  const output = useMemo(() => {
    try {
      return generateCurl({ method, url, headers: JSON.parse(headers), body })
    } catch (e) {
      return e instanceof Error ? e.message : 'Invalid headers JSON'
    }
  }, [method, url, headers, body])
  return (
    <ToolShell toolId="curl-generator" output={output} status={output.startsWith('curl') ? 'success' : 'error'}>
      <div className="mb-3 flex gap-2">
        <Input value={method} onChange={(e) => setMethod(e.target.value)} className="w-28" />
        <Input value={url} onChange={(e) => setUrl(e.target.value)} />
      </div>
      <div className="mb-3 grid gap-3 lg:grid-cols-2">
        <Textarea value={headers} onChange={(e) => setHeaders(e.target.value)} className="min-h-[140px]" />
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} className="min-h-[140px]" />
      </div>
      <Textarea value={output} readOnly className="min-h-[180px]" />
    </ToolShell>
  )
}

export function UserAgentParserTool() {
  const [ua, setUa] = useState(typeof navigator !== 'undefined' ? navigator.userAgent : '')
  const parsed = useMemo(() => parseUserAgent(ua), [ua])
  return (
    <ToolShell toolId="ua-parser" output={JSON.stringify(parsed, null, 2)} status="success">
      <Textarea value={ua} onChange={(e) => setUa(e.target.value)} className="mb-3 min-h-[120px]" />
      <div className="grid gap-2 md:grid-cols-2">
        {Object.entries(parsed).map(([k, v]) => (
          <div key={k} className="surface-card p-3"><div className="text-xs uppercase text-muted-foreground">{k}</div><div className="font-mono text-sm">{v}</div></div>
        ))}
      </div>
    </ToolShell>
  )
}
