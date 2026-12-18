import { useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Badge } from '@/components/ui/Badge'
import { useAppStore } from '@/stores/appStore'
import { buildCreateTable, buildSqlInsert, formatSql, minifySql, SQL_TYPES } from '@/utils/formatTools'
import { csvToJson } from '@/utils/jsonTools'

export function SqlFormatterTool() {
  const [input, setInput] = useState('select id,name from users where active=1 order by name')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useAppStore((s) => s.recordOperation)
  return (
    <ToolShell toolId="sql-formatter" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      <div className="mb-3 flex gap-2">
        <Button size="sm" onClick={() => {
          const r = formatSql(input)
          if (!r.ok) { setError(r.error); setOutput(''); return }
          setError(''); setOutput(r.output); record()
        }}>Format</Button>
        <Button size="sm" variant="secondary" onClick={() => { setError(''); setOutput(minifySql(input)); record() }}>Minify</Button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[280px]" />
        <Textarea value={output || error} readOnly className="min-h-[280px]" />
      </div>
    </ToolShell>
  )
}

export function SqlBuilderTool() {
  const [table, setTable] = useState('users')
  const [columns, setColumns] = useState('[{"name":"id","type":"INTEGER","primaryKey":true},{"name":"email","type":"TEXT","nullable":false}]')
  const [rows, setRows] = useState('[{"id":1,"email":"ada@example.com"}]')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  return (
    <ToolShell toolId="sql-builder" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      <Input value={table} onChange={(e) => setTable(e.target.value)} className="mb-3" placeholder="Table name" />
      <div className="mb-3 grid gap-3 lg:grid-cols-2">
        <Textarea value={columns} onChange={(e) => setColumns(e.target.value)} className="min-h-[180px]" />
        <Textarea value={rows} onChange={(e) => setRows(e.target.value)} className="min-h-[180px]" />
      </div>
      <div className="mb-3 flex gap-2">
        <Button size="sm" onClick={() => {
          const r = buildCreateTable(table, columns)
          if (!r.ok) { setError(r.error); setOutput(''); return }
          setError(''); setOutput(r.output)
        }}>CREATE TABLE</Button>
        <Button size="sm" variant="secondary" onClick={() => {
          const r = buildSqlInsert(table, rows)
          if (!r.ok) { setError(r.error); setOutput(''); return }
          setError(''); setOutput(r.output)
        }}>INSERT</Button>
      </div>
      <Textarea value={output || error} readOnly className="min-h-[200px]" />
    </ToolShell>
  )
}

export function SqlReferenceTool() {
  return (
    <ToolShell toolId="sql-reference" output={JSON.stringify(SQL_TYPES, null, 2)} status="success">
      <div className="grid gap-2 md:grid-cols-2">
        {SQL_TYPES.map((t) => (
          <div key={t.name} className="surface-card p-3">
            <div className="font-semibold">{t.name}</div>
            <div className="text-sm text-muted-foreground">{t.description}</div>
          </div>
        ))}
      </div>
    </ToolShell>
  )
}

export function JsonSqlTool() {
  const [table, setTable] = useState('items')
  const [input, setInput] = useState('[{"id":1,"name":"Ada"}]')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  return (
    <ToolShell toolId="json-sql" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      <Input value={table} onChange={(e) => setTable(e.target.value)} className="mb-3" />
      <Button className="mb-3" size="sm" onClick={() => {
        const r = buildSqlInsert(table, input)
        if (!r.ok) { setError(r.error); setOutput(''); return }
        setError(''); setOutput(r.output)
      }}>JSON → SQL INSERT</Button>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[240px]" />
        <Textarea value={output || error} readOnly className="min-h-[240px]" />
      </div>
    </ToolShell>
  )
}

export function SqliteViewerTool() {
  const [dbPath, setDbPath] = useState('')
  const [tables, setTables] = useState<string[]>([])
  const [sql, setSql] = useState('SELECT name FROM sqlite_master WHERE type="table"')
  const [allowWrite, setAllowWrite] = useState(false)
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const record = useAppStore((s) => s.recordOperation)

  const pickDb = async () => {
    if (!window.electronAPI) return
    const result = await window.electronAPI.openFileDialog([{ name: 'SQLite', extensions: ['db', 'sqlite', 'sqlite3'] }])
    if (result.canceled || !result.filePaths[0]) return
    setDbPath(result.filePaths[0])
    const listed = await window.electronAPI.sqliteTables(result.filePaths[0])
    if (listed.error) setError(listed.error)
    else { setTables(listed.tables); setError('') }
  }

  const run = async () => {
    if (!window.electronAPI || !dbPath) { setError('Select a SQLite database first'); return }
    const result = await window.electronAPI.sqliteQuery({ dbPath, sql, allowWrite })
    if (result.error) { setError(result.error); setOutput(''); return }
    setError('')
    setOutput(JSON.stringify({ columns: result.columns, rows: result.rows, changes: result.changes }, null, 2))
    record()
  }

  return (
    <ToolShell toolId="sqlite-viewer" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      <Badge variant="warning" className="mb-3">Read-only by default. Enable writes explicitly.</Badge>
      <div className="mb-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={pickDb}>Open SQLite File</Button>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={allowWrite} onChange={(e) => setAllowWrite(e.target.checked)} /> Allow write queries</label>
        <Button size="sm" variant="secondary" onClick={run}>Run Query</Button>
      </div>
      <div className="mb-2 text-xs text-muted-foreground">{dbPath || 'No database selected'}</div>
      {tables.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {tables.map((t) => (
            <Button key={t} size="sm" variant="outline" onClick={() => setSql(`SELECT * FROM "${t}" LIMIT 100`)}>{t}</Button>
          ))}
        </div>
      )}
      <Textarea value={sql} onChange={(e) => setSql(e.target.value)} className="mb-3 min-h-[120px] font-mono" />
      <Textarea value={output || error} readOnly className="min-h-[260px]" />
    </ToolShell>
  )
}

export function CsvImportTool() {
  const [input, setInput] = useState('id,name\n1,Ada\n2,Grace')
  const result = csvToJson(input, true)
  return (
    <ToolShell toolId="csv-import" output={result.ok ? result.output : result.error} status={result.ok ? 'success' : 'error'}>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[300px]" />
        <Textarea value={result.ok ? result.output : result.error} readOnly className="min-h-[300px]" />
      </div>
    </ToolShell>
  )
}
