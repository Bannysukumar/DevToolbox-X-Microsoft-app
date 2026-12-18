import { useMemo, useState } from 'react'
import { TOOLS, CATEGORIES } from '@shared/constants/tools'
import { useAppStore } from '@/stores/appStore'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { Star } from 'lucide-react'
import type { ToolCategoryId } from '@shared/types'

interface AllToolsProps {
  onOpenTool: (toolId: string) => void
  filter?: 'favorites' | 'recent' | 'all'
}

export function AllTools({ onOpenTool, filter = 'all' }: AllToolsProps) {
  const [category, setCategory] = useState<ToolCategoryId | 'all'>('all')
  const [q, setQ] = useState('')
  const favorites = useAppStore((s) => s.favorites)
  const recentTools = useAppStore((s) => s.recentTools)
  const toggleFavorite = useAppStore((s) => s.toggleFavorite)
  const online = useAppStore((s) => s.online)

  const tools = useMemo(() => {
    let list = TOOLS
    if (filter === 'favorites') list = list.filter((t) => favorites.includes(t.id))
    if (filter === 'recent') list = recentTools.map((id) => TOOLS.find((t) => t.id === id)).filter(Boolean) as typeof TOOLS
    if (category !== 'all') list = list.filter((t) => t.category === category)
    const query = q.trim().toLowerCase()
    if (query) {
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(query) ||
          t.description.toLowerCase().includes(query) ||
          t.keywords.some((k) => k.includes(query))
      )
    }
    return list
  }, [category, q, filter, favorites, recentTools])

  return (
    <div className="space-y-4 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          {filter === 'favorites' ? 'Favorites' : filter === 'recent' ? 'Recent Tools' : 'All Tools'}
        </h1>
        <p className="text-sm text-muted-foreground">{tools.length} utilities available</p>
      </div>

      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter tools…" className="max-w-md" />

      {filter === 'all' && (
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setCategory('all')} className={`rounded-md px-3 py-1.5 text-xs ${category === 'all' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>All</button>
          {CATEGORIES.map((c) => (
            <button key={c.id} onClick={() => setCategory(c.id)} className={`rounded-md px-3 py-1.5 text-xs ${category === c.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{c.name}</button>
          ))}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tools.map((tool) => {
          const disabled = tool.requiresInternet && !online
          return (
            <div key={tool.id} className="surface-card group relative p-4">
              <button
                className="absolute right-3 top-3 text-muted-foreground hover:text-primary"
                onClick={() => toggleFavorite(tool.id)}
                title="Toggle favorite"
              >
                <Star className={`h-4 w-4 ${favorites.includes(tool.id) ? 'fill-primary text-primary' : ''}`} />
              </button>
              <button
                disabled={disabled}
                onClick={() => onOpenTool(tool.id)}
                className="w-full pr-6 text-left disabled:opacity-50"
              >
                <div className="mb-1 flex items-center gap-2">
                  <div className="font-medium">{tool.name}</div>
                  {tool.requiresInternet && <Badge variant="warning">Online</Badge>}
                </div>
                <div className="text-sm text-muted-foreground">{tool.description}</div>
                <div className="mt-2 text-[11px] uppercase tracking-wide text-muted-foreground/80">
                  {CATEGORIES.find((c) => c.id === tool.category)?.name}
                </div>
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
