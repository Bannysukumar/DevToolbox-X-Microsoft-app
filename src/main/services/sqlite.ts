import type { SqliteQueryPayload, SqliteQueryResult } from '../../shared/types'
import { isSafeSqlReadOnly } from '../../shared/validators/ipc'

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
    // Optional native dependency — install/rebuild better-sqlite3 for full SQLite support
    const mod = await import('better-sqlite3').catch(() => null)
    if (!mod?.default) {
      return {
        columns: [],
        rows: [],
        error:
          'SQLite viewer requires the optional better-sqlite3 native module. Run: npm i better-sqlite3 && npx electron-rebuild -f -w better-sqlite3'
      }
    }
    const Database = mod.default
    const db = new Database(payload.dbPath, { readonly: !payload.allowWrite, fileMustExist: true })
    try {
      const stmt = db.prepare(payload.sql)
      if (stmt.reader) {
        const rows = stmt.all() as Record<string, unknown>[]
        const columns = rows.length > 0 ? Object.keys(rows[0]) : []
        return { columns, rows }
      }
      const info = stmt.run()
      return { columns: [], rows: [], changes: info.changes }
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
    const mod = await import('better-sqlite3').catch(() => null)
    if (!mod?.default) {
      return {
        tables: [],
        error:
          'SQLite viewer requires the optional better-sqlite3 native module. Run: npm i better-sqlite3 && npx electron-rebuild -f -w better-sqlite3'
      }
    }
    const Database = mod.default
    const db = new Database(dbPath, { readonly: true, fileMustExist: true })
    try {
      const rows = db
        .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name`)
        .all() as { name: string }[]
      return { tables: rows.map((r) => r.name) }
    } finally {
      db.close()
    }
  } catch (error) {
    return { tables: [], error: error instanceof Error ? error.message : 'Failed to list tables' }
  }
}
