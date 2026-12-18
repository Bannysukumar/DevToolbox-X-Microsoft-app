import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Badge } from '@/components/ui/Badge'
import { useAppStore } from '@/stores/appStore'
import {
  analyzePasswordStrength,
  generatePassword,
  generateRandomString,
  generateUuid,
  hashText,
  hmacText,
  inspectPem,
  isValidUuid,
  validateHmac,
  type HashAlgo
} from '@/utils/cryptoTools'

export function HashGeneratorTool() {
  const [input, setInput] = useState('DevToolbox X')
  const [algo, setAlgo] = useState<HashAlgo>('SHA-256')
  const record = useAppStore((s) => s.recordOperation)
  const output = useMemo(() => hashText(input, algo), [input, algo])
  return (
    <ToolShell toolId="hash-generator" output={output} status="success" onReset={() => setInput('')}>
      {(algo === 'MD5' || algo === 'SHA-1') && (
        <Badge variant="warning" className="mb-3">
          {algo} is obsolete / unsuitable for security-sensitive use
        </Badge>
      )}
      <div className="mb-3 flex flex-wrap gap-2">
        {(['SHA-256', 'SHA-384', 'SHA-512', 'SHA-1', 'MD5'] as HashAlgo[]).map((a) => (
          <Button key={a} size="sm" variant={algo === a ? 'default' : 'outline'} onClick={() => { setAlgo(a); record() }}>{a}</Button>
        ))}
      </div>
      <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="mb-3 min-h-[160px]" />
      <div className="mono-box break-all p-3 text-sm">{output}</div>
    </ToolShell>
  )
}

export function HmacTool() {
  const [input, setInput] = useState('payload')
  const [secret, setSecret] = useState('secret')
  const [expected, setExpected] = useState('')
  const [algo, setAlgo] = useState<HashAlgo>('SHA-256')
  const mac = useMemo(() => hmacText(input, secret, algo), [input, secret, algo])
  const valid = expected ? validateHmac(input, secret, expected, algo) : null
  return (
    <ToolShell toolId="hmac-generator" output={mac} status={valid === false ? 'error' : 'success'} statusText={valid == null ? 'Generated' : valid ? 'HMAC matches' : 'HMAC mismatch'}>
      <div className="mb-3 grid gap-2 lg:grid-cols-2">
        <Input value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="Secret key" />
        <Input value={expected} onChange={(e) => setExpected(e.target.value)} placeholder="Expected HMAC (optional validate)" />
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        {(['SHA-256', 'SHA-384', 'SHA-512', 'SHA-1', 'MD5'] as HashAlgo[]).map((a) => (
          <Button key={a} size="sm" variant={algo === a ? 'default' : 'outline'} onClick={() => setAlgo(a)}>{a}</Button>
        ))}
      </div>
      <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="mb-3 min-h-[140px]" />
      <div className="mono-box break-all p-3 text-sm">{mac}</div>
    </ToolShell>
  )
}

export function PasswordGeneratorTool() {
  const [length, setLength] = useState(20)
  const [symbols, setSymbols] = useState(true)
  const [password, setPassword] = useState(() => generatePassword({ length: 20, symbols: true }))
  const record = useAppStore((s) => s.recordOperation)
  return (
    <ToolShell toolId="password-generator" output={password} status="success">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <label className="text-sm">Length <Input type="number" value={length} onChange={(e) => setLength(Number(e.target.value))} className="ml-2 w-24" /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={symbols} onChange={(e) => setSymbols(e.target.checked)} /> Symbols</label>
        <Button size="sm" onClick={() => { setPassword(generatePassword({ length, symbols })); record() }}>Generate</Button>
        <Button size="sm" variant="secondary" onClick={() => { setPassword(generateRandomString(length)); record() }}>Random Hex</Button>
      </div>
      <div className="mono-box break-all p-4 font-mono text-lg">{password}</div>
    </ToolShell>
  )
}

export function UuidTool() {
  const [count, setCount] = useState(5)
  const [list, setList] = useState(() => Array.from({ length: 5 }, () => generateUuid()))
  const [check, setCheck] = useState('')
  const record = useAppStore((s) => s.recordOperation)
  const output = list.join('\n')
  return (
    <ToolShell toolId="uuid-generator" output={output} status="success">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Input type="number" value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-24" />
        <Button size="sm" onClick={() => { setList(Array.from({ length: Math.min(Math.max(count, 1), 100) }, () => generateUuid())); record() }}>Generate UUID v4</Button>
      </div>
      <Textarea value={output} readOnly className="mb-3 min-h-[180px]" />
      <div className="flex items-center gap-2">
        <Input value={check} onChange={(e) => setCheck(e.target.value)} placeholder="Validate UUID…" />
        <Badge variant={check ? (isValidUuid(check) ? 'success' : 'destructive') : 'muted'}>
          {check ? (isValidUuid(check) ? 'Valid' : 'Invalid') : 'Validator'}
        </Badge>
      </div>
    </ToolShell>
  )
}

export function PasswordStrengthTool() {
  const [password, setPassword] = useState('')
  const result = useMemo(() => analyzePasswordStrength(password), [password])
  return (
    <ToolShell toolId="password-strength" output={`${result.label} (${result.score}/5)`} status={password ? 'success' : 'idle'}>
      <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Type a password (analyzed locally only)" className="mb-3" />
      <div className="mb-2 h-2 overflow-hidden rounded bg-muted">
        <div className="h-full bg-primary transition-all" style={{ width: `${(result.score / 5) * 100}%` }} />
      </div>
      <div className="text-sm font-medium">{result.label}</div>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        {result.suggestions.map((s) => <li key={s}>{s}</li>)}
      </ul>
    </ToolShell>
  )
}

export function PemInspectorTool() {
  const [input, setInput] = useState('-----BEGIN CERTIFICATE-----\nMIIB...\n-----END CERTIFICATE-----')
  const result = useMemo(() => inspectPem(input), [input])
  return (
    <ToolShell toolId="pem-inspector" output={result.ok ? result.info : result.error} status={result.ok ? 'success' : 'error'} statusText={result.ok ? result.type : result.error}>
      <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[280px]" />
      <div className="mt-3 text-sm">{result.ok ? result.info : result.error}</div>
    </ToolShell>
  )
}
