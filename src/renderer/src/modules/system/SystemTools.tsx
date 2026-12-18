import { useEffect, useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Badge } from '@/components/ui/Badge'
import { useAppStore } from '@/stores/appStore'
import { toast } from '@/components/ui/Toast'
import type { PortInfo, ProcessInfo, SystemInfo } from '@shared/types'

export function PortViewerTool() {
  const [ports, setPorts] = useState<PortInfo[]>([])
  const [filter, setFilter] = useState('')
  const [loading, setLoading] = useState(false)
  const load = async () => {
    if (!window.electronAPI) return
    setLoading(true)
    setPorts(await window.electronAPI.getPorts())
    setLoading(false)
  }
  useEffect(() => { void load() }, [])
  const filtered = ports.filter((p) => `${p.localPort} ${p.localAddress} ${p.state} ${p.pid}`.includes(filter))
  return (
    <ToolShell toolId="port-viewer" output={JSON.stringify(filtered.slice(0, 200), null, 2)} status={loading ? 'loading' : 'success'}>
      <div className="mb-3 flex gap-2">
        <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter ports…" />
        <Button onClick={load}>Refresh</Button>
      </div>
      <div className="max-h-[520px] overflow-auto rounded-lg border border-border">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-card"><tr><th className="p-2">Port</th><th>Address</th><th>State</th><th>PID</th></tr></thead>
          <tbody>
            {filtered.slice(0, 300).map((p, i) => (
              <tr key={`${p.localPort}-${p.pid}-${i}`} className="border-t border-border/60">
                <td className="p-2 font-mono">{p.localPort}</td>
                <td className="p-2 font-mono">{p.localAddress}</td>
                <td className="p-2">{p.state}</td>
                <td className="p-2">{p.pid ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ToolShell>
  )
}

export function ProcessInspectorTool() {
  const [processes, setProcesses] = useState<ProcessInfo[]>([])
  const [filter, setFilter] = useState('')
  const load = async () => {
    if (!window.electronAPI) return
    setProcesses(await window.electronAPI.getProcesses())
  }
  useEffect(() => { void load() }, [])
  const filtered = processes.filter((p) => `${p.name} ${p.pid}`.toLowerCase().includes(filter.toLowerCase()))

  const kill = async (pid: number, name: string) => {
    if (!window.electronAPI) return
    const ok = window.confirm(`Terminate process ${name} (PID ${pid})?`)
    if (!ok) return
    const result = await window.electronAPI.killProcess(pid)
    if (result.ok) {
      toast('Process terminated', { kind: 'success' })
      await load()
    } else {
      toast('Failed to terminate', { kind: 'error', description: result.error })
    }
  }

  return (
    <ToolShell toolId="process-inspector" output={JSON.stringify(filtered.slice(0, 100), null, 2)} status="success">
      <Badge variant="warning" className="mb-3">Never terminates processes automatically — confirmation required</Badge>
      <div className="mb-3 flex gap-2">
        <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter processes…" />
        <Button onClick={load}>Refresh</Button>
      </div>
      <div className="max-h-[520px] overflow-auto rounded-lg border border-border">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-card"><tr><th className="p-2">Name</th><th>PID</th><th>Memory (K)</th><th></th></tr></thead>
          <tbody>
            {filtered.slice(0, 300).map((p) => (
              <tr key={p.pid} className="border-t border-border/60">
                <td className="p-2">{p.name}</td>
                <td className="p-2 font-mono">{p.pid}</td>
                <td className="p-2">{p.memory ?? '—'}</td>
                <td className="p-2"><Button size="sm" variant="destructive" onClick={() => kill(p.pid, p.name)}>Terminate</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ToolShell>
  )
}

export function EnvViewerTool() {
  const [env, setEnv] = useState<Record<string, string>>({})
  const [filter, setFilter] = useState('')
  useEffect(() => {
    void window.electronAPI?.getEnvVars().then(setEnv)
  }, [])
  const entries = Object.entries(env).filter(([k, v]) => `${k}=${v}`.toLowerCase().includes(filter.toLowerCase()))
  return (
    <ToolShell toolId="env-viewer" output={entries.map(([k, v]) => `${k}=${v}`).join('\n')} status="success">
      <Input value={filter} onChange={(e) => setFilter(e.target.value)} className="mb-3" placeholder="Filter variables…" />
      <div className="max-h-[520px] space-y-1 overflow-auto">
        {entries.slice(0, 400).map(([k, v]) => (
          <div key={k} className="surface-card p-2 font-mono text-xs"><span className="text-primary">{k}</span>={v}</div>
        ))}
      </div>
    </ToolShell>
  )
}

export function ToolVersionsTool() {
  const [versions, setVersions] = useState<Record<string, string>>({})
  const load = async () => {
    if (!window.electronAPI) return
    const tools = ['node', 'npm', 'git', 'python', 'java'] as const
    const next: Record<string, string> = {}
    for (const tool of tools) next[tool] = await window.electronAPI.checkToolVersion(tool)
    setVersions(next)
  }
  useEffect(() => { void load() }, [])
  return (
    <ToolShell toolId="tool-versions" output={JSON.stringify(versions, null, 2)} status="success">
      <Button className="mb-3" onClick={load}>Refresh</Button>
      <div className="grid gap-2 md:grid-cols-2">
        {Object.entries(versions).map(([k, v]) => (
          <div key={k} className="surface-card p-3"><div className="font-semibold uppercase">{k}</div><div className="font-mono text-sm text-muted-foreground">{v}</div></div>
        ))}
      </div>
    </ToolShell>
  )
}

export function DiskSpaceTool() {
  const [disks, setDisks] = useState<{ drive: string; free: number; total: number }[]>([])
  useEffect(() => { void window.electronAPI?.getDiskSpace().then(setDisks) }, [])
  const format = (n: number) => `${(n / (1024 ** 3)).toFixed(1)} GB`
  return (
    <ToolShell toolId="disk-space" output={JSON.stringify(disks, null, 2)} status="success">
      <div className="grid gap-3 md:grid-cols-2">
        {disks.map((d) => (
          <div key={d.drive} className="surface-card p-4">
            <div className="font-display text-lg font-semibold">{d.drive}</div>
            <div className="text-sm text-muted-foreground">{format(d.free)} free of {format(d.total)}</div>
            <div className="mt-2 h-2 overflow-hidden rounded bg-muted">
              <div className="h-full bg-primary" style={{ width: `${((d.total - d.free) / d.total) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </ToolShell>
  )
}

export function SystemInfoTool() {
  const [info, setInfo] = useState<SystemInfo | null>(null)
  useEffect(() => { void window.electronAPI?.getSystemInfo().then(setInfo) }, [])
  return (
    <ToolShell toolId="system-info" output={info ? JSON.stringify(info, null, 2) : ''} status={info ? 'success' : 'loading'}>
      {info && (
        <div className="grid gap-2 md:grid-cols-2">
          {Object.entries(info).map(([k, v]) => (
            <div key={k} className="surface-card p-3"><div className="text-xs uppercase text-muted-foreground">{k}</div><div className="font-mono text-sm">{String(v)}</div></div>
          ))}
        </div>
      )}
    </ToolShell>
  )
}

export function FileHashTool() {
  const [path, setPath] = useState('')
  const [algo, setAlgo] = useState('sha256')
  const [hash, setHash] = useState('')
  const [error, setError] = useState('')
  const pick = async () => {
    if (!window.electronAPI) return
    const result = await window.electronAPI.openFileDialog()
    if (!result.canceled && result.filePaths[0]) setPath(result.filePaths[0])
  }
  const run = async () => {
    if (!window.electronAPI || !path) return
    const result = await window.electronAPI.hashFile(path, algo)
    if (result.error) { setError(result.error); setHash(''); return }
    setError(''); setHash(result.hash)
  }
  return (
    <ToolShell toolId="file-hash" output={hash} status={error ? 'error' : hash ? 'success' : 'idle'} statusText={error}>
      <div className="mb-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={pick}>Choose File</Button>
        {['md5','sha1','sha256','sha384','sha512'].map((a) => (
          <Button key={a} size="sm" variant={algo === a ? 'default' : 'outline'} onClick={() => setAlgo(a)}>{a}</Button>
        ))}
        <Button size="sm" variant="secondary" onClick={run}>Hash</Button>
      </div>
      <div className="mb-2 text-xs text-muted-foreground">{path || 'No file selected'}</div>
      <div className="mono-box break-all p-3 text-sm">{hash || error || '—'}</div>
    </ToolShell>
  )
}

export function SizeConverterTool() {
  const [bytes, setBytes] = useState(1048576)
  const units = useMemo(() => ({
    B: bytes,
    KB: bytes / 1024,
    MB: bytes / 1024 ** 2,
    GB: bytes / 1024 ** 3,
    TB: bytes / 1024 ** 4
  }), [bytes])
  return (
    <ToolShell toolId="size-converter" output={JSON.stringify(units, null, 2)} status="success">
      <Input type="number" value={bytes} onChange={(e) => setBytes(Number(e.target.value))} className="mb-3 max-w-xs" />
      <div className="grid gap-2 md:grid-cols-3">
        {Object.entries(units).map(([k, v]) => (
          <div key={k} className="surface-card p-3"><div className="text-xs text-muted-foreground">{k}</div><div className="font-mono">{v.toFixed(4)}</div></div>
        ))}
      </div>
    </ToolShell>
  )
}

export function ClipboardHistoryTool() {
  const history = useAppStore((s) => s.clipboardHistory)
  return (
    <ToolShell toolId="clipboard-history" output={history.map((h) => h.content).join('\n---\n')} status="success">
      <div className="space-y-2">
        {history.length === 0 && <div className="text-sm text-muted-foreground">No clipboard history yet. Copied tool outputs will appear here.</div>}
        {history.map((item) => (
          <div key={item.id} className="surface-card p-3">
            <div className="mb-1 text-xs text-muted-foreground">{new Date(item.timestamp).toLocaleString()}</div>
            <pre className="whitespace-pre-wrap break-all font-mono text-xs">{item.content.slice(0, 500)}</pre>
          </div>
        ))}
      </div>
    </ToolShell>
  )
}
