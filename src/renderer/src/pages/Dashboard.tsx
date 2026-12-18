import { motion } from 'framer-motion'
import { Star, Clock, Zap, Wifi, WifiOff, Hash } from 'lucide-react'
import { TOOLS, APP_VERSION, APP_NAME } from '@shared/constants/tools'
import { useAppStore } from '@/stores/appStore'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Badge } from '@/components/ui/Badge'
import { formatJson } from '@/utils/jsonTools'
import { encodeBase64 } from '@/utils/encodingTools'
import { useMemo, useState } from 'react'

interface DashboardProps {
  onOpenTool: (toolId: string) => void
}

export function Dashboard({ onOpenTool }: DashboardProps) {
  const favorites = useAppStore((s) => s.favorites)
  const recentTools = useAppStore((s) => s.recentTools)
  const operationCount = useAppStore((s) => s.operationCount)
  const recentFiles = useAppStore((s) => s.recentFiles)
  const online = useAppStore((s) => s.online)
  const searchQuery = useAppStore((s) => s.searchQuery)

  const [quickJson, setQuickJson] = useState('{"hello":"world"}')
  const [quickOut, setQuickOut] = useState('')
  const [quickB64, setQuickB64] = useState('DevToolbox X')

  const favoriteTools = TOOLS.filter((t) => favorites.includes(t.id))
  const recent = recentTools.map((id) => TOOLS.find((t) => t.id === id)).filter(Boolean)
  const quickAccess = TOOLS.filter((t) =>
    ['json-formatter', 'api-tester', 'jwt-decoder', 'hash-generator', 'regex-tester', 'eth-address'].includes(t.id)
  )

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    return TOOLS.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.includes(q))
    ).slice(0, 8)
  }, [searchQuery])

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="relative overflow-hidden rounded-xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-6 shadow-soft">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative">
          <div className="font-display text-3xl font-semibold tracking-tight">{APP_NAME}</div>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Welcome back. Your offline-first developer productivity suite is ready — format, encode, test APIs, inspect chains, and more.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge variant={online ? 'success' : 'warning'} className="gap-1">
              {online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {online ? 'Online' : 'Offline mode'}
            </Badge>
            <Badge variant="muted">v{APP_VERSION}</Badge>
            <Badge variant="default"><Hash className="mr-1 h-3 w-3" />{operationCount} local operations</Badge>
          </div>
        </div>
      </div>

      {searchResults.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Search results</CardTitle>
            <CardDescription>Matching tools for “{searchQuery}”</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 md:grid-cols-2">
            {searchResults.map((tool) => (
              <button key={tool.id} onClick={() => onOpenTool(tool.id)} className="rounded-md border border-border/70 bg-muted/20 p-3 text-left hover:bg-accent/50">
                <div className="font-medium">{tool.name}</div>
                <div className="text-xs text-muted-foreground">{tool.description}</div>
              </button>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Local operations', value: operationCount, icon: Zap },
          { label: 'Favorites', value: favorites.length, icon: Star },
          { label: 'Recent tools', value: recentTools.length, icon: Clock },
          { label: 'Recent files', value: recentFiles.length, icon: Hash }
        ].map((stat) => (
          <Card key={stat.label}>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="rounded-md bg-primary/10 p-2 text-primary"><stat.icon className="h-4 w-4" /></div>
              <div>
                <div className="text-2xl font-semibold">{stat.value}</div>
                <div className="text-xs text-muted-foreground">{stat.label}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Quick access</CardTitle>
            <CardDescription>Jump into frequently used utilities</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {quickAccess.map((tool, i) => (
              <motion.button
                key={tool.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                onClick={() => onOpenTool(tool.id)}
                className="rounded-lg border border-border/80 bg-background/40 p-3 text-left hover:border-primary/40 hover:bg-accent/40"
              >
                <div className="font-medium">{tool.name}</div>
                <div className="text-xs text-muted-foreground">{tool.description}</div>
              </motion.button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick JSON / Base64</CardTitle>
            <CardDescription>Instant local transforms</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea value={quickJson} onChange={(e) => setQuickJson(e.target.value)} className="min-h-[90px]" />
            <Button size="sm" onClick={() => {
              const r = formatJson(quickJson)
              setQuickOut(r.ok ? r.output : r.error)
            }}>Format JSON</Button>
            <Input value={quickB64} onChange={(e) => setQuickB64(e.target.value)} />
            <Button size="sm" variant="secondary" onClick={() => setQuickOut(encodeBase64(quickB64))}>Encode Base64</Button>
            <Button size="sm" variant="outline" onClick={() => onOpenTool('api-tester')}>Open API Tester</Button>
            {quickOut && <pre className="mono-box max-h-40 overflow-auto p-2 text-xs">{quickOut}</pre>}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Favorites</CardTitle>
            <CardDescription>Your starred utilities</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {favoriteTools.length === 0 && <div className="text-sm text-muted-foreground">Star tools to pin them here.</div>}
            {favoriteTools.map((tool) => (
              <button key={tool.id} onClick={() => onOpenTool(tool.id)} className="flex w-full items-center justify-between rounded-md border border-border/60 px-3 py-2 text-left hover:bg-accent/40">
                <span className="text-sm font-medium">{tool.name}</span>
                <Star className="h-3.5 w-3.5 fill-primary text-primary" />
              </button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recently opened</CardTitle>
            <CardDescription>Pick up where you left off</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {recent.length === 0 && <div className="text-sm text-muted-foreground">Open a tool to build your recent list.</div>}
            {recent.map((tool) => tool && (
              <button key={tool.id} onClick={() => onOpenTool(tool.id)} className="flex w-full items-center justify-between rounded-md border border-border/60 px-3 py-2 text-left hover:bg-accent/40">
                <span className="text-sm font-medium">{tool.name}</span>
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
              </button>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
