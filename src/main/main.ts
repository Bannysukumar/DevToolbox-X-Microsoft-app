import { app, BrowserWindow, ipcMain, shell, clipboard, net, dialog, protocol, session } from 'electron'
import path from 'path'
import { fileURLToPath } from 'url'
import { registerIpcHandlers } from './ipc'
import { createMainWindow } from './windows/mainWindow'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

let mainWindow: BrowserWindow | null = null

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })
}

function applySessionSecurity(): void {
  const ses = session.defaultSession

  ses.setPermissionRequestHandler((_wc, permission, callback) => {
    const allowed = new Set(['clipboard-read', 'clipboard-sanitized-write', 'media'])
    callback(allowed.has(permission))
  })

  // Production CSP reinforcement (HTML meta already present for renderer)
  if (app.isPackaged) {
    ses.webRequest.onHeadersReceived((details, callback) => {
      const headers = { ...details.responseHeaders }
      headers['Content-Security-Policy'] = [
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' https: wss:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
      ]
      callback({ responseHeaders: headers })
    })
  }
}

app.whenReady().then(() => {
  applySessionSecurity()

  protocol.registerFileProtocol('app', (request, callback) => {
    const url = request.url.replace('app://', '')
    callback({ path: path.normalize(path.join(__dirname, url)) })
  })

  mainWindow = createMainWindow()
  registerIpcHandlers(mainWindow)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow()
    }
  })
})


app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  contents.on('will-navigate', (event, navigationUrl) => {
    try {
      const parsed = new URL(navigationUrl)
      const devServerUrl = process.env.VITE_DEV_SERVER_URL
      const isDevServer =
        !app.isPackaged &&
        Boolean(devServerUrl) &&
        Boolean(devServerUrl && navigationUrl.startsWith(devServerUrl))
      const isLocalFile = parsed.protocol === 'file:'
      if (!isDevServer && !isLocalFile) {
        event.preventDefault()
      }
    } catch {
      event.preventDefault()
    }
  })

  contents.on('will-attach-webview', (event) => {
    event.preventDefault()
  })
})

export { clipboard, dialog, net, ipcMain, shell }
