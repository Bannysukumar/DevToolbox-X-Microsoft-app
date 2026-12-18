import { describe, expect, it } from 'vitest'
import { csvToJson, formatJson, jsonToCsv, minifyJson, validateJson, diffJson } from '../../src/renderer/src/utils/jsonTools'

describe('json tools', () => {
  it('formats and minifies JSON', () => {
    const pretty = formatJson('{"a":1}')
    expect(pretty.ok).toBe(true)
    if (pretty.ok) expect(pretty.output).toContain('\n')
    const mini = minifyJson('{\n  "a": 1\n}')
    expect(mini.ok).toBe(true)
    if (mini.ok) expect(mini.output).toBe('{"a":1}')
  })

  it('validates invalid JSON with error', () => {
    const result = validateJson('{bad')
    expect(result.valid).toBe(false)
    expect(result.error).toBeTruthy()
  })

  it('converts json <-> csv', () => {
    const csv = jsonToCsv('[{"name":"Ada","role":"Eng"}]')
    expect(csv.ok).toBe(true)
    if (csv.ok) {
      expect(csv.output).toContain('name,role')
      const json = csvToJson(csv.output, true)
      expect(json.ok).toBe(true)
    }
  })

  it('diffs JSON documents', () => {
    const result = diffJson('{"a":1}', '{"a":2,"b":3}')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.changes.length).toBeGreaterThan(0)
  })
})
