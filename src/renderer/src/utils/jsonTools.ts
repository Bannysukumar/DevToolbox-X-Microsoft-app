export interface JsonValidationResult {
  valid: boolean
  error?: string
  line?: number
  column?: number
  parsed?: unknown
}

export function validateJson(input: string): JsonValidationResult {
  if (!input.trim()) return { valid: false, error: 'Input is empty' }
  try {
    const parsed = JSON.parse(input)
    return { valid: true, parsed }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid JSON'
    const match = /position\s+(\d+)/i.exec(message)
    if (match) {
      const pos = Number(match[1])
      const { line, column } = positionToLineCol(input, pos)
      return { valid: false, error: message, line, column }
    }
    return { valid: false, error: message }
  }
}

export function formatJson(input: string, spaces = 2): { ok: true; output: string } | { ok: false; error: string; line?: number; column?: number } {
  const result = validateJson(input)
  if (!result.valid) {
    return { ok: false, error: result.error || 'Invalid JSON', line: result.line, column: result.column }
  }
  return { ok: true, output: JSON.stringify(result.parsed, null, spaces) }
}

export function minifyJson(input: string): { ok: true; output: string } | { ok: false; error: string } {
  const result = validateJson(input)
  if (!result.valid) return { ok: false, error: result.error || 'Invalid JSON' }
  return { ok: true, output: JSON.stringify(result.parsed) }
}

export function jsonToCsv(
  input: string,
  delimiter = ','
): { ok: true; output: string } | { ok: false; error: string } {
  const result = validateJson(input)
  if (!result.valid) return { ok: false, error: result.error || 'Invalid JSON' }
  if (!Array.isArray(result.parsed)) {
    return { ok: false, error: 'JSON root must be an array of objects' }
  }
  const rows = result.parsed as Record<string, unknown>[]
  if (rows.length === 0) return { ok: true, output: '' }
  const keys = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row || {}).forEach((k) => set.add(k))
      return set
    }, new Set<string>())
  )
  const escape = (value: unknown) => {
    const str =
      value === null || value === undefined
        ? ''
        : typeof value === 'object'
          ? JSON.stringify(value)
          : String(value)
    if (str.includes('"') || str.includes(delimiter) || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }
  const lines = [keys.join(delimiter), ...rows.map((row) => keys.map((k) => escape(row?.[k])).join(delimiter))]
  return { ok: true, output: lines.join('\n') }
}

export function csvToJson(
  input: string,
  hasHeaders = true
): { ok: true; output: string } | { ok: false; error: string } {
  if (!input.trim()) return { ok: false, error: 'Input is empty' }
  const lines = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter((l) => l.length > 0)
  if (lines.length === 0) return { ok: false, error: 'No CSV rows found' }

  const parseLine = (line: string): string[] => {
    const result: string[] = []
    let current = ''
    let inQuotes = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          current += '"'
          i++
        } else if (ch === '"') {
          inQuotes = false
        } else {
          current += ch
        }
      } else if (ch === '"') {
        inQuotes = true
      } else if (ch === ',') {
        result.push(current)
        current = ''
      } else {
        current += ch
      }
    }
    result.push(current)
    return result
  }

  const rows = lines.map(parseLine)
  if (hasHeaders) {
    const headers = rows[0]
    const data = rows.slice(1).map((row) => {
      const obj: Record<string, string> = {}
      headers.forEach((h, i) => {
        obj[h || `col_${i + 1}`] = row[i] ?? ''
      })
      return obj
    })
    return { ok: true, output: JSON.stringify(data, null, 2) }
  }

  return {
    ok: true,
    output: JSON.stringify(
      rows.map((row) => Object.fromEntries(row.map((v, i) => [`col_${i + 1}`, v]))),
      null,
      2
    )
  }
}

export function diffJson(left: string, right: string): { ok: true; changes: DiffChange[] } | { ok: false; error: string } {
  const a = validateJson(left)
  const b = validateJson(right)
  if (!a.valid) return { ok: false, error: `Left JSON: ${a.error}` }
  if (!b.valid) return { ok: false, error: `Right JSON: ${b.error}` }
  const changes: DiffChange[] = []
  walkDiff('', a.parsed, b.parsed, changes)
  return { ok: true, changes }
}

export interface DiffChange {
  path: string
  type: 'added' | 'removed' | 'modified'
  before?: unknown
  after?: unknown
}

function walkDiff(path: string, left: unknown, right: unknown, out: DiffChange[]) {
  if (Object.is(left, right)) return
  if (typeof left !== typeof right || left === null || right === null || Array.isArray(left) !== Array.isArray(right)) {
    out.push({ path: path || '/', type: 'modified', before: left, after: right })
    return
  }
  if (typeof left !== 'object') {
    out.push({ path: path || '/', type: 'modified', before: left, after: right })
    return
  }
  const leftObj = left as Record<string, unknown>
  const rightObj = right as Record<string, unknown>
  const keys = new Set([...Object.keys(leftObj), ...Object.keys(rightObj)])
  for (const key of keys) {
    const next = path ? `${path}.${key}` : key
    if (!(key in leftObj)) out.push({ path: next, type: 'added', after: rightObj[key] })
    else if (!(key in rightObj)) out.push({ path: next, type: 'removed', before: leftObj[key] })
    else walkDiff(next, leftObj[key], rightObj[key], out)
  }
}

function positionToLineCol(text: string, position: number): { line: number; column: number } {
  const slice = text.slice(0, position)
  const lines = slice.split(/\n/)
  return { line: lines.length, column: lines[lines.length - 1].length + 1 }
}
