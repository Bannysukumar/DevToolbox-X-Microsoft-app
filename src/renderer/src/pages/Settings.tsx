import { useAppStore } from '@/stores/appStore'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { toast } from '@/components/ui/Toast'
import { APP_NAME, APP_VERSION } from '@shared/constants/tools'

export function SettingsPage() {
  const theme = useAppStore((s) => s.theme)
  const setTheme = useAppStore((s) => s.setTheme)
  const allowPrivateNetwork = useAppStore((s) => s.allowPrivateNetwork)
  const setAllowPrivateNetwork = useAppStore((s) => s.setAllowPrivateNetwork)
  const clearHistory = useAppStore((s) => s.clearHistory)
  const exportSettings = useAppStore((s) => s.exportSettings)
  const importSettings = useAppStore((s) => s.importSettings)

  const doExport = async () => {
    const data = JSON.stringify(exportSettings(), null, 2)
    if (window.electronAPI?.saveFileDialog) {
      const result = await window.electronAPI.saveFileDialog('devtoolbox-x-settings.json', data)
      if (!result.canceled) toast('Settings exported', { kind: 'success' })
    } else {
      await navigator.clipboard.writeText(data)
      toast('Settings copied to clipboard', { kind: 'success' })
    }
  }

  const doImport = async () => {
    if (!window.electronAPI) return
    const result = await window.electronAPI.openFileDialog([{ name: 'JSON', extensions: ['json'] }])
    if (result.canceled || !result.content) return
    try {
      const parsed = JSON.parse(result.content)
      importSettings(parsed)
      toast('Settings imported', { kind: 'success' })
    } catch {
      toast('Invalid settings file', { kind: 'error' })
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground">Local preferences for {APP_NAME} v{APP_VERSION}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>Theme is stored locally on this machine</CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2">
          {(['dark', 'light', 'system'] as const).map((t) => (
            <Button key={t} size="sm" variant={theme === t ? 'default' : 'outline'} onClick={() => setTheme(t)}>
              {t}
            </Button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Network safety</CardTitle>
          <CardDescription>Private network destinations are blocked unless you explicitly allow them</CardDescription>
        </CardHeader>
        <CardContent>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={allowPrivateNetwork}
              onChange={(e) => setAllowPrivateNetwork(e.target.checked)}
            />
            Allow requests to localhost / private IP ranges
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Data</CardTitle>
          <CardDescription>Export, import, or clear local history and preferences</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button size="sm" onClick={doExport}>Export settings</Button>
          <Button size="sm" variant="secondary" onClick={doImport}>Import settings</Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => {
              if (window.confirm('Clear recent tools, files, API history, and clipboard history?')) {
                clearHistory()
                toast('History cleared', { kind: 'success' })
              }
            }}
          >
            Clear history
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

export function HistoryPage() {
  const apiHistory = useAppStore((s) => s.apiHistory)
  const recentFiles = useAppStore((s) => s.recentFiles)
  return (
    <div className="space-y-4 animate-fade-in">
      <h1 className="font-display text-2xl font-semibold">History</h1>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card p-4">
          <h2 className="mb-3 font-medium">API requests</h2>
          {apiHistory.length === 0 && <div className="text-sm text-muted-foreground">No API history yet.</div>}
          <div className="space-y-2">
            {apiHistory.slice(0, 50).map((item) => (
              <div key={item.id} className="rounded-md border border-border/60 p-2 text-sm">
                <div className="font-mono text-xs text-primary">{item.method}</div>
                <div className="truncate">{item.url}</div>
                <div className="text-xs text-muted-foreground">{item.status ?? '—'} · {item.durationMs ?? '—'} ms · {new Date(item.timestamp).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="surface-card p-4">
          <h2 className="mb-3 font-medium">Recent files</h2>
          {recentFiles.length === 0 && <div className="text-sm text-muted-foreground">No recent files yet.</div>}
          {recentFiles.map((f) => (
            <div key={f.id} className="rounded-md border border-border/60 p-2 text-sm">
              <div className="font-medium">{f.name}</div>
              <div className="text-xs text-muted-foreground">{f.path || f.toolId}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function CollectionsPage() {
  const collections = useAppStore((s) => s.collections)
  const favorites = useAppStore((s) => s.favorites)
  const createCollectionFromFavorites = useAppStore((s) => s.createCollectionFromFavorites)
  const deleteCollection = useAppStore((s) => s.deleteCollection)
  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold">Collections</h1>
          <p className="text-sm text-muted-foreground">Saved tool groups stay on this device.</p>
        </div>
        <Button
          size="sm"
          disabled={favorites.length === 0}
          onClick={() => {
            createCollectionFromFavorites(`Favorites ${new Date().toLocaleDateString()}`)
            toast('Collection created', { kind: 'success' })
          }}
        >
          Save favorites as collection
        </Button>
      </div>
      {collections.length === 0 ? (
        <div className="surface-card p-6 text-sm text-muted-foreground">
          No collections yet. Star tools, then save them as a local collection.
        </div>
      ) : (
        collections.map((c) => (
          <div key={c.id} className="surface-card flex items-center justify-between gap-3 p-4">
            <div>
              <div className="font-medium">{c.name}</div>
              <div className="text-xs text-muted-foreground">
                {c.toolIds.length} tools · {new Date(c.createdAt).toLocaleString()}
              </div>
            </div>
            <Button size="sm" variant="destructive" onClick={() => deleteCollection(c.id)}>
              Delete
            </Button>
          </div>
        ))
      )}
    </div>
  )
}

export function AboutPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-4 animate-fade-in">
      <h1 className="font-display text-2xl font-semibold">About {APP_NAME}</h1>
      <div className="surface-card space-y-3 p-6 text-sm leading-relaxed text-muted-foreground">
        <p>
          {APP_NAME} is an offline-first developer productivity suite for Windows. Core tools run locally with no account and no cloud database.
        </p>
        <p>
          Version {APP_VERSION}. Secure Electron architecture with context isolation, disabled Node integration in the renderer, and validated IPC.
        </p>
        <p>
          Optional internet tools use the main-process networking layer. TLS certificate validation is never silently bypassed. Private network access requires an explicit setting.
        </p>
      </div>
    </div>
  )
}
