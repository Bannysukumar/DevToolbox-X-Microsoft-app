import { useEffect, useMemo, useState } from 'react'
import { Command } from 'cmdk'
import { TOOLS, CATEGORIES } from '@shared/constants/tools'
import { useAppStore } from '@/stores/appStore'
import { Search } from 'lucide-react'

interface CommandPaletteProps {
  onOpenTool: (toolId: string) => void
  onNavigate: (nav: string) => void
}

export function CommandPalette({ onOpenTool, onNavigate }: CommandPaletteProps) {
  const open = useAppStore((s) => s.commandPaletteOpen)
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen)
  const favorites = useAppStore((s) => s.favorites)
  const recentTools = useAppStore((s) => s.recentTools)
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  const ranked = useMemo(() => {
    const q = query.toLowerCase().trim()
    return TOOLS.filter((t) => {
      if (!q) return true
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.includes(q) ||
        t.keywords.some((k) => k.includes(q))
      )
    }).sort((a, b) => {
      const score = (id: string) => (favorites.includes(id) ? 2 : 0) + (recentTools.includes(id) ? 1 : 0)
      return score(b.id) - score(a.id)
    })
  }, [query, favorites, recentTools])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center bg-black/50 p-24 backdrop-blur-sm">
      <button className="absolute inset-0 cursor-default" onClick={() => setOpen(false)} aria-label="Close" />
      <Command className="relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-border bg-card shadow-soft">
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Command.Input
            value={query}
            onValueChange={setQuery}
            placeholder="Search tools and commands…"
            className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            autoFocus
          />
        </div>
        <Command.List className="max-h-[420px] overflow-y-auto p-2">
          <Command.Empty className="px-3 py-6 text-center text-sm text-muted-foreground">
            No results found.
          </Command.Empty>

          <Command.Group heading="Navigate" className="px-1 py-2 text-xs text-muted-foreground">
            {[
              ['dashboard', 'Go to Dashboard'],
              ['all-tools', 'Browse All Tools'],
              ['pdf-tools', 'Open PDF Tools'],
              ['settings', 'Open Settings'],
              ['favorites', 'Open Favorites']
            ].map(([id, label]) => (
              <Command.Item
                key={id}
                value={label}
                onSelect={() => {
                  onNavigate(id)
                  setOpen(false)
                }}
                className="flex cursor-pointer items-center rounded-md px-3 py-2 text-sm text-foreground aria-selected:bg-accent"
              >
                {label}
              </Command.Item>
            ))}
          </Command.Group>

          {CATEGORIES.map((cat) => {
            const tools = ranked.filter((t) => t.category === cat.id)
            if (tools.length === 0) return null
            return (
              <Command.Group key={cat.id} heading={cat.name} className="px-1 py-2 text-xs text-muted-foreground">
                {tools.map((tool) => (
                  <Command.Item
                    key={tool.id}
                    value={`${tool.name} ${tool.description} ${tool.keywords.join(' ')}`}
                    onSelect={() => {
                      onOpenTool(tool.id)
                      setOpen(false)
                    }}
                    className="flex cursor-pointer flex-col rounded-md px-3 py-2 text-foreground aria-selected:bg-accent"
                  >
                    <span className="text-sm font-medium">{tool.name}</span>
                    <span className="text-xs text-muted-foreground">{tool.description}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )
          })}
        </Command.List>
      </Command>
    </div>
  )
}
