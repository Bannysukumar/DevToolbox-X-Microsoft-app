import { useState } from 'react'
import JSZip from 'jszip'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { useAppStore } from '@/stores/appStore'
import {
  csvToMarkdown,
  csvToYaml,
  decodeBase64Url,
  describeCidr,
  encodeBase64Url,
  hashArgon2,
  hashPbkdf2,
  htmlToText,
  jsonToYaml,
  minifyXml,
  morseToText,
  punycodeHost,
  queryYamlPath,
  textToMorse,
  validateZodSchema,
  verifyArgon2,
  verifyJwt,
  yamlToJson
} from '@/utils/moreTools'
import { encodeJwt } from '@/utils/extraTools'

function useRecord() {
  return useAppStore((s) => s.recordOperation)
}

function ActionTool({
  toolId,
  action,
  initialInput,
  initialExtra,
  extraPlaceholder,
  run
}: {
  toolId: string
  action: string
  initialInput: string
  initialExtra?: string
  extraPlaceholder?: string
  run: (input: string, extra: string) => string | Promise<string>
}) {
  const [input, setInput] = useState(initialInput)
  const [extra, setExtra] = useState(initialExtra ?? '')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useRecord()
  const execute = async () => {
    try {
      setOutput(await run(input, extra))
      setError('')
      record()
    } catch (e) {
      setOutput('')
      setError(e instanceof Error ? e.message : 'Failed')
    }
  }
  return (
    <ToolShell toolId={toolId} output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error || undefined}>
      {initialExtra !== undefined && (
        <Input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder={extraPlaceholder} className="mb-3" />
      )}
      <div className="mb-3"><Button onClick={() => void execute()}>{action}</Button></div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[280px]" />
        <Textarea value={output || error} readOnly className="min-h-[280px]" />
      </div>
    </ToolShell>
  )
}

export function YamlPathTool() {
  return <ActionTool toolId="yaml-path" action="Query" initialInput={'user:\n  name: Ada\n  role: dev\n'} initialExtra="user.name" extraPlaceholder="Path, for example user.name" run={(input, extra) => queryYamlPath(input, extra)} />
}

export function JsonYamlTool() {
  const [input, setInput] = useState('{\n  "name": "Ada"\n}')
  const [output, setOutput] = useState('')
  const record = useRecord()
  return (
    <ToolShell toolId="json-yaml" output={output} status={output ? 'success' : 'idle'}>
      <div className="mb-3 flex gap-2">
        <Button onClick={() => { setOutput(jsonToYaml(input)); record() }}>JSON → YAML</Button>
        <Button variant="outline" onClick={() => { setOutput(yamlToJson(input)); record() }}>YAML → JSON</Button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[280px]" />
        <Textarea value={output} readOnly className="min-h-[280px]" />
      </div>
    </ToolShell>
  )
}

export function CsvYamlTool() {
  return <ActionTool toolId="csv-yaml" action="Convert" initialInput={'name,role\nAda,dev'} run={(input) => csvToYaml(input)} />
}

export function ZodSchemaTool() {
  const [input, setInput] = useState('{\n  "name": "Ada"\n}')
  const [schema, setSchema] = useState('name: string')
  const [output, setOutput] = useState('')
  const record = useRecord()
  const run = () => {
    try { setOutput(validateZodSchema(input, schema)); record() } catch (e) { setOutput(e instanceof Error ? e.message : 'Invalid') }
  }
  return (
    <ToolShell toolId="zod-schema" output={output} status={output === 'Valid' ? 'success' : output ? 'error' : 'idle'}>
      <div className="mb-3"><Button onClick={run}>Validate</Button></div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[180px]" />
        <Textarea value={schema} onChange={(e) => setSchema(e.target.value)} className="min-h-[180px]" />
      </div>
      <Textarea value={output} readOnly className="mt-3 min-h-[80px]" />
    </ToolShell>
  )
}

export function JwtVerifyTool() {
  const [token, setToken] = useState(() => encodeJwt('{"sub":"ada"}', 'local-secret'))
  const [secret, setSecret] = useState('local-secret')
  const [output, setOutput] = useState('')
  const record = useRecord()
  return (
    <ToolShell toolId="jwt-verify" output={output} status={output === 'Valid' ? 'success' : output ? 'error' : 'idle'}>
      <Input value={secret} onChange={(e) => setSecret(e.target.value)} className="mb-3" />
      <div className="mb-3"><Button onClick={() => { setOutput(verifyJwt(token, secret)); record() }}>Verify</Button></div>
      <Textarea value={token} onChange={(e) => setToken(e.target.value)} className="mb-3 min-h-[140px]" />
      <Textarea value={output} readOnly className="min-h-[80px]" />
    </ToolShell>
  )
}

export function Argon2Tool() {
  const [password, setPassword] = useState('correct horse')
  const [hash, setHash] = useState('')
  const [output, setOutput] = useState('')
  const record = useRecord()
  return (
    <ToolShell toolId="argon2" output={output} status={output ? 'success' : 'idle'}>
      <Input value={password} onChange={(e) => setPassword(e.target.value)} className="mb-3" />
      <div className="mb-3 flex gap-2">
        <Button onClick={() => { void hashArgon2(password).then((next) => { setHash(next); setOutput(next); record() }) }}>Hash</Button>
        <Button variant="outline" onClick={() => { void verifyArgon2(password, hash).then((next) => { setOutput(next); record() }) }}>Verify</Button>
      </div>
      <Textarea value={hash} onChange={(e) => setHash(e.target.value)} className="mb-3 min-h-[100px]" />
      <Textarea value={output} readOnly className="min-h-[80px]" />
    </ToolShell>
  )
}

export function Pbkdf2Tool() {
  return <ActionTool toolId="pbkdf2" action="Derive" initialInput="correct horse" initialExtra="local-salt" extraPlaceholder="Salt" run={(input, extra) => hashPbkdf2(input, extra)} />
}

export function CidrTool() {
  return <ActionTool toolId="cidr-calc" action="Calculate" initialInput="192.168.1.10/24" run={(input) => describeCidr(input)} />
}

export function MorseTool() {
  const [input, setInput] = useState('SOS')
  const [output, setOutput] = useState('')
  const record = useRecord()
  return (
    <ToolShell toolId="morse-code" output={output} status={output ? 'success' : 'idle'}>
      <div className="mb-3 flex gap-2">
        <Button onClick={() => { setOutput(textToMorse(input)); record() }}>Encode</Button>
        <Button variant="outline" onClick={() => { setOutput(morseToText(input)); record() }}>Decode</Button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[220px]" />
        <Textarea value={output} readOnly className="min-h-[220px]" />
      </div>
    </ToolShell>
  )
}

export function HtmlTextTool() {
  return <ActionTool toolId="html-to-text" action="Extract" initialInput="<p>Hello <b>Ada</b></p>" run={(input) => htmlToText(input)} />
}

export function XmlMinifyTool() {
  return <ActionTool toolId="xml-minify" action="Minify" initialInput={'<user>\n  <name>Ada</name>\n</user>'} run={(input) => minifyXml(input)} />
}

export function Base64UrlTool() {
  const [input, setInput] = useState('DevToolbox X')
  const [output, setOutput] = useState('')
  const record = useRecord()
  return (
    <ToolShell toolId="base64url" output={output} status={output ? 'success' : 'idle'}>
      <div className="mb-3 flex gap-2">
        <Button onClick={() => { setOutput(encodeBase64Url(input)); record() }}>Encode</Button>
        <Button variant="outline" onClick={() => { setOutput(decodeBase64Url(input)); record() }}>Decode</Button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[220px]" />
        <Textarea value={output} readOnly className="min-h-[220px]" />
      </div>
    </ToolShell>
  )
}

export function CsvMarkdownTool() {
  return <ActionTool toolId="csv-markdown" action="Convert" initialInput={'name,role\nAda,dev'} run={(input) => csvToMarkdown(input)} />
}

export function PunycodeTool() {
  return <ActionTool toolId="punycode" action="Convert" initialInput="münchen.example" run={(input) => punycodeHost(input)} />
}

export function TracerouteTool() {
  const [host, setHost] = useState('example.com')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useRecord()
  const run = async () => {
    const result = await window.electronAPI.tracerouteHost(host)
    if (result.error && !result.output) { setError(result.error); setOutput(''); return }
    setError(result.error ?? '')
    setOutput(result.output)
    record()
  }
  return (
    <ToolShell toolId="traceroute" output={output} status={error && !output ? 'error' : output ? 'success' : 'idle'} statusText={error || undefined}>
      <div className="mb-3 flex gap-2">
        <Input value={host} onChange={(e) => setHost(e.target.value)} />
        <Button onClick={() => void run()}>Trace</Button>
      </div>
      <Textarea value={output || error} readOnly className="min-h-[240px]" />
    </ToolShell>
  )
}

export function ImageBase64Tool() {
  const [output, setOutput] = useState('')
  const record = useRecord()
  return (
    <ToolShell toolId="image-base64" output={output} status={output ? 'success' : 'idle'}>
      <input
        type="file"
        accept="image/*"
        className="mb-3 block text-sm"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (!file) return
          const reader = new FileReader()
          reader.onload = () => {
            setOutput(String(reader.result ?? ''))
            record()
          }
          reader.readAsDataURL(file)
        }}
      />
      <Textarea value={output} readOnly className="min-h-[240px]" />
    </ToolShell>
  )
}

export function ZipListTool() {
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useRecord()
  return (
    <ToolShell toolId="zip-list" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error || undefined}>
      <input
        type="file"
        accept=".zip,application/zip"
        className="mb-3 block text-sm"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (!file) return
          void file.arrayBuffer().then(async (buffer) => {
            try {
              const zip = await JSZip.loadAsync(buffer)
              setOutput(Object.keys(zip.files).join('\n') || 'Empty archive')
              setError('')
              record()
            } catch (e) {
              setOutput('')
              setError(e instanceof Error ? e.message : 'Could not read ZIP')
            }
          })
        }}
      />
      <Textarea value={output || error} readOnly className="min-h-[240px]" />
    </ToolShell>
  )
}
