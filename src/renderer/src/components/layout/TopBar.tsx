import { Search, Wifi, WifiOff, Sun, Moon, Command, Bell } from 'lucide-react'
import { useAppStore } from '@/stores/appStore'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { toast } from '@/components/ui/Toast'

export function TopBar() {
  const online = useAppStore((s) => s.online)
  const theme = useAppStore((s) => s.theme)
  const setTheme = useAppStore((s) => s.setTheme)
  const searchQuery = useAppStore((s) => s.searchQuery)
  const setSearchQuery = useAppStore((s) => s.setSearchQuery)
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen)

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-background/70 px-4 backdrop-blur-md">
      <div className="relative max-w-xl flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search tools…"
          className="pl-9 pr-20"
        />
        <button
          onClick={() => setCommandPaletteOpen(true)}
          className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1 rounded border border-border bg-muted/50 px-1.5 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
        >
          <Command className="h-3 w-3" />K
        </button>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <Badge variant={online ? 'success' : 'warning'} className="gap-1">
          {online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
          {online ? 'Online' : 'Offline'}
        </Badge>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          title="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          title="Notifications"
          onClick={() =>
            toast('No notifications', {
              description: 'DevToolbox X does not use a cloud notification service.',
              kind: 'info'
            })
          }
        >
          <Bell className="h-4 w-4" />
        </Button>
      </div>
    </header>
  )
}
