import { app } from 'electron'
import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
import type { SqliteQueryPayload, SqliteQueryResult } from '../../shared/types'
import { isSafeSqlReadOnly } from '../../shared/validators/ipc'

type SqlJsStatic = {
  Database: new (data?: Uint8Array) => {
    exec: (sql: string) => { columns: string[]; values: unknown[][] }[]
    run: (sql: string) => void
    export: () => Uint8Array
    close: () => void
  }
}

function wasmPath(): string {
  const candidates = [
    path.join(process.resourcesPath, 'sql', 'sql-wasm.wasm'),
    path.join(app.getAppPath(), 'resources', 'sql', 'sql-wasm.wasm'),
    path.join(process.cwd(), 'resources', 'sql', 'sql-wasm.wasm'),
    path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm')
  ]
  const found = candidates.find((candidate) => fs.existsSync(candidate))
  if (!found) throw new Error('SQLite engine file is missing')
  return found
}

async function openDatabase(dbPath: string) {
  const require = createRequire(import.meta.url)
  const initSqlJs = require('sql.js') as (config?: { locateFile?: (file: string) => string }) => Promise<SqlJsStatic>
  const SQL = await initSqlJs({ locateFile: () => wasmPath() })
  if (!fs.existsSync(dbPath)) throw new Error('Database file not found')
  return new SQL.Database(fs.readFileSync(dbPath))
}

function rowsFromExec(result: { columns: string[]; values: unknown[][] }[]): { columns: string[]; rows: Record<string, unknown>[] } {
  const first = result[0]
  if (!first) return { columns: [], rows: [] }
  return {
    columns: first.columns,
    rows: first.values.map((value) => Object.fromEntries(first.columns.map((column, index) => [column, value[index]])))
  }
}

export async function querySqlite(payload: SqliteQueryPayload): Promise<SqliteQueryResult> {
  if (!payload?.dbPath || !payload?.sql) {
    return { columns: [], rows: [], error: 'Database path and SQL are required' }
  }

  if (!payload.allowWrite && !isSafeSqlReadOnly(payload.sql)) {
    return {
      columns: [],
      rows: [],
      error: 'Write queries require explicit allowWrite. Only SELECT/WITH/EXPLAIN are allowed by default.'
    }
  }

  try {
    const db = await openDatabase(payload.dbPath)
    try {
      if (!payload.allowWrite) {
        return rowsFromExec(db.exec(payload.sql))
      }
      db.run(payload.sql)
      fs.writeFileSync(payload.dbPath, Buffer.from(db.export()))
      return { columns: [], rows: [], changes: 0 }
    } finally {
      db.close()
    }
  } catch (error) {
    return {
      columns: [],
      rows: [],
      error: error instanceof Error ? error.message : 'SQLite query failed'
    }
  }
}

export async function listSqliteTables(dbPath: string): Promise<{ tables: string[]; error?: string }> {
  if (!dbPath) return { tables: [], error: 'Database path is required' }
  try {
    const db = await openDatabase(dbPath)
    try {
      const result = rowsFromExec(
        db.exec(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name`)
      )
      return { tables: result.rows.map((row) => String(row.name)) }
    } finally {
      db.close()
    }
  } catch (error) {
    return { tables: [], error: error instanceof Error ? error.message : 'Failed to list tables' }
  }
}
