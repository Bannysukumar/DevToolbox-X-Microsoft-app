import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { SplitEditor } from '@/components/tools/SplitEditor'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { useAppStore } from '@/stores/appStore'
import {
  csvToJson,
  diffJson,
  formatJson,
  jsonToCsv,
  minifyJson,
  validateJson
} from '@/utils/jsonTools'
import { formatXml, minifyXml, formatYaml, yamlToJson, jsonToYaml } from '@/utils/formatTools'

export function JsonFormatterTool() {
  const [input, setInput] = useState('{\n  "hello": "world",\n  "n": 1\n}')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useAppStore((s) => s.recordOperation)

  const run = (mode: 'pretty' | 'minify' | 'validate') => {
    if (mode === 'validate') {
      const result = validateJson(input)
      if (!result.valid) {
        setError([result.error, result.line ? `Line ${result.line}` : null, result.column ? `Col ${result.column}` : null].filter(Boolean).join(' · '))
        setOutput('')
        return
      }
      setError('')
      setOutput('Valid JSON')
      record()
      return
    }
    const result = mode === 'pretty' ? formatJson(input) : minifyJson(input)
    if (!result.ok) {
      setError(result.error)
      setOutput('')
      return
    }
    setError('')
    setOutput(result.output)
    record()
  }

  return (
    <ToolShell toolId="json-formatter" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error || undefined} onReset={() => { setInput(''); setOutput(''); setError('') }}>
      <div className="mb-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => run('pretty')}>Pretty Print</Button>
        <Button size="sm" variant="secondary" onClick={() => run('minify')}>Minify</Button>
        <Button size="sm" variant="outline" onClick={() => run('validate')}>Validate</Button>
      </div>
      <SplitEditor input={input} output={output} onInputChange={setInput} error={error} />
    </ToolShell>
  )
}

export function JsonValidatorTool() {
  const [input, setInput] = useState('')
  const result = useMemo(() => validateJson(input || '{}'), [input])
  return (
    <ToolShell toolId="json-validator" output={result.valid ? 'Valid JSON' : result.error} status={input ? (result.valid ? 'success' : 'error') : 'idle'} statusText={result.valid ? 'Valid' : result.error}>
      <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[360px]" placeholder="Paste JSON to validate…" />
      {input && !result.valid && (
        <div className="mt-3 text-sm text-destructive">
          {result.error}
          {result.line != null && ` (line ${result.line}, column ${result.column})`}
        </div>
      )}
    </ToolShell>
  )
}

export function JsonToCsvTool() {
  return <JsonCsvTools mode="json-to-csv" />
}

export function CsvToJsonTool() {
  return <JsonCsvTools mode="csv-to-json" />
}

export function JsonCsvTools({ mode }: { mode: 'json-to-csv' | 'csv-to-json' }) {
  const [input, setInput] = useState(mode === 'json-to-csv' ? '[{"name":"Ada","role":"Engineer"}]' : 'name,role\nAda,Engineer')
  const [delimiter, setDelimiter] = useState(',')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useAppStore((s) => s.recordOperation)

  const convert = () => {
    const result = mode === 'json-to-csv' ? jsonToCsv(input, delimiter) : csvToJson(input, true)
    if (!result.ok) {
      setError(result.error)
      setOutput('')
      return
    }
    setError('')
    setOutput(result.output)
    record()
  }

  return (
    <ToolShell toolId={mode} output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error} onReset={() => { setOutput(''); setError('') }}>
      {mode === 'json-to-csv' && (
        <div className="mb-3 flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Delimiter</span>
          <Input value={delimiter} onChange={(e) => setDelimiter(e.target.value || ',')} className="w-20" />
        </div>
      )}
      <div className="mb-3"><Button size="sm" onClick={convert}>Convert</Button></div>
      <SplitEditor input={input} output={output} onInputChange={setInput} error={error} />
    </ToolShell>
  )
}

export function JsonTreeTool() {
  const [input, setInput] = useState('{"user":{"name":"Ada","tags":["dev","math"]},"active":true}')
  const [query, setQuery] = useState('')
  const parsed = useMemo(() => validateJson(input), [input])

  return (
    <ToolShell toolId="json-tree" output={parsed.valid ? JSON.stringify(parsed.parsed, null, 2) : ''} status={parsed.valid ? 'success' : 'error'} statusText={parsed.valid ? 'Parsed' : parsed.error}>
      <div className="mb-3 grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[280px]" />
        <div className="space-y-3">
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search keys…" />
          <div className="mono-box max-h-[420px] overflow-auto p-3">
            {parsed.valid ? <JsonNode data={parsed.parsed} query={query.toLowerCase()} path="" /> : <div className="text-destructive">{parsed.error}</div>}
          </div>
        </div>
      </div>
    </ToolShell>
  )
}

function JsonNode({ data, query, path }: { data: unknown; query: string; path: string }) {
  const [open, setOpen] = useState(true)
  if (typeof data !== 'object' || data === null) {
    const label = `${path || 'value'}`
    if (query && !label.toLowerCase().includes(query) && !String(data).toLowerCase().includes(query)) return null
    return <div className="py-0.5"><span className="text-primary">{label}</span>: <span className="text-foreground">{JSON.stringify(data)}</span></div>
  }
  const entries = Object.entries(data as Record<string, unknown>)
  return (
    <div>
      <button className="text-left text-muted-foreground hover:text-foreground" onClick={() => setOpen((v) => !v)}>
        {open ? '▼' : '▶'} {path || 'root'} {Array.isArray(data) ? `[${entries.length}]` : `{${entries.length}}`}
      </button>
      {open && (
        <div className="ml-4 border-l border-border/70 pl-3">
          {entries.map(([k, v]) => (
            <JsonNode key={`${path}.${k}`} data={v} query={query} path={path ? `${path}.${k}` : k} />
          ))}
        </div>
      )}
    </div>
  )
}

export function XmlFormatterTool() {
  const [input, setInput] = useState('<root><item id="1">Ada</item></root>')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useAppStore((s) => s.recordOperation)
  const run = (minify = false) => {
    const result = minify ? minifyXml(input) : formatXml(input)
    if (!result.ok) { setError(result.error); setOutput(''); return }
    setError(''); setOutput(result.output); record()
  }
  return (
    <ToolShell toolId="xml-formatter" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      <div className="mb-3 flex gap-2">
        <Button size="sm" onClick={() => run(false)}>Format</Button>
        <Button size="sm" variant="secondary" onClick={() => run(true)}>Minify</Button>
      </div>
      <SplitEditor input={input} output={output} onInputChange={setInput} error={error} />
    </ToolShell>
  )
}

export function YamlFormatterTool() {
  const [input, setInput] = useState('name: Ada\nrole: Engineer')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useAppStore((s) => s.recordOperation)
  const run = (mode: 'format' | 'toJson' | 'fromJson') => {
    const result = mode === 'format' ? formatYaml(input) : mode === 'toJson' ? yamlToJson(input) : jsonToYaml(input)
    if (!result.ok) { setError(result.error); setOutput(''); return }
    setError(''); setOutput(result.output); record()
  }
  return (
    <ToolShell toolId="yaml-formatter" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      <div className="mb-3 flex gap-2">
        <Button size="sm" onClick={() => run('format')}>Format YAML</Button>
        <Button size="sm" variant="secondary" onClick={() => run('toJson')}>YAML → JSON</Button>
        <Button size="sm" variant="outline" onClick={() => run('fromJson')}>JSON → YAML</Button>
      </div>
      <SplitEditor input={input} output={output} onInputChange={setInput} error={error} />
    </ToolShell>
  )
}

export function JsonDiffTool() {
  const [left, setLeft] = useState('{"a":1,"b":2}')
  const [right, setRight] = useState('{"a":1,"b":3,"c":4}')
  const result = useMemo(() => diffJson(left, right), [left, right])
  const output = result.ok ? JSON.stringify(result.changes, null, 2) : ''
  return (
    <ToolShell toolId="json-diff" output={output} status={result.ok ? 'success' : 'error'} statusText={result.ok ? `${result.changes.length} change(s)` : result.error}>
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-2">
        <Textarea value={left} onChange={(e) => setLeft(e.target.value)} className="min-h-[280px]" />
        <Textarea value={right} onChange={(e) => setRight(e.target.value)} className="min-h-[280px]" />
      </div>
      <div className="mono-box mt-3 max-h-64 overflow-auto p-3">
        {!result.ok && <div className="text-destructive">{result.error}</div>}
        {result.ok && result.changes.length === 0 && <div className="text-muted-foreground">No differences</div>}
        {result.ok && result.changes.map((c, i) => (
          <div key={i} className="py-1 text-sm">
            <span className={c.type === 'added' ? 'text-[hsl(var(--success))]' : c.type === 'removed' ? 'text-destructive' : 'text-[hsl(var(--warning))]'}>
              [{c.type}]
            </span>{' '}
            <span className="text-primary">{c.path}</span>
            {c.before !== undefined && <> before={JSON.stringify(c.before)}</>}
            {c.after !== undefined && <> after={JSON.stringify(c.after)}</>}
          </div>
        ))}
      </div>
    </ToolShell>
  )
}
