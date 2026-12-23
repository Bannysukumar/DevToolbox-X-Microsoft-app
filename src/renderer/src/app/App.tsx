import { Suspense, useEffect, useState } from 'react'
import { Sidebar, type NavId } from '@/components/layout/Sidebar'
import { TopBar } from '@/components/layout/TopBar'
import { TabBar } from '@/components/layout/TabBar'
import { CommandPalette } from '@/components/layout/CommandPalette'
import { ToastViewport } from '@/components/ui/Toast'
import { applyTheme, useAppStore } from '@/stores/appStore'
import { Dashboard } from '@/pages/Dashboard'
import { AllTools } from '@/pages/AllTools'
import { PdfHub } from '@/pages/PdfHub'
import { AboutPage, CollectionsPage, HistoryPage, SettingsPage } from '@/pages/Settings'
import { TOOL_COMPONENTS } from '@/modules/registry'

export default function App() {
  const [activeNav, setActiveNav] = useState<NavId>('dashboard')
  const [viewMode, setViewMode] = useState<'page' | 'tool'>('page')
  const theme = useAppStore((s) => s.theme)
  const activeToolId = useAppStore((s) => s.activeToolId)
  const openTool = useAppStore((s) => s.openTool)
  const closeTool = useAppStore((s) => s.closeTool)
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen)
  const toggleSidebar = useAppStore((s) => s.toggleSidebar)
  const setOnline = useAppStore((s) => s.setOnline)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  useEffect(() => {
    void window.electronAPI?.getOnlineStatus().then(setOnline)
    const unsub = window.electronAPI?.onOnlineStatusChange?.(setOnline)
    return () => unsub?.()
  }, [setOnline])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.ctrlKey || e.metaKey
      if (meta && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandPaletteOpen(true)
      }
      if (meta && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault()
        setCommandPaletteOpen(true)
      }
      if (meta && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        toggleSidebar()
      }
      if (meta && e.key === ',') {
        e.preventDefault()
        setViewMode('page')
        setActiveNav('settings')
      }
      if (meta && e.key.toLowerCase() === 'w' && activeToolId) {
        e.preventDefault()
        closeTool(activeToolId)
        setViewMode('page')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeToolId, closeTool, setCommandPaletteOpen, toggleSidebar])

  // When tabs change active tool via store, show tool view
  useEffect(() => {
    const unsub = useAppStore.subscribe((state, prev) => {
      if (state.activeToolId && state.activeToolId !== prev.activeToolId) {
        setViewMode('tool')
      }
    })
    return unsub
  }, [])

  const handleOpenTool = (toolId: string) => {
    openTool(toolId)
    setViewMode('tool')
  }

  const handleNavigate = (id: NavId) => {
    setActiveNav(id)
    setViewMode('page')
  }

  const ActiveTool = activeToolId ? TOOL_COMPONENTS[activeToolId] : null
  const showTool = viewMode === 'tool' && ActiveTool

  return (
    <div className="flex h-full overflow-hidden">
      <Sidebar activeNav={activeNav} onNavigate={handleNavigate} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <TabBar onActivateTool={() => setViewMode('tool')} />
        <main className="min-h-0 flex-1 overflow-auto p-4 md:p-6">
          {showTool ? (
            <Suspense fallback={<div className="text-sm text-muted-foreground">Loading tool…</div>}>
              <ActiveTool />
            </Suspense>
          ) : (
            <>
              {activeNav === 'dashboard' && <Dashboard onOpenTool={handleOpenTool} />}
              {activeNav === 'all-tools' && <AllTools onOpenTool={handleOpenTool} />}
              {activeNav === 'pdf-tools' && <PdfHub onOpenTool={handleOpenTool} />}
              {activeNav === 'favorites' && <AllTools onOpenTool={handleOpenTool} filter="favorites" />}
              {activeNav === 'recent' && <AllTools onOpenTool={handleOpenTool} filter="recent" />}
              {activeNav === 'history' && <HistoryPage />}
              {activeNav === 'collections' && <CollectionsPage />}
              {activeNav === 'settings' && <SettingsPage />}
              {activeNav === 'about' && <AboutPage />}
            </>
          )}
        </main>
      </div>
      <CommandPalette onOpenTool={handleOpenTool} onNavigate={(nav) => handleNavigate(nav as NavId)} />
      <ToastViewport />
    </div>
  )
}
