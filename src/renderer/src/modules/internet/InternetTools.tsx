import { useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Badge } from '@/components/ui/Badge'
import { useAppStore } from '@/stores/appStore'

export function SiteStatusTool() {
  const [url, setUrl] = useState('https://example.com')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const online = useAppStore((s) => s.online)
  const record = useAppStore((s) => s.recordOperation)
  const run = async () => {
    if (!window.electronAPI) return
    if (!online) { setError('Offline'); return }
    const result = await window.electronAPI.httpRequest({ method: 'GET', url, timeoutMs: 15000 })
    if (result.error && result.status === 0) { setError(result.error); setOutput(''); return }
    setError('')
    setOutput(JSON.stringify({ status: result.status, statusText: result.statusText, durationMs: result.durationMs, size: result.size }, null, 2))
    record()
  }
  return (
    <ToolShell toolId="site-status" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      {!online && <Badge variant="warning" className="mb-3">Offline</Badge>}
      <div className="mb-3 flex gap-2">
        <Input value={url} onChange={(e) => setUrl(e.target.value)} />
        <Button onClick={run}>Check</Button>
      </div>
      <Textarea value={output || error} readOnly className="min-h-[200px]" />
    </ToolShell>
  )
}

export function PackageInfoTool() {
  const [name, setName] = useState('react')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useAppStore((s) => s.recordOperation)
  const run = async () => {
    if (!window.electronAPI) return
    const result = await window.electronAPI.httpRequest({
      method: 'GET',
      url: `https://registry.npmjs.org/${encodeURIComponent(name)}`,
      timeoutMs: 15000
    })
    if (result.error && result.status === 0) { setError(result.error); setOutput(''); return }
    try {
      const pkg = JSON.parse(result.body)
      setOutput(JSON.stringify({
        name: pkg.name,
        description: pkg.description,
        latest: pkg['dist-tags']?.latest,
        license: pkg.license,
        homepage: pkg.homepage
      }, null, 2))
      setError('')
      record()
    } catch {
      setError('Failed to parse npm response')
      setOutput(result.body.slice(0, 2000))
    }
  }
  return (
    <ToolShell toolId="pkg-info" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      <div className="mb-3 flex gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} />
        <Button onClick={run}>Fetch</Button>
      </div>
      <Textarea value={output || error} readOnly className="min-h-[280px]" />
    </ToolShell>
  )
}

export function GithubMetaTool() {
  const [repo, setRepo] = useState('facebook/react')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useAppStore((s) => s.recordOperation)
  const run = async () => {
    if (!window.electronAPI) return
    const result = await window.electronAPI.httpRequest({
      method: 'GET',
      url: `https://api.github.com/repos/${repo}`,
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'DevToolbox-X' },
      timeoutMs: 15000
    })
    if (result.error && result.status === 0) { setError(result.error); setOutput(''); return }
    try {
      const data = JSON.parse(result.body)
      if (data.message) { setError(data.message); setOutput(''); return }
      setOutput(JSON.stringify({
        full_name: data.full_name,
        description: data.description,
        stars: data.stargazers_count,
        forks: data.forks_count,
        language: data.language,
        license: data.license?.spdx_id,
        html_url: data.html_url
      }, null, 2))
      setError('')
      record()
    } catch {
      setError('Failed to parse GitHub response')
    }
  }
  return (
    <ToolShell toolId="github-meta" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      <div className="mb-3 flex gap-2">
        <Input value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="owner/repo" />
        <Button onClick={run}>Fetch</Button>
      </div>
      <Textarea value={output || error} readOnly className="min-h-[280px]" />
    </ToolShell>
  )
}
