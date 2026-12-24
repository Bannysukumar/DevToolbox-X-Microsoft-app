import os from 'os'
import { app } from 'electron'
import { execFile } from 'child_process'
import { promisify } from 'util'
import fs from 'fs/promises'
import path from 'path'
import crypto from 'crypto'
import type { PortInfo, ProcessInfo, SystemInfo } from '../../shared/types'

const execFileAsync = promisify(execFile)

export function getSystemInfo(): SystemInfo {
  return {
    platform: os.platform(),
    arch: os.arch(),
    release: os.release(),
    hostname: os.hostname(),
    cpus: os.cpus().length,
    totalMemory: os.totalmem(),
    freeMemory: os.freemem(),
    uptime: os.uptime(),
    nodeVersion: process.versions.node,
    electronVersion: process.versions.electron || '',
    appVersion: app.getVersion()
  }
}

export async function getPorts(): Promise<PortInfo[]> {
  if (process.platform !== 'win32') return []
  try {
    const { stdout } = await execFileAsync('netstat', ['-ano', '-p', 'tcp'], {
      windowsHide: true,
      timeout: 10000,
      maxBuffer: 5 * 1024 * 1024
    })
    const lines = stdout.split(/\r?\n/).slice(4)
    const ports: PortInfo[] = []
    for (const line of lines) {
      const parts = line.trim().split(/\s+/)
      if (parts.length < 5) continue
      const local = parts[1]
      const state = parts[3]
      const pid = Number(parts[4])
      const [localAddress, localPortStr] = splitHostPort(local)
      const localPort = Number(localPortStr)
      if (!Number.isFinite(localPort)) continue
      ports.push({
        protocol: 'TCP',
        localAddress,
        localPort,
        state,
        pid: Number.isFinite(pid) ? pid : undefined
      })
    }
    return ports
  } catch {
    return []
  }
}

function splitHostPort(value: string): [string, string] {
  if (value.startsWith('[')) {
    const end = value.indexOf(']')
    return [value.slice(0, end + 1), value.slice(end + 2)]
  }
  const idx = value.lastIndexOf(':')
  return [value.slice(0, idx), value.slice(idx + 1)]
}

export async function getProcesses(): Promise<ProcessInfo[]> {
  if (process.platform !== 'win32') return []
  try {
    const { stdout } = await execFileAsync(
      'tasklist',
      ['/FO', 'CSV', '/NH'],
      { windowsHide: true, timeout: 10000, maxBuffer: 5 * 1024 * 1024 }
    )
    return stdout
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const cols = line.match(/(".*?"|[^",]+)(?=\s*,|\s*$)/g)?.map((c) => c.replace(/^"|"$/g, '')) || []
        return {
          name: cols[0] || 'unknown',
          pid: Number(cols[1]) || 0,
          memory: parseMemory(cols[4] || '0')
        }
      })
      .filter((p) => p.pid > 0)
  } catch {
    return []
  }
}

function parseMemory(value: string): number {
  const digits = value.replace(/[^\d]/g, '')
  return Number(digits) || 0
}

export async function killProcess(pid: number): Promise<{ ok: boolean; error?: string }> {
  if (!Number.isInteger(pid) || pid <= 0) {
    return { ok: false, error: 'Invalid PID' }
  }
  if (pid === process.pid) {
    return { ok: false, error: 'Refusing to terminate the current application process' }
  }
  try {
    await execFileAsync('taskkill', ['/PID', String(pid)], {
      windowsHide: true,
      timeout: 10000
    })
    return { ok: true }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Failed to terminate process' }
  }
}

export async function checkToolVersion(
  tool: 'node' | 'npm' | 'git' | 'python' | 'java'
): Promise<string> {
  const commands: Record<typeof tool, [string, string[]]> = {
    node: ['node', ['-v']],
    npm: ['npm', ['-v']],
    git: ['git', ['--version']],
    python: ['python', ['--version']],
    java: ['java', ['-version']]
  }
  const [cmd, args] = commands[tool]
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, {
      windowsHide: true,
      timeout: 8000
    })
    return (stdout || stderr).trim()
  } catch (error) {
    return error instanceof Error ? `Not found: ${error.message}` : 'Not found'
  }
}

export async function getDiskSpace(): Promise<{ drive: string; free: number; total: number }[]> {
  if (process.platform !== 'win32') return []
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-Command', 'Get-CimInstance Win32_LogicalDisk | Select-Object DeviceID,FreeSpace,Size | ConvertTo-Json -Compress'],
      { windowsHide: true, timeout: 15000 }
    )
    const parsed = JSON.parse(stdout.trim() || '[]') as
      | { DeviceID?: string; FreeSpace?: number; Size?: number }
      | { DeviceID?: string; FreeSpace?: number; Size?: number }[]
    const rows = Array.isArray(parsed) ? parsed : [parsed]
    return rows
      .map((row) => {
        const drive = String(row.DeviceID || '')
        const free = Number(row.FreeSpace)
        const total = Number(row.Size)
        if (!drive || !Number.isFinite(free) || !Number.isFinite(total) || total <= 0) return null
        return { drive, free, total }
      })
      .filter((v): v is { drive: string; free: number; total: number } => Boolean(v))
  } catch {
    return []
  }
}

export async function hashFile(
  filePath: string,
  algorithm: string
): Promise<{ hash: string; error?: string }> {
  const allowed = new Set(['md5', 'sha1', 'sha256', 'sha384', 'sha512'])
  const algo = algorithm.toLowerCase()
  if (!allowed.has(algo)) return { hash: '', error: 'Unsupported algorithm' }
  try {
    const data = await fs.readFile(filePath)
    const hash = crypto.createHash(algo).update(data).digest('hex')
    return { hash }
  } catch (error) {
    return { hash: '', error: error instanceof Error ? error.message : 'Failed to hash file' }
  }
}

export async function getDirectorySize(dirPath: string): Promise<{ size: number; error?: string }> {
  try {
    const size = await walkSize(dirPath, 0, 0)
    return { size }
  } catch (error) {
    return { size: 0, error: error instanceof Error ? error.message : 'Failed to analyze directory' }
  }
}

async function walkSize(dir: string, total: number, depth: number): Promise<number> {
  if (depth > 12) return total
  const entries = await fs.readdir(dir, { withFileTypes: true })
  let sum = total
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    try {
      if (entry.isDirectory()) {
        sum = await walkSize(full, sum, depth + 1)
      } else if (entry.isFile()) {
        const stat = await fs.stat(full)
        sum += stat.size
      }
    } catch {
      // skip inaccessible
    }
    if (sum > 50 * 1024 * 1024 * 1024) break
  }
  return sum
}
