import { contextBridge, ipcRenderer } from 'electron'
import type { ElectronAPI, HttpRequestPayload, SqliteQueryPayload } from '../shared/types'

const api: ElectronAPI = {
  getAppVersion: () => ipcRenderer.invoke('app:getVersion'),
  getOnlineStatus: () => ipcRenderer.invoke('app:getOnlineStatus'),
  getSystemInfo: () => ipcRenderer.invoke('system:getInfo'),
  httpRequest: (payload: HttpRequestPayload) => ipcRenderer.invoke('network:httpRequest', payload),
  dnsLookup: (hostname: string) => ipcRenderer.invoke('network:dnsLookup', hostname),
  pingHost: (hostname: string) => ipcRenderer.invoke('network:pingHost', hostname),
  tracerouteHost: (hostname: string) => ipcRenderer.invoke('network:tracerouteHost', hostname),
  readHostsFile: () => ipcRenderer.invoke('system:readHostsFile'),
  getPublicIp: () => ipcRenderer.invoke('network:getPublicIp'),
  inspectSsl: (hostname: string, port?: number) =>
    ipcRenderer.invoke('network:inspectSsl', hostname, port),
  getEnvVars: () => ipcRenderer.invoke('system:getEnv'),
  getPorts: () => ipcRenderer.invoke('system:getPorts'),
  getProcesses: () => ipcRenderer.invoke('system:getProcesses'),
  killProcess: (pid: number) => ipcRenderer.invoke('system:killProcess', pid),
  checkToolVersion: (tool) => ipcRenderer.invoke('system:checkToolVersion', tool),
  getDiskSpace: () => ipcRenderer.invoke('system:getDiskSpace'),
  openFileDialog: (filters) => ipcRenderer.invoke('dialog:openFile', filters),
  saveFileDialog: (defaultPath, content) => ipcRenderer.invoke('dialog:saveFile', defaultPath, content),
  readFile: (filePath) => ipcRenderer.invoke('fs:readFile', filePath),
  writeFile: (filePath, content) => ipcRenderer.invoke('fs:writeFile', filePath, content),
  hashFile: (filePath, algorithm) => ipcRenderer.invoke('system:hashFile', filePath, algorithm),
  getDirectorySize: (dirPath) => ipcRenderer.invoke('system:getDirectorySize', dirPath),
  sqliteQuery: (payload: SqliteQueryPayload) => ipcRenderer.invoke('sqlite:query', payload),
  sqliteTables: (dbPath) => ipcRenderer.invoke('sqlite:tables', dbPath),
  gitExec: (cwd, args, confirmDestructive) =>
    ipcRenderer.invoke('git:exec', cwd, args, confirmDestructive),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  showItemInFolder: (filePath) => ipcRenderer.invoke('shell:showItemInFolder', filePath),
  onOnlineStatusChange: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, online: boolean) => callback(online)
    ipcRenderer.on('app:onlineStatus', listener)
    return () => ipcRenderer.removeListener('app:onlineStatus', listener)
  },
  clipboardWrite: (text) => ipcRenderer.invoke('clipboard:write', text),
  clipboardRead: () => ipcRenderer.invoke('clipboard:read'),
  htmlToPdf: (html) => ipcRenderer.invoke('pdf:htmlToPdf', html),
  detectPdfEngines: () => ipcRenderer.invoke('pdf:detectEngines'),
  runPdfEngine: (payload) => ipcRenderer.invoke('pdf:runEngine', payload)
}

contextBridge.exposeInMainWorld('electronAPI', api)
