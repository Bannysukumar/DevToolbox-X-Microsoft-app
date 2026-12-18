import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Badge } from '@/components/ui/Badge'
import { useAppStore } from '@/stores/appStore'

const GITIGNORE_PRESETS: Record<string, string> = {
  Node: 'node_modules/\ndist/\n.env\n*.log\ncoverage/\n',
  Python: '__pycache__/\n*.py[cod]\n.venv/\n.env\n.pytest_cache/\n',
  Rust: '/target/\nCargo.lock\n**/*.rs.bk\n',
  Go: 'bin/\n*.exe\n*.test\nvendor/\n',
  Electron: 'node_modules/\ndist/\ndist-electron/\nrelease/\n.env\n*.log\n'
}

export function GitCommandTool() {
  const [action, setAction] = useState('status')
  const [branch, setBranch] = useState('feature/awesome')
  const [message, setMessage] = useState('feat: add tool')
  const command = useMemo(() => {
    switch (action) {
      case 'status': return 'git status'
      case 'pull': return 'git pull origin main'
      case 'commit': return `git add .\ngit commit -m "${message}"`
      case 'branch': return `git checkout -b ${branch}`
      case 'log': return 'git log --oneline -n 20'
      case 'stash': return 'git stash push -m "wip"'
      default: return 'git status'
    }
  }, [action, branch, message])

  return (
    <ToolShell toolId="git-commands" output={command} status="success">
      <Badge variant="muted" className="mb-3">Commands are previewed only — not executed automatically</Badge>
      <div className="mb-3 flex flex-wrap gap-2">
        {['status', 'pull', 'commit', 'branch', 'log', 'stash'].map((a) => (
          <Button key={a} size="sm" variant={action === a ? 'default' : 'outline'} onClick={() => setAction(a)}>{a}</Button>
        ))}
      </div>
      {action === 'commit' && <Input value={message} onChange={(e) => setMessage(e.target.value)} className="mb-3" />}
      {action === 'branch' && <Input value={branch} onChange={(e) => setBranch(e.target.value)} className="mb-3" />}
      <Textarea value={command} readOnly className="min-h-[160px]" />
    </ToolShell>
  )
}

export function GitignoreTool() {
  const [preset, setPreset] = useState('Node')
  const [extra, setExtra] = useState('')
  const output = `${GITIGNORE_PRESETS[preset] || ''}${extra ? `\n${extra}\n` : ''}`
  return (
    <ToolShell toolId="gitignore" output={output} status="success">
      <div className="mb-3 flex flex-wrap gap-2">
        {Object.keys(GITIGNORE_PRESETS).map((p) => (
          <Button key={p} size="sm" variant={preset === p ? 'default' : 'outline'} onClick={() => setPreset(p)}>{p}</Button>
        ))}
      </div>
      <Textarea value={extra} onChange={(e) => setExtra(e.target.value)} className="mb-3 min-h-[100px]" placeholder="Extra ignore rules…" />
      <Textarea value={output} readOnly className="min-h-[220px]" />
    </ToolShell>
  )
}

export function CommitHelperTool() {
  const [type, setType] = useState('feat')
  const [scope, setScope] = useState('api')
  const [subject, setSubject] = useState('add request timeout handling')
  const [body, setBody] = useState('')
  const output = `${type}${scope ? `(${scope})` : ''}: ${subject}${body ? `\n\n${body}` : ''}`
  return (
    <ToolShell toolId="commit-helper" output={output} status="success">
      <div className="mb-3 grid gap-2 md:grid-cols-3">
        <Input value={type} onChange={(e) => setType(e.target.value)} placeholder="type" />
        <Input value={scope} onChange={(e) => setScope(e.target.value)} placeholder="scope" />
        <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="subject" />
      </div>
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} className="mb-3 min-h-[100px]" placeholder="Optional body" />
      <Textarea value={output} readOnly className="min-h-[140px]" />
    </ToolShell>
  )
}

export function BranchNameTool() {
  const [type, setType] = useState('feature')
  const [ticket, setTicket] = useState('DX-42')
  const [title, setTitle] = useState('Improve JSON formatter')
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const output = `${type}/${ticket ? `${ticket}-` : ''}${slug}`
  return (
    <ToolShell toolId="branch-name" output={output} status="success">
      <div className="mb-3 grid gap-2 md:grid-cols-3">
        <Input value={type} onChange={(e) => setType(e.target.value)} />
        <Input value={ticket} onChange={(e) => setTicket(e.target.value)} />
        <Input value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="mono-box p-3 text-sm">{output}</div>
    </ToolShell>
  )
}

export function SemverTool() {
  const [version, setVersion] = useState('1.2.3')
  const bump = (part: 'major' | 'minor' | 'patch') => {
    const [a, b, c] = version.split('.').map((n) => Number(n) || 0)
    if (part === 'major') setVersion(`${a + 1}.0.0`)
    if (part === 'minor') setVersion(`${a}.${b + 1}.0`)
    if (part === 'patch') setVersion(`${a}.${b}.${c + 1}`)
  }
  return (
    <ToolShell toolId="semver" output={version} status="success">
      <div className="mb-3 flex flex-wrap gap-2">
        <Input value={version} onChange={(e) => setVersion(e.target.value)} className="w-40" />
        <Button size="sm" onClick={() => bump('major')}>Major</Button>
        <Button size="sm" variant="secondary" onClick={() => bump('minor')}>Minor</Button>
        <Button size="sm" variant="outline" onClick={() => bump('patch')}>Patch</Button>
      </div>
      <div className="mono-box p-4 text-2xl font-semibold">{version}</div>
    </ToolShell>
  )
}

export function PackageViewerTool() {
  const [content, setContent] = useState('{\n  "name": "demo",\n  "version": "1.0.0",\n  "dependencies": {}\n}')
  const [error, setError] = useState('')
  const [summary, setSummary] = useState('')
  const open = async () => {
    if (!window.electronAPI) return
    const result = await window.electronAPI.openFileDialog([{ name: 'package.json', extensions: ['json'] }])
    if (result.canceled || !result.content) return
    setContent(result.content)
  }
  const analyze = () => {
    try {
      const pkg = JSON.parse(content)
      setError('')
      setSummary(JSON.stringify({
        name: pkg.name,
        version: pkg.version,
        scripts: Object.keys(pkg.scripts || {}),
        dependencies: Object.keys(pkg.dependencies || {}),
        devDependencies: Object.keys(pkg.devDependencies || {})
      }, null, 2))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid JSON')
      setSummary('')
    }
  }
  return (
    <ToolShell toolId="package-viewer" output={summary || content} status={error ? 'error' : summary ? 'success' : 'idle'} statusText={error}>
      <div className="mb-3 flex gap-2">
        <Button size="sm" onClick={open}>Open package.json</Button>
        <Button size="sm" variant="secondary" onClick={analyze}>Analyze</Button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={content} onChange={(e) => setContent(e.target.value)} className="min-h-[280px]" />
        <Textarea value={summary || error} readOnly className="min-h-[280px]" />
      </div>
    </ToolShell>
  )
}

export function EnvInspectorTool() {
  const [content, setContent] = useState('API_URL=https://api.example.com\nDEBUG=true\nSECRET=do-not-commit')
  const lines = content.split(/\r?\n/).filter(Boolean).map((line) => {
    if (line.trim().startsWith('#')) return { key: '#comment', value: line, sensitive: false }
    const idx = line.indexOf('=')
    if (idx === -1) return { key: line, value: '', sensitive: false }
    const key = line.slice(0, idx)
    const value = line.slice(idx + 1)
    const sensitive = /secret|token|password|key|private/i.test(key)
    return { key, value: sensitive ? '••••••••' : value, sensitive }
  })
  return (
    <ToolShell toolId="env-inspector" output={JSON.stringify(lines, null, 2)} status="success">
      <Badge variant="warning" className="mb-3">Sensitive-looking keys are masked in the summary</Badge>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={content} onChange={(e) => setContent(e.target.value)} className="min-h-[280px]" />
        <div className="space-y-2">
          {lines.map((l, i) => (
            <div key={i} className="surface-card p-3 text-sm">
              <div className="font-medium">{l.key} {l.sensitive && <Badge variant="warning">masked</Badge>}</div>
              <div className="font-mono text-muted-foreground">{l.value}</div>
            </div>
          ))}
        </div>
      </div>
    </ToolShell>
  )
}

export function GitInspectorTool() {
  const [cwd, setCwd] = useState('')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useAppStore((s) => s.recordOperation)

  const pick = async () => {
    if (!window.electronAPI) return
    const result = await window.electronAPI.openFileDialog([{ name: 'Any file in repo', extensions: ['*'] }])
    if (result.canceled || !result.filePaths[0]) return
    const path = result.filePaths[0].replace(/\\[^\\]+$/, '')
    setCwd(path)
  }

  const run = async (args: string[]) => {
    if (!window.electronAPI || !cwd) { setError('Select a repository path first'); return }
    const result = await window.electronAPI.gitExec(cwd, args, false)
    if (result.error) { setError(result.error); setOutput(result.stdout || result.stderr); return }
    setError('')
    setOutput(result.stdout || result.stderr)
    record()
  }

  return (
    <ToolShell toolId="git-inspector" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      <div className="mb-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={pick}>Pick file in repo</Button>
        <Button size="sm" variant="secondary" onClick={() => run(['status'])}>Status</Button>
        <Button size="sm" variant="outline" onClick={() => run(['log', '--oneline', '-n', '30'])}>Log</Button>
        <Button size="sm" variant="outline" onClick={() => run(['branch', '-vv'])}>Branches</Button>
        <Button size="sm" variant="outline" onClick={() => run(['remote', '-v'])}>Remotes</Button>
      </div>
      <div className="mb-2 text-xs text-muted-foreground">{cwd || 'No repository selected'}</div>
      <Textarea value={output || error} readOnly className="min-h-[320px]" />
    </ToolShell>
  )
}
