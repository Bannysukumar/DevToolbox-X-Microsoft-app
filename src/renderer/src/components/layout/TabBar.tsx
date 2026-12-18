import { X } from 'lucide-react'
import { useAppStore } from '@/stores/appStore'
import { cn } from '@/utils/cn'

interface TabBarProps {
  onActivateTool?: (toolId: string) => void
}

export function TabBar({ onActivateTool }: TabBarProps) {
  const openTabs = useAppStore((s) => s.openTabs)
  const activeToolId = useAppStore((s) => s.activeToolId)
  const setActiveTool = useAppStore((s) => s.setActiveTool)
  const closeTool = useAppStore((s) => s.closeTool)

  if (openTabs.length === 0) return null

  return (
    <div className="flex h-10 shrink-0 items-center gap-1 overflow-x-auto border-b border-border bg-muted/20 px-2">
      {openTabs.map((tab) => (
        <div
          key={tab.toolId}
          className={cn(
            'group flex h-8 max-w-[220px] items-center gap-2 rounded-md px-2 text-xs',
            activeToolId === tab.toolId
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
          )}
        >
          <button
            className="truncate"
            onClick={() => {
              setActiveTool(tab.toolId)
              onActivateTool?.(tab.toolId)
            }}
          >
            {tab.title}
          </button>
          <button
            className="rounded p-0.5 opacity-60 hover:bg-muted hover:opacity-100"
            onClick={() => closeTool(tab.toolId)}
            title="Close tab"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}
    </div>
  )
}
