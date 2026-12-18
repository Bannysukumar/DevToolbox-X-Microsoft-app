import { BrowserWindow, clipboard, dialog, ipcMain, shell, app, net } from 'electron'
import fs from 'fs/promises'
import { performHttpRequest, lookupDns, getPublicIp, inspectSsl } from '../services/network'
import { querySqlite, listSqliteTables } from '../services/sqlite'
import { runGit } from '../services/git'
import {
  checkToolVersion,
  getDirectorySize,
  getDiskSpace,
  getPorts,
  getProcesses,
  getSystemInfo,
  hashFile,
  killProcess
} from '../system/systemInfo'
import type { HttpRequestPayload, SqliteQueryPayload } from '../../shared/types'
import {
  assertClipboardText,
  assertHostname,
  assertHttpUrl,
  assertSafeFilePath,
  assertTextContent,
  maskEnvVars,
  MAX_TEXT_FILE_BYTES
} from '../security/guards'

function dialogParent(fallback: BrowserWindow): BrowserWindow {
  return BrowserWindow.getFocusedWindow() || fallback
}

let handlersRegistered = false

export function registerIpcHandlers(mainWindow: BrowserWindow): void {
  if (handlersRegistered) return
  handlersRegistered = true

  ipcMain.handle('app:getVersion', () => app.getVersion())
  ipcMain.handle('app:getOnlineStatus', () => net.isOnline())
  ipcMain.handle('system:getInfo', () => getSystemInfo())

  ipcMain.handle('system:getEnv', () => maskEnvVars(process.env))
  ipcMain.handle('system:getPorts', () => getPorts())
  ipcMain.handle('system:getProcesses', () => getProcesses())

  ipcMain.handle('system:killProcess', (_e, pid: number) => {
    if (!Number.isInteger(pid) || pid <= 0) {
      return { ok: false, error: 'Invalid PID' }
    }
    return killProcess(pid)
  })

  ipcMain.handle('system:checkToolVersion', (_e, tool: 'node' | 'npm' | 'git' | 'python' | 'java') => {
    const allowed = new Set(['node', 'npm', 'git', 'python', 'java'])
    if (!allowed.has(tool)) return 'Unsupported tool'
    return checkToolVersion(tool)
  })

  ipcMain.handle('system:getDiskSpace', () => getDiskSpace())

  ipcMain.handle('system:hashFile', async (_e, filePath: string, algorithm: string) => {
    try {
      const safePath = assertSafeFilePath(filePath)
      return await hashFile(safePath, String(algorithm || 'sha256'))
    } catch (error) {
      return { hash: '', error: error instanceof Error ? error.message : 'Hash failed' }
    }
  })

  ipcMain.handle('system:getDirectorySize', async (_e, dirPath: string) => {
    try {
      return await getDirectorySize(assertSafeFilePath(dirPath))
    } catch (error) {
      return { size: 0, error: error instanceof Error ? error.message : 'Failed' }
    }
  })

  ipcMain.handle('network:httpRequest', (_e, payload: HttpRequestPayload) => {
    if (!payload || typeof payload !== 'object') {
      return {
        ok: false,
        status: 0,
        statusText: 'Error',
        headers: {},
        body: '',
        size: 0,
        durationMs: 0,
        error: 'Invalid request payload'
      }
    }
    return performHttpRequest(payload)
  })

  ipcMain.handle('network:dnsLookup', (_e, hostname: string) => {
    try {
      return lookupDns(assertHostname(hostname))
    } catch (error) {
      return { hostname: '', addresses: [], error: error instanceof Error ? error.message : 'DNS failed' }
    }
  })

  ipcMain.handle('network:getPublicIp', () => getPublicIp())

  ipcMain.handle('network:inspectSsl', (_e, hostname: string, port?: number) => {
    try {
      const host = assertHostname(hostname)
      const safePort = typeof port === 'number' && port > 0 && port < 65536 ? port : 443
      return inspectSsl(host, safePort)
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'SSL inspect failed' }
    }
  })

  ipcMain.handle('dialog:openFile', async (_e, filters?: { name: string; extensions: string[] }[]) => {
    const result = await dialog.showOpenDialog(dialogParent(mainWindow), {
      properties: ['openFile'],
      filters: Array.isArray(filters) ? filters : [{ name: 'All Files', extensions: ['*'] }]
    })
    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true, filePaths: [] }
    }
    try {
      const filePath = result.filePaths[0]
      const stat = await fs.stat(filePath)
      if (stat.size > MAX_TEXT_FILE_BYTES) {
        return { canceled: false, filePaths: result.filePaths, content: undefined }
      }
      const content = await fs.readFile(filePath, 'utf8')
      return { canceled: false, filePaths: result.filePaths, content }
    } catch {
      return { canceled: false, filePaths: result.filePaths }
    }
  })

  ipcMain.handle('dialog:saveFile', async (_e, defaultPath: string, content: string) => {
    try {
      const safeContent = assertTextContent(content)
      const result = await dialog.showSaveDialog(dialogParent(mainWindow), {
        defaultPath: typeof defaultPath === 'string' ? defaultPath : 'export.txt'
      })

      if (result.canceled || !result.filePath) {
        return { canceled: true }
      }
      await fs.writeFile(result.filePath, safeContent, 'utf8')
      return { canceled: false, filePath: result.filePath }
    } catch (error) {
      throw new Error(error instanceof Error ? error.message : 'Failed to save file')
    }
  })

  ipcMain.handle('fs:readFile', async (_e, filePath: string) => {
    try {
      const safePath = assertSafeFilePath(filePath)
      const stat = await fs.stat(safePath)
      if (stat.size > MAX_TEXT_FILE_BYTES) {
        return { content: '', error: `File exceeds ${MAX_TEXT_FILE_BYTES} byte text limit` }
      }
      const content = await fs.readFile(safePath, 'utf8')
      return { content }
    } catch (error) {
      return { content: '', error: error instanceof Error ? error.message : 'Read failed' }
    }
  })

  ipcMain.handle('fs:writeFile', async (_e, filePath: string, content: string) => {
    try {
      const safePath = assertSafeFilePath(filePath)
      const safeContent = assertTextContent(content)
      await fs.writeFile(safePath, safeContent, 'utf8')
      return { ok: true }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'Write failed' }
    }
  })

  ipcMain.handle('sqlite:query', (_e, payload: SqliteQueryPayload) => {
    if (!payload || typeof payload !== 'object') {
      return { columns: [], rows: [], error: 'Invalid SQLite payload' }
    }
    try {
      assertSafeFilePath(payload.dbPath)
    } catch (error) {
      return { columns: [], rows: [], error: error instanceof Error ? error.message : 'Invalid db path' }
    }
    return querySqlite(payload)
  })

  ipcMain.handle('sqlite:tables', (_e, dbPath: string) => {
    try {
      return listSqliteTables(assertSafeFilePath(dbPath))
    } catch (error) {
      return { tables: [], error: error instanceof Error ? error.message : 'Invalid db path' }
    }
  })

  ipcMain.handle(
    'git:exec',
    (_e, cwd: string, args: string[], confirmDestructive: boolean) => {
      try {
        const safeCwd = assertSafeFilePath(cwd)
        if (!Array.isArray(args) || args.some((a) => typeof a !== 'string')) {
          return { stdout: '', stderr: '', error: 'Invalid git args' }
        }
        return runGit(safeCwd, args, Boolean(confirmDestructive))
      } catch (error) {
        return { stdout: '', stderr: '', error: error instanceof Error ? error.message : 'Git failed' }
      }
    }
  )

  ipcMain.handle('shell:openExternal', async (_e, url: string) => {
    const safeUrl = assertHttpUrl(url)
    await shell.openExternal(safeUrl)
  })

  ipcMain.handle('shell:showItemInFolder', (_e, filePath: string) => {
    shell.showItemInFolder(assertSafeFilePath(filePath))
  })

  ipcMain.handle('clipboard:write', (_e, text: string) => {
    clipboard.writeText(assertClipboardText(text))
  })

  ipcMain.handle('clipboard:read', () => clipboard.readText())

  const interval = setInterval(() => {
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send('app:onlineStatus', net.isOnline())
    }
  }, 5000)

  mainWindow.on('closed', () => clearInterval(interval))
}
