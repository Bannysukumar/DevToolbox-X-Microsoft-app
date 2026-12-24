export type ThemeMode = 'dark' | 'light' | 'system'

export type ToolCategoryId =
  | 'json'
  | 'api'
  | 'encoding'
  | 'security'
  | 'text'
  | 'database'
  | 'git'
  | 'blockchain'
  | 'web'
  | 'system'
  | 'generators'
  | 'internet'
  | 'pdf'

export interface ToolDefinition {
  id: string
  name: string
  description: string
  category: ToolCategoryId
  keywords: string[]
  requiresInternet?: boolean
  icon?: string
}

export interface AppSettings {
  theme: ThemeMode
  sidebarCollapsed: boolean
  sidebarWidth: number
  fontSize: number
  favorites: string[]
  recentTools: string[]
  operationCount: number
  recentFiles: RecentFile[]
  clipboardHistory: ClipboardItem[]
  apiHistory: ApiHistoryItem[]
  savedSnippets: SavedSnippet[]
  collections: Collection[]
  allowPrivateNetwork: boolean
}

export interface RecentFile {
  id: string
  name: string
  path?: string
  toolId: string
  timestamp: number
}

export interface ClipboardItem {
  id: string
  content: string
  timestamp: number
}

export interface ApiHistoryItem {
  id: string
  method: string
  url: string
  status?: number
  durationMs?: number
  timestamp: number
}

export interface SavedSnippet {
  id: string
  title: string
  toolId: string
  content: string
  timestamp: number
}

export interface Collection {
  id: string
  name: string
  toolIds: string[]
  createdAt: number
}

export interface HttpRequestPayload {
  method: string
  url: string
  headers?: Record<string, string>
  body?: string
  timeoutMs?: number
  allowPrivateNetwork?: boolean
}

export interface HttpResponsePayload {
  ok: boolean
  status: number
  statusText: string
  headers: Record<string, string>
  body: string
  size: number
  durationMs: number
  error?: string
}

export interface DnsLookupResult {
  hostname: string
  addresses: string[]
  error?: string
}

export interface SystemInfo {
  platform: string
  arch: string
  release: string
  hostname: string
  cpus: number
  totalMemory: number
  freeMemory: number
  uptime: number
  nodeVersion: string
  electronVersion: string
  appVersion: string
}

export interface ProcessInfo {
  pid: number
  name: string
  cpu?: number
  memory?: number
}

export interface PortInfo {
  protocol: string
  localAddress: string
  localPort: number
  state: string
  pid?: number
}

export interface SqliteQueryPayload {
  dbPath: string
  sql: string
  allowWrite: boolean
}

export interface SqliteQueryResult {
  columns: string[]
  rows: Record<string, unknown>[]
  changes?: number
  error?: string
}

export interface GitCommandPreview {
  command: string
  cwd: string
  destructive: boolean
}

export interface FileDialogResult {
  canceled: boolean
  filePaths: string[]
  content?: string
}

export interface SaveDialogResult {
  canceled: boolean
  filePath?: string
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}

export interface ElectronAPI {
  getAppVersion: () => Promise<string>
  getOnlineStatus: () => Promise<boolean>
  getSystemInfo: () => Promise<SystemInfo>
  httpRequest: (payload: HttpRequestPayload) => Promise<HttpResponsePayload>
  dnsLookup: (hostname: string) => Promise<DnsLookupResult>
  pingHost: (hostname: string) => Promise<{ output: string; error?: string }>
  tracerouteHost: (hostname: string) => Promise<{ output: string; error?: string }>
  readHostsFile: () => Promise<{ content: string; error?: string }>
  getPublicIp: () => Promise<{ ip: string; error?: string }>
  inspectSsl: (hostname: string, port?: number) => Promise<Record<string, unknown>>
  getEnvVars: () => Promise<Record<string, string>>
  getPorts: () => Promise<PortInfo[]>
  getProcesses: () => Promise<ProcessInfo[]>
  killProcess: (pid: number) => Promise<{ ok: boolean; error?: string }>
  checkToolVersion: (tool: 'node' | 'npm' | 'git' | 'python' | 'java') => Promise<string>
  getDiskSpace: () => Promise<{ drive: string; free: number; total: number }[]>
  openFileDialog: (filters?: { name: string; extensions: string[] }[]) => Promise<FileDialogResult>
  saveFileDialog: (defaultPath: string, content: string) => Promise<SaveDialogResult>
  readFile: (filePath: string) => Promise<{ content: string; error?: string }>
  writeFile: (filePath: string, content: string) => Promise<{ ok: boolean; error?: string }>
  hashFile: (filePath: string, algorithm: string) => Promise<{ hash: string; error?: string }>
  getDirectorySize: (dirPath: string) => Promise<{ size: number; error?: string }>
  sqliteQuery: (payload: SqliteQueryPayload) => Promise<SqliteQueryResult>
  sqliteTables: (dbPath: string) => Promise<{ tables: string[]; error?: string }>
  gitExec: (cwd: string, args: string[], confirmDestructive: boolean) => Promise<{ stdout: string; stderr: string; error?: string }>
  openExternal: (url: string) => Promise<void>
  showItemInFolder: (filePath: string) => Promise<void>
  onOnlineStatusChange: (callback: (online: boolean) => void) => () => void
  clipboardWrite: (text: string) => Promise<void>
  clipboardRead: () => Promise<string>
  htmlToPdf: (html: string) => Promise<{ base64: string; error?: string }>
  detectPdfEngines: () => Promise<{ name: string; available: boolean; detail: string }[]>
  runPdfEngine: (payload: { action: string; base64: string; password?: string; filename?: string; target?: string }) => Promise<{ base64?: string; text?: string; name?: string; error?: string }>
}
