import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AppSettings, ThemeMode } from '@shared/types'
import { TOOLS } from '@shared/constants/tools'

const defaultSettings: AppSettings = {
  theme: 'dark',
  sidebarCollapsed: false,
  sidebarWidth: 260,
  fontSize: 14,
  favorites: ['json-formatter', 'api-tester', 'jwt-decoder', 'hash-generator', 'regex-tester'],
  recentTools: [],
  operationCount: 0,
  recentFiles: [],
  clipboardHistory: [],
  apiHistory: [],
  savedSnippets: [],
  collections: [],
  allowPrivateNetwork: false
}

interface OpenTab {
  toolId: string
  title: string
}

interface AppState extends AppSettings {
  openTabs: OpenTab[]
  activeToolId: string | null
  commandPaletteOpen: boolean
  online: boolean
  searchQuery: string
  setTheme: (theme: ThemeMode) => void
  toggleSidebar: () => void
  setSidebarWidth: (width: number) => void
  setCommandPaletteOpen: (open: boolean) => void
  setOnline: (online: boolean) => void
  setSearchQuery: (q: string) => void
  openTool: (toolId: string) => void
  closeTool: (toolId: string) => void
  setActiveTool: (toolId: string) => void
  toggleFavorite: (toolId: string) => void
  recordOperation: (toolId?: string) => void
  addClipboardItem: (content: string) => void
  addApiHistory: (item: AppSettings['apiHistory'][number]) => void
  addRecentFile: (item: AppSettings['recentFiles'][number]) => void
  clearHistory: () => void
  importSettings: (settings: Partial<AppSettings>) => void
  exportSettings: () => AppSettings
  setAllowPrivateNetwork: (allow: boolean) => void
  createCollectionFromFavorites: (name: string) => void
  deleteCollection: (id: string) => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...defaultSettings,
      openTabs: [],
      activeToolId: null,
      commandPaletteOpen: false,
      online: true,
      searchQuery: '',

      setTheme: (theme) => {
        set({ theme })
        applyTheme(theme)
      },
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarWidth: (sidebarWidth) => set({ sidebarWidth: Math.min(360, Math.max(200, sidebarWidth)) }),
      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
      setOnline: (online) => set({ online }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),

      openTool: (toolId) => {
        const tool = TOOLS.find((t) => t.id === toolId)
        if (!tool) return
        set((s) => {
          const exists = s.openTabs.some((t) => t.toolId === toolId)
          const openTabs = exists
            ? s.openTabs
            : [...s.openTabs, { toolId, title: tool.name }]
          const recentTools = [toolId, ...s.recentTools.filter((id) => id !== toolId)].slice(0, 20)
          return { openTabs, activeToolId: toolId, recentTools }
        })
      },

      closeTool: (toolId) =>
        set((s) => {
          const openTabs = s.openTabs.filter((t) => t.toolId !== toolId)
          const activeToolId =
            s.activeToolId === toolId ? openTabs[openTabs.length - 1]?.toolId ?? null : s.activeToolId
          return { openTabs, activeToolId }
        }),

      setActiveTool: (toolId) => set({ activeToolId: toolId }),

      toggleFavorite: (toolId) =>
        set((s) => ({
          favorites: s.favorites.includes(toolId)
            ? s.favorites.filter((id) => id !== toolId)
            : [...s.favorites, toolId]
        })),

      recordOperation: () => set((s) => ({ operationCount: s.operationCount + 1 })),

      addClipboardItem: (content) =>
        set((s) => ({
          clipboardHistory: [
            { id: crypto.randomUUID(), content, timestamp: Date.now() },
            ...s.clipboardHistory
          ].slice(0, 50)
        })),

      addApiHistory: (item) =>
        set((s) => ({
          apiHistory: [item, ...s.apiHistory].slice(0, 100)
        })),

      addRecentFile: (item) =>
        set((s) => ({
          recentFiles: [item, ...s.recentFiles.filter((f) => f.path !== item.path)].slice(0, 30)
        })),

      clearHistory: () =>
        set({
          recentTools: [],
          recentFiles: [],
          apiHistory: [],
          clipboardHistory: []
        }),

      importSettings: (settings) => set((s) => ({ ...s, ...settings })),

      exportSettings: () => {
        const s = get()
        return {
          theme: s.theme,
          sidebarCollapsed: s.sidebarCollapsed,
          sidebarWidth: s.sidebarWidth,
          fontSize: s.fontSize,
          favorites: s.favorites,
          recentTools: s.recentTools,
          operationCount: s.operationCount,
          recentFiles: s.recentFiles,
          clipboardHistory: s.clipboardHistory,
          apiHistory: s.apiHistory,
          savedSnippets: s.savedSnippets,
          collections: s.collections,
          allowPrivateNetwork: s.allowPrivateNetwork
        }
      },

      setAllowPrivateNetwork: (allowPrivateNetwork) => set({ allowPrivateNetwork }),

      createCollectionFromFavorites: (name) =>
        set((s) => ({
          collections: [
            {
              id: crypto.randomUUID(),
              name: name.trim() || 'Favorites collection',
              toolIds: [...s.favorites],
              createdAt: Date.now()
            },
            ...s.collections
          ]
        })),

      deleteCollection: (id) =>
        set((s) => ({
          collections: s.collections.filter((c) => c.id !== id)
        }))
    }),
    {
      name: 'devtoolbox-x-settings',
      partialize: (s) => ({
        theme: s.theme,
        sidebarCollapsed: s.sidebarCollapsed,
        sidebarWidth: s.sidebarWidth,
        fontSize: s.fontSize,
        favorites: s.favorites,
        recentTools: s.recentTools,
        operationCount: s.operationCount,
        recentFiles: s.recentFiles,
        clipboardHistory: s.clipboardHistory,
        apiHistory: s.apiHistory,
        savedSnippets: s.savedSnippets,
        collections: s.collections,
        allowPrivateNetwork: s.allowPrivateNetwork
      })
    }
  )
)

export function applyTheme(theme: ThemeMode) {
  const root = document.documentElement
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const dark = theme === 'dark' || (theme === 'system' && prefersDark)
  root.classList.toggle('dark', dark)
  root.classList.toggle('light', !dark)
}

export async function copyText(text: string) {
  try {
    if (window.electronAPI?.clipboardWrite) {
      await window.electronAPI.clipboardWrite(text)
    } else {
      await navigator.clipboard.writeText(text)
    }
    useAppStore.getState().addClipboardItem(text)
    return true
  } catch {
    return false
  }
}
