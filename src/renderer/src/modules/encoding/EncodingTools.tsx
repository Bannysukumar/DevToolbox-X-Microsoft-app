import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { SplitEditor } from '@/components/tools/SplitEditor'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Badge } from '@/components/ui/Badge'
import { useAppStore } from '@/stores/appStore'
import {
  decodeBase64,
  decodeHtmlEntities,
  decodeJwt,
  decodeUrl,
  encodeBase64,
  encodeHtmlEntities,
  encodeUrl,
  fromHex,
  inspectUtf8,
  numberConvert,
  toBinary,
  toHex
} from '@/utils/encodingTools'

export function Base64Tool() {
  const [input, setInput] = useState('Hello DevToolbox X')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useAppStore((s) => s.recordOperation)
  return (
    <ToolShell toolId="base64" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error} onReset={() => { setOutput(''); setError('') }}>
      <div className="mb-3 flex gap-2">
        <Button size="sm" onClick={() => { setError(''); setOutput(encodeBase64(input)); record() }}>Encode</Button>
        <Button size="sm" variant="secondary" onClick={() => {
          const r = decodeBase64(input)
          if (!r.ok) { setError(r.error); setOutput(''); return }
          setError(''); setOutput(r.output); record()
        }}>Decode</Button>
      </div>
      <SplitEditor input={input} output={output} onInputChange={setInput} error={error} />
    </ToolShell>
  )
}

export function UrlEncodeTool() {
  const [input, setInput] = useState('hello world & more=1')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useAppStore((s) => s.recordOperation)
  return (
    <ToolShell toolId="url-encode" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      <div className="mb-3 flex gap-2">
        <Button size="sm" onClick={() => { setError(''); setOutput(encodeUrl(input)); record() }}>Encode</Button>
        <Button size="sm" variant="secondary" onClick={() => {
          const r = decodeUrl(input)
          if (!r.ok) { setError(r.error); setOutput(''); return }
          setError(''); setOutput(r.output); record()
        }}>Decode</Button>
      </div>
      <SplitEditor input={input} output={output} onInputChange={setInput} error={error} />
    </ToolShell>
  )
}

export function HtmlEntitiesTool() {
  const [input, setInput] = useState('<div class="x">Hello & welcome</div>')
  const [output, setOutput] = useState('')
  const record = useAppStore((s) => s.recordOperation)
  return (
    <ToolShell toolId="html-entities" output={output} status={output ? 'success' : 'idle'}>
      <div className="mb-3 flex gap-2">
        <Button size="sm" onClick={() => { setOutput(encodeHtmlEntities(input)); record() }}>Encode</Button>
        <Button size="sm" variant="secondary" onClick={() => { setOutput(decodeHtmlEntities(input)); record() }}>Decode</Button>
      </div>
      <SplitEditor input={input} output={output} onInputChange={setInput} />
    </ToolShell>
  )
}

export function NumberConverterTool() {
  const [value, setValue] = useState('255')
  const [from, setFrom] = useState<'dec' | 'hex' | 'bin'>('dec')
  const result = useMemo(() => numberConvert(value, from), [value, from])
  const output = result.ok ? `DEC: ${result.dec}\nHEX: ${result.hex}\nBIN: ${result.bin}` : ''
  return (
    <ToolShell toolId="number-converter" output={output} status={result.ok ? 'success' : 'error'} statusText={result.ok ? undefined : result.error}>
      <div className="mb-3 flex flex-wrap gap-2">
        <Input value={value} onChange={(e) => setValue(e.target.value)} className="max-w-xs" />
        {(['dec', 'hex', 'bin'] as const).map((b) => (
          <Button key={b} size="sm" variant={from === b ? 'default' : 'outline'} onClick={() => setFrom(b)}>{b.toUpperCase()}</Button>
        ))}
      </div>
      <Textarea value={output || (result.ok ? '' : result.error)} readOnly className="min-h-[200px]" />
      <div className="mt-3 grid gap-2 lg:grid-cols-2">
        <div className="mono-box p-3 text-sm">ASCII/UTF-8 Hex: {toHex(value)}</div>
        <div className="mono-box p-3 text-sm">Binary bytes: {toBinary(value)}</div>
      </div>
      <div className="mt-2">
        <Button size="sm" variant="outline" onClick={() => {
          const r = fromHex(value)
          if (r.ok) setValue(r.output)
        }}>Interpret hex as text</Button>
      </div>
    </ToolShell>
  )
}

export function UnicodeConverterTool() {
  const [input, setInput] = useState('DevToolbox X 🚀')
  const points = useMemo(() => inspectUtf8(input).codePoints, [input])
  const output = points.map((p) => `${p.char}  ${p.code}  ${p.utf8}`).join('\n')
  return (
    <ToolShell toolId="unicode-converter" output={output} status="success">
      <Input value={input} onChange={(e) => setInput(e.target.value)} className="mb-3" />
      <div className="mono-box max-h-[480px] overflow-auto p-3">
        {points.map((p, i) => (
          <div key={i} className="grid grid-cols-3 gap-2 border-b border-border/50 py-1 text-sm">
            <span>{p.char}</span><span>{p.code}</span><span>{p.utf8}</span>
          </div>
        ))}
      </div>
    </ToolShell>
  )
}

export function JwtDecoderTool() {
  const [input, setInput] = useState('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSBMb3ZlbGFjZSIsImlhdCI6MTUxNjIzOTAyMn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c')
  const result = useMemo(() => decodeJwt(input), [input])
  const output = result.ok ? JSON.stringify({ header: result.header, payload: result.payload, signature: result.signature }, null, 2) : ''
  return (
    <ToolShell toolId="jwt-decoder" output={output} status={result.ok ? 'success' : 'error'} statusText={result.ok ? 'Decoded' : result.error}>
      <Badge variant="warning" className="mb-3">Decoding does not verify the JWT signature</Badge>
      <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="mb-3 min-h-[120px]" />
      {result.ok ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="mono-box p-3"><div className="mb-2 text-xs text-muted-foreground">Header</div><pre className="whitespace-pre-wrap text-sm">{JSON.stringify(result.header, null, 2)}</pre></div>
          <div className="mono-box p-3"><div className="mb-2 text-xs text-muted-foreground">Payload</div><pre className="whitespace-pre-wrap text-sm">{JSON.stringify(result.payload, null, 2)}</pre></div>
          <div className="mono-box p-3 lg:col-span-2"><div className="mb-2 text-xs text-muted-foreground">Signature (unverified)</div><pre className="break-all text-sm">{result.signature}</pre></div>
        </div>
      ) : (
        <div className="text-sm text-destructive">{result.error}</div>
      )}
    </ToolShell>
  )
}

export function Utf8InspectorTool() {
  const [input, setInput] = useState('DevToolbox X 🚀')
  const points = useMemo(() => inspectUtf8(input).codePoints, [input])
  const output = points.map((p) => `${p.char}  ${p.code}  ${p.utf8}`).join('\n')
  return (
    <ToolShell toolId="utf8-inspector" output={output} status="success">
      <Input value={input} onChange={(e) => setInput(e.target.value)} className="mb-3" />
      <div className="mono-box max-h-[480px] overflow-auto p-3">
        {points.map((p, i) => (
          <div key={i} className="grid grid-cols-3 gap-2 border-b border-border/50 py-1 text-sm">
            <span>{p.char}</span><span>{p.code}</span><span>{p.utf8}</span>
          </div>
        ))}
      </div>
    </ToolShell>
  )
}
