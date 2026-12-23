import {
  LayoutDashboard,
  Wrench,
  FileText,
  Star,
  Clock,
  History,
  FolderOpen,
  Settings,
  Info,
  ChevronLeft,
  ChevronRight,
  Box
} from 'lucide-react'
import { useAppStore } from '@/stores/appStore'
import { cn } from '@/utils/cn'
import { APP_NAME } from '@shared/constants/tools'

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'all-tools', label: 'All Tools', icon: Wrench },
  { id: 'pdf-tools', label: 'PDF Tools', icon: FileText },
  { id: 'favorites', label: 'Favorites', icon: Star },
  { id: 'recent', label: 'Recent Tools', icon: Clock },
  { id: 'history', label: 'History', icon: History },
  { id: 'collections', label: 'Collections', icon: FolderOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'about', label: 'About', icon: Info }
] as const

export type NavId = (typeof NAV)[number]['id']

interface SidebarProps {
  activeNav: NavId
  onNavigate: (id: NavId) => void
}

export function Sidebar({ activeNav, onNavigate }: SidebarProps) {
  const collapsed = useAppStore((s) => s.sidebarCollapsed)
  const width = useAppStore((s) => s.sidebarWidth)
  const toggleSidebar = useAppStore((s) => s.toggleSidebar)

  return (
    <aside
      className="relative flex h-full shrink-0 flex-col border-r border-sidebar-border bg-sidebar"
      style={{ width: collapsed ? 72 : width }}
    >
      <div className={cn('flex items-center gap-3 border-b border-sidebar-border px-4 py-4', collapsed && 'justify-center px-2')}>
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary shadow-glow">
          <Box className="h-5 w-5" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-semibold tracking-tight">{APP_NAME}</div>
            <div className="text-[11px] text-muted-foreground">Developer Suite</div>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-2">
        {NAV.map((item) => {
          const Icon = item.icon
          const active = activeNav === item.id
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={cn(
                'flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                active
                  ? 'bg-sidebar-accent text-foreground'
                  : 'text-sidebar-foreground hover:bg-sidebar-accent/70 hover:text-foreground',
                collapsed && 'justify-center px-2'
              )}
              title={item.label}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </button>
          )
        })}
      </nav>

      <button
        onClick={toggleSidebar}
        className="absolute -right-3 top-20 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-soft hover:text-foreground"
        title="Toggle sidebar (Ctrl+B)"
      >
        {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
      </button>
    </aside>
  )
}
