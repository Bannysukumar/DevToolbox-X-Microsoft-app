import { useState } from 'react'
import * as prettier from 'prettier/standalone'
import * as parserBabel from 'prettier/plugins/babel'
import * as parserEstree from 'prettier/plugins/estree'
import * as parserHtml from 'prettier/plugins/html'
import * as parserCss from 'prettier/plugins/postcss'
import * as parserMarkdown from 'prettier/plugins/markdown'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { useAppStore } from '@/stores/appStore'
import {
  aesTransform,
  convertTimestamp,
  decodeBase32,
  describeCron,
  encodeBase32,
  encodeJwt,
  flattenJson,
  hashBcrypt,
  hexToText,
  minifySvg,
  queryJsonPath,
  runJsonata,
  scanSecrets,
  selectCsvColumns,
  slugify,
  textToHex,
  transformLines,
  validateJsonSchema,
  verifyBcrypt,
  xmlToJson
} from '@/utils/extraTools'

function useRecord() {
  return useAppStore((s) => s.recordOperation)
}

function PairTool({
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

export function JsonPathTool() {
  return <PairTool toolId="json-path" action="Query" initialInput={'{\n  "user": { "name": "Ada", "tags": ["dev"] }\n}'} initialExtra="user.name" extraPlaceholder="Path, for example user.name" run={(input, extra) => queryJsonPath(input, extra)} />
}

export function JsonSchemaTool() {
  const [input, setInput] = useState('{\n  "name": "Ada"\n}')
  const [schema, setSchema] = useState('{\n  "type": "object",\n  "required": ["name"],\n  "properties": { "name": { "type": "string" } }\n}')
  const [output, setOutput] = useState('')
  const record = useRecord()
  const run = () => {
    try { setOutput(validateJsonSchema(input, schema)); record() } catch (e) { setOutput(e instanceof Error ? e.message : 'Invalid schema') }
  }
  return (
    <ToolShell toolId="json-schema" output={output} status={output === 'Valid' ? 'success' : output ? 'error' : 'idle'}>
      <div className="mb-3"><Button onClick={run}>Validate</Button></div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[180px]" />
        <Textarea value={schema} onChange={(e) => setSchema(e.target.value)} className="min-h-[180px]" />
      </div>
      <Textarea value={output} readOnly className="mt-3 min-h-[80px]" />
    </ToolShell>
  )
}

export function JsonataTool() {
  return <PairTool toolId="jsonata" action="Transform" initialInput={'{\n  "price": 12,\n  "qty": 3\n}'} initialExtra="price * qty" extraPlaceholder="JSONata expression" run={(input, extra) => runJsonata(input, extra)} />
}

export function JsonFlattenTool() {
  return <PairTool toolId="json-flatten" action="Flatten" initialInput={'{\n  "user": { "name": "Ada" }\n}'} run={(input) => flattenJson(input)} />
}

export function XmlToJsonTool() {
  return <PairTool toolId="xml-to-json" action="Convert" initialInput={'<user id="1"><name>Ada</name></user>'} run={(input) => xmlToJson(input)} />
}

export function CsvSelectTool() {
  return <PairTool toolId="csv-select" action="Select columns" initialInput={'name,role\nAda,dev\nLinus,ops'} initialExtra="name" extraPlaceholder="Columns, comma separated" run={(input, extra) => selectCsvColumns(input, extra)} />
}

export function BcryptTool() {
  const [password, setPassword] = useState('correct horse')
  const [hash, setHash] = useState('')
  const [output, setOutput] = useState('')
  const record = useRecord()
  return (
    <ToolShell toolId="bcrypt" output={output} status={output ? 'success' : 'idle'}>
      <Input value={password} onChange={(e) => setPassword(e.target.value)} className="mb-3" />
      <div className="mb-3 flex gap-2">
        <Button onClick={() => { void hashBcrypt(password, 10).then((next) => { setHash(next); setOutput(next); record() }) }}>Hash</Button>
        <Button variant="outline" onClick={() => { void verifyBcrypt(password, hash).then((next) => { setOutput(next); record() }) }}>Verify</Button>
      </div>
      <Textarea value={hash} onChange={(e) => setHash(e.target.value)} className="mb-3 min-h-[100px]" />
      <Textarea value={output} readOnly className="min-h-[80px]" />
    </ToolShell>
  )
}

export function AesCipherTool() {
  const [input, setInput] = useState('DevToolbox X')
  const [passphrase, setPassphrase] = useState('local-passphrase')
  const [output, setOutput] = useState('')
  const record = useRecord()
  const run = (mode: 'encrypt' | 'decrypt') => {
    try { setOutput(aesTransform(mode, input, passphrase)); record() } catch (e) { setOutput(e instanceof Error ? e.message : 'Failed') }
  }
  return (
    <ToolShell toolId="aes-cipher" output={output} status={output ? 'success' : 'idle'}>
      <Input value={passphrase} onChange={(e) => setPassphrase(e.target.value)} className="mb-3" />
      <div className="mb-3 flex gap-2">
        <Button onClick={() => run('encrypt')}>Encrypt</Button>
        <Button variant="outline" onClick={() => run('decrypt')}>Decrypt</Button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[220px]" />
        <Textarea value={output} readOnly className="min-h-[220px]" />
      </div>
    </ToolShell>
  )
}

export function JwtEncoderTool() {
  return <PairTool toolId="jwt-encoder" action="Sign" initialInput={'{\n  "sub": "ada",\n  "role": "dev"\n}'} initialExtra="local-secret" extraPlaceholder="HS256 secret" run={(input, extra) => encodeJwt(input, extra)} />
}

export function Base32Tool() {
  const [input, setInput] = useState('DevToolbox X')
  const [output, setOutput] = useState('')
  const record = useRecord()
  return (
    <ToolShell toolId="base32" output={output} status={output ? 'success' : 'idle'}>
      <div className="mb-3 flex gap-2">
        <Button onClick={() => { setOutput(encodeBase32(input)); record() }}>Encode</Button>
        <Button variant="outline" onClick={() => { setOutput(decodeBase32(input)); record() }}>Decode</Button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[220px]" />
        <Textarea value={output} readOnly className="min-h-[220px]" />
      </div>
    </ToolShell>
  )
}

export function PrettierTool() {
  const [input, setInput] = useState('const user={name:"Ada",n:1}')
  const [parser, setParser] = useState<'babel' | 'html' | 'css' | 'markdown'>('babel')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useRecord()
  const run = async () => {
    try {
      const plugins = parser === 'babel' ? [parserBabel, parserEstree] : parser === 'html' ? [parserHtml] : parser === 'css' ? [parserCss] : [parserMarkdown]
      setOutput(await prettier.format(input, { parser, plugins }))
      setError('')
      record()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Format failed')
      setOutput('')
    }
  }
  return (
    <ToolShell toolId="prettier-format" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error || undefined}>
      <div className="mb-3 flex flex-wrap gap-2">
        {(['babel', 'html', 'css', 'markdown'] as const).map((item) => (
          <Button key={item} size="sm" variant={parser === item ? 'default' : 'outline'} onClick={() => setParser(item)}>{item}</Button>
        ))}
        <Button size="sm" onClick={() => void run()}>Format</Button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[280px]" />
        <Textarea value={output || error} readOnly className="min-h-[280px]" />
      </div>
    </ToolShell>
  )
}

export function LineToolsTool() {
  return <PairTool toolId="line-tools" action="Sort" initialInput={'pear\napple\napple\nbanana'} run={(input) => transformLines(input, 'sort')} />
}

export function SlugifyTool() {
  return <PairTool toolId="slugify" action="Slugify" initialInput="DevToolbox X Tools" run={(input) => slugify(input)} />
}

export function UnixTimestampTool() {
  return <PairTool toolId="unix-timestamp" action="Convert" initialInput="1700000000" run={(input) => convertTimestamp(input)} />
}

export function CronParserTool() {
  return <PairTool toolId="cron-parser" action="Describe" initialInput="*/15 9 * * 1-5" run={(input) => describeCron(input)} />
}

export function HexTextTool() {
  return <PairTool toolId="hex-text" action="To hex" initialInput="DevToolbox X" run={(input) => textToHex(input)} />
}

export function SecretScanTool() {
  return <PairTool toolId="secret-scan" action="Scan" initialInput={'aws = "AKIAIOSFODNN7EXAMPLE"'} run={(input) => scanSecrets(input)} />
}

export function SvgMinifyTool() {
  return <PairTool toolId="svg-minify" action="Minify" initialInput={'<svg>\n  <!-- icon -->\n  <circle cx="4" cy="4" r="3" />\n</svg>'} run={(input) => minifySvg(input)} />
}

export function PingTool() {
  const [host, setHost] = useState('example.com')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useRecord()
  const run = async () => {
    const result = await window.electronAPI.pingHost(host)
    if (result.error) { setError(result.error); setOutput(''); return }
    setError('')
    setOutput(result.output)
    record()
  }
  return (
    <ToolShell toolId="ping-host" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error || undefined}>
      <div className="mb-3 flex gap-2">
        <Input value={host} onChange={(e) => setHost(e.target.value)} />
        <Button onClick={() => void run()}>Ping</Button>
      </div>
      <Textarea value={output || error} readOnly className="min-h-[240px]" />
    </ToolShell>
  )
}

export function HostsViewerTool() {
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const load = async () => {
    const result = await window.electronAPI.readHostsFile()
    if (result.error) { setError(result.error); setOutput(''); return }
    setError('')
    setOutput(result.content)
  }
  return (
    <ToolShell toolId="hosts-viewer" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error || undefined}>
      <div className="mb-3"><Button onClick={() => void load()}>Load hosts file</Button></div>
      <Textarea value={output || error} readOnly className="min-h-[280px]" />
    </ToolShell>
  )
}

export function decodeBase32ForTest(input: string) {
  return decodeBase32(input)
}

export function hexDecodeForTest(input: string) {
  return hexToText(input)
}
