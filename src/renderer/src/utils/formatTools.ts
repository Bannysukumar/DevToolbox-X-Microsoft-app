import yaml from 'js-yaml'
import { format as formatSqlLib } from 'sql-formatter'

export function formatXml(input: string): { ok: true; output: string } | { ok: false; error: string } {
  if (!input.trim()) return { ok: false, error: 'Input is empty' }
  try {
    const parser = new DOMParser()
    const doc = parser.parseFromString(input, 'application/xml')
    const errorNode = doc.querySelector('parsererror')
    if (errorNode) return { ok: false, error: errorNode.textContent || 'Invalid XML' }
    return { ok: true, output: prettyXml(doc) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'XML format failed' }
  }
}

export function minifyXml(input: string): { ok: true; output: string } | { ok: false; error: string } {
  const formatted = formatXml(input)
  if (!formatted.ok) return formatted
  return { ok: true, output: formatted.output.replace(/>\s+</g, '><').trim() }
}

function prettyXml(doc: Document): string {
  const serializer = new XMLSerializer()
  const raw = serializer.serializeToString(doc)
  let formatted = ''
  let indent = 0
  raw.replace(/(>)(<)(\/*)/g, '$1\n$2$3').split('\n').forEach((node) => {
    if (node.match(/^<\/\w/)) indent = Math.max(indent - 1, 0)
    formatted += `${'  '.repeat(indent)}${node}\n`
    if (node.match(/^<\w[^>]*[^/]>.*$/)) indent += 1
  })
  return formatted.trim()
}

export function formatYaml(input: string): { ok: true; output: string } | { ok: false; error: string } {
  try {
    const parsed = yaml.load(input)
    return { ok: true, output: yaml.dump(parsed, { lineWidth: 100 }) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Invalid YAML' }
  }
}

export function yamlToJson(input: string): { ok: true; output: string } | { ok: false; error: string } {
  try {
    const parsed = yaml.load(input)
    return { ok: true, output: JSON.stringify(parsed, null, 2) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Invalid YAML' }
  }
}

export function jsonToYaml(input: string): { ok: true; output: string } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(input)
    return { ok: true, output: yaml.dump(parsed, { lineWidth: 100 }) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Invalid JSON' }
  }
}

export function formatSql(input: string): { ok: true; output: string } | { ok: false; error: string } {
  if (!input.trim()) return { ok: false, error: 'Input is empty' }
  try {
    return { ok: true, output: formatSqlLib(input, { language: 'sql' }) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'SQL format failed' }
  }
}

export function minifySql(input: string): string {
  return input.replace(/\s+/g, ' ').trim()
}

export function formatHtml(input: string): string {
  // Lightweight HTML pretty-print (not a full parser)
  let indent = 0
  return input
    .replace(/>\s+</g, '><')
    .replace(/</g, '\n<')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      if (line.match(/^<\//)) indent = Math.max(indent - 1, 0)
      const out = `${'  '.repeat(indent)}${line}`
      if (line.match(/^<[^!/][^>]*[^/]>$/)) indent += 1
      return out
    })
    .join('\n')
    .trim()
}

export function minifyCss(input: string): string {
  return input
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,])\s*/g, '$1')
    .trim()
}

export function minifyJs(input: string): string {
  return input
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

export function minifyHtml(input: string): string {
  return input.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim()
}

export function buildSqlInsert(table: string, rowsJson: string): { ok: true; output: string } | { ok: false; error: string } {
  try {
    const rows = JSON.parse(rowsJson)
    if (!Array.isArray(rows) || rows.length === 0) return { ok: false, error: 'Provide a non-empty JSON array of objects' }
    const keys = Object.keys(rows[0])
    const values = rows
      .map((row: Record<string, unknown>) => `(${keys.map((k) => sqlLiteral(row[k])).join(', ')})`)
      .join(',\n')
    return {
      ok: true,
      output: `INSERT INTO ${sanitizeIdent(table)} (${keys.map(sanitizeIdent).join(', ')})\nVALUES\n${values};`
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Failed to build INSERT' }
  }
}

export function buildCreateTable(table: string, columnsJson: string): { ok: true; output: string } | { ok: false; error: string } {
  try {
    const columns = JSON.parse(columnsJson) as { name: string; type: string; nullable?: boolean; primaryKey?: boolean }[]
    if (!Array.isArray(columns) || columns.length === 0) return { ok: false, error: 'Provide column definitions as JSON array' }
    const lines = columns.map((c) => {
      const parts = [`  ${sanitizeIdent(c.name)} ${c.type || 'TEXT'}`]
      if (c.primaryKey) parts.push('PRIMARY KEY')
      if (c.nullable === false) parts.push('NOT NULL')
      return parts.join(' ')
    })
    return { ok: true, output: `CREATE TABLE ${sanitizeIdent(table)} (\n${lines.join(',\n')}\n);` }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Failed to build CREATE TABLE' }
  }
}

function sanitizeIdent(value: string): string {
  return `"${String(value).replace(/"/g, '""')}"`
}

function sqlLiteral(value: unknown): string {
  if (value === null || value === undefined) return 'NULL'
  if (typeof value === 'number' || typeof value === 'bigint') return String(value)
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  return `'${String(value).replace(/'/g, "''")}'`
}

export const SQL_TYPES = [
  { name: 'INTEGER', description: 'Whole numbers' },
  { name: 'BIGINT', description: 'Large whole numbers' },
  { name: 'REAL / FLOAT', description: 'Floating point numbers' },
  { name: 'NUMERIC / DECIMAL', description: 'Exact numeric values' },
  { name: 'TEXT / VARCHAR', description: 'Variable-length text' },
  { name: 'CHAR', description: 'Fixed-length text' },
  { name: 'BOOLEAN', description: 'True/false values' },
  { name: 'DATE', description: 'Calendar date' },
  { name: 'TIMESTAMP', description: 'Date and time' },
  { name: 'BLOB', description: 'Binary data' },
  { name: 'JSON', description: 'JSON documents (engine-specific)' },
  { name: 'UUID', description: 'Universally unique identifier' }
]
