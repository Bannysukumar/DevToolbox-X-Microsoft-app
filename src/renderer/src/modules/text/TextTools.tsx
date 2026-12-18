import { useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { useAppStore } from '@/stores/appStore'
import {
  convertCase,
  countText,
  findReplace,
  generateLorem,
  testRegex,
  textDiff,
  type CaseStyle
} from '@/utils/textTools'
import { formatHtml, formatSql, minifyCss, minifyJs } from '@/utils/formatTools'

const REGEX_LIBRARY = [
  { name: 'Email', pattern: '[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}', flags: 'i' },
  { name: 'URL', pattern: 'https?:\\/\\/[^\\s]+', flags: 'i' },
  { name: 'UUID', pattern: '[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}', flags: 'i' },
  { name: 'IPv4', pattern: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b', flags: '' }
]

export function TextDiffTool() {
  const [left, setLeft] = useState('line one\nline two')
  const [right, setRight] = useState('line one\nline 2\nline three')
  const parts = useMemo(() => textDiff(left, right, 'lines'), [left, right])
  const output = parts.map((p) => `${p.added ? '+' : p.removed ? '-' : ' '} ${p.value}`).join('')
  return (
    <ToolShell toolId="text-diff" output={output} status="success">
      <div className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Textarea value={left} onChange={(e) => setLeft(e.target.value)} className="min-h-[220px]" />
        <Textarea value={right} onChange={(e) => setRight(e.target.value)} className="min-h-[220px]" />
      </div>
      <div className="mono-box max-h-[360px] overflow-auto p-3 text-sm">
        {parts.map((p, i) => (
          <span key={i} className={p.added ? 'bg-[hsl(var(--success))]/20' : p.removed ? 'bg-destructive/20' : ''}>{p.value}</span>
        ))}
      </div>
    </ToolShell>
  )
}

export function WordCounterTool() {
  const [input, setInput] = useState('')
  const stats = useMemo(() => countText(input), [input])
  const output = JSON.stringify(stats, null, 2)
  return (
    <ToolShell toolId="word-counter" output={output} status="success">
      <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="mb-3 min-h-[240px]" placeholder="Type or paste text…" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {Object.entries(stats).map(([k, v]) => (
          <div key={k} className="surface-card p-3 text-center">
            <div className="text-2xl font-semibold">{v}</div>
            <div className="text-xs capitalize text-muted-foreground">{k}</div>
          </div>
        ))}
      </div>
    </ToolShell>
  )
}

export function CaseConverterTool() {
  const [input, setInput] = useState('hello world example')
  const [style, setStyle] = useState<CaseStyle>('camel')
  const output = convertCase(input, style)
  return (
    <ToolShell toolId="case-converter" output={output} status="success">
      <div className="mb-3 flex flex-wrap gap-2">
        {(['upper','lower','title','sentence','camel','pascal','snake','kebab','constant'] as CaseStyle[]).map((s) => (
          <Button key={s} size="sm" variant={style === s ? 'default' : 'outline'} onClick={() => setStyle(s)}>{s}</Button>
        ))}
      </div>
      <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="mb-3 min-h-[140px]" />
      <div className="mono-box p-3 text-sm">{output}</div>
    </ToolShell>
  )
}

export function FindReplaceTool() {
  const [input, setInput] = useState('foo bar foo')
  const [find, setFind] = useState('foo')
  const [replace, setReplace] = useState('baz')
  const [useRegex, setUseRegex] = useState(false)
  const result = useMemo(() => findReplace(input, find, replace, useRegex), [input, find, replace, useRegex])
  return (
    <ToolShell toolId="find-replace" output={result.ok ? result.output : ''} status={result.ok ? 'success' : 'error'} statusText={result.ok ? `${result.count} replacement(s)` : result.error}>
      <div className="mb-3 grid gap-2 lg:grid-cols-3">
        <Input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find" />
        <Input value={replace} onChange={(e) => setReplace(e.target.value)} placeholder="Replace" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={useRegex} onChange={(e) => setUseRegex(e.target.checked)} /> Use regex</label>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[220px]" />
        <Textarea value={result.ok ? result.output : result.error} readOnly className="min-h-[220px]" />
      </div>
    </ToolShell>
  )
}

export function RegexTesterTool() {
  const [pattern, setPattern] = useState('\\w+')
  const [flags, setFlags] = useState('g')
  const [text, setText] = useState('Hello DevToolbox X 123')
  const result = useMemo(() => testRegex(pattern, flags, text), [pattern, flags, text])
  const output = result.ok ? JSON.stringify(result.matches, null, 2) : result.error
  return (
    <ToolShell toolId="regex-tester" output={output} status={result.ok ? 'success' : 'error'} statusText={result.ok ? `${result.count} match(es)` : result.error}>
      <div className="mb-3 flex flex-wrap gap-2">
        <Input value={pattern} onChange={(e) => setPattern(e.target.value)} className="min-w-[240px] flex-1 font-mono" placeholder="Pattern" />
        <Input value={flags} onChange={(e) => setFlags(e.target.value)} className="w-24 font-mono" placeholder="Flags" />
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        {REGEX_LIBRARY.map((item) => (
          <Button key={item.name} size="sm" variant="outline" onClick={() => { setPattern(item.pattern); setFlags(item.flags) }}>{item.name}</Button>
        ))}
      </div>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} className="mb-3 min-h-[160px]" />
      <div className="mono-box max-h-[280px] overflow-auto p-3 text-sm">
        {!result.ok && <div className="text-destructive">{result.error}</div>}
        {result.ok && result.matches.map((m, i) => (
          <div key={i} className="border-b border-border/40 py-1">
            <span className="text-primary">#{i + 1}</span> @ {m.index}: <code>{m.match}</code>
            {m.groups.length > 0 && <span className="text-muted-foreground"> groups=[{m.groups.join(', ')}]</span>}
          </div>
        ))}
      </div>
    </ToolShell>
  )
}

export function MarkdownTool() {
  const [input, setInput] = useState('# DevToolbox X\n\nWrite **Markdown** here.')
  return (
    <ToolShell toolId="markdown-preview" output={input} status="success">
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[420px]" />
        <div className="surface-card prose prose-invert max-w-none overflow-auto p-4 text-sm">
          <ReactMarkdown>{input}</ReactMarkdown>
        </div>
      </div>
    </ToolShell>
  )
}

export function LoremTool() {
  const [count, setCount] = useState(3)
  const [output, setOutput] = useState(() => generateLorem(3))
  const record = useAppStore((s) => s.recordOperation)
  return (
    <ToolShell toolId="lorem-ipsum" output={output} status="success">
      <div className="mb-3 flex items-center gap-2">
        <Input type="number" value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-24" />
        <Button size="sm" onClick={() => { setOutput(generateLorem(count)); record() }}>Generate</Button>
      </div>
      <Textarea value={output} readOnly className="min-h-[320px]" />
    </ToolShell>
  )
}

export function CodeFormatterTool() {
  const [input, setInput] = useState('select * from users where id=1')
  const [mode, setMode] = useState<'sql' | 'html' | 'css' | 'js'>('sql')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useAppStore((s) => s.recordOperation)
  const run = () => {
    try {
      if (mode === 'sql') {
        const r = formatSql(input)
        if (!r.ok) { setError(r.error); setOutput(''); return }
        setOutput(r.output)
      } else if (mode === 'html') setOutput(formatHtml(input))
      else if (mode === 'css') setOutput(minifyCss(input))
      else setOutput(minifyJs(input))
      setError('')
      record()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Format failed')
    }
  }
  return (
    <ToolShell toolId="code-formatter" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      <div className="mb-3 flex flex-wrap gap-2">
        {(['sql', 'html', 'css', 'js'] as const).map((m) => (
          <Button key={m} size="sm" variant={mode === m ? 'default' : 'outline'} onClick={() => setMode(m)}>{m.toUpperCase()}</Button>
        ))}
        <Button size="sm" onClick={run}>Format / Minify</Button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[280px]" />
        <Textarea value={output || error} readOnly className="min-h-[280px]" />
      </div>
    </ToolShell>
  )
}
