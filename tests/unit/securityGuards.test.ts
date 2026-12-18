import { describe, expect, it } from 'vitest'
import {
  assertClipboardText,
  assertHostname,
  assertHttpUrl,
  assertSafeFilePath,
  assertTextContent,
  maskEnvVars
} from '../../src/main/security/guards'
import { isDestructiveGitArgs, isValidHttpMethod, sanitizeHeaders } from '../../src/shared/validators/ipc'
import { TOOLS } from '../../src/shared/constants/tools'

describe('security guards', () => {
  it('masks sensitive environment variables', () => {
    const masked = maskEnvVars({
      PATH: 'C:\\Windows',
      API_KEY: 'super-secret',
      NODE_ENV: 'test',
      DATABASE_PASSWORD: 'hunter2'
    })
    expect(masked.PATH).toBe('C:\\Windows')
    expect(masked.API_KEY).toBe('••••••••')
    expect(masked.DATABASE_PASSWORD).toBe('••••••••')
    expect(masked.NODE_ENV).toBe('test')
  })

  it('validates file paths and rejects empty values', () => {
    expect(() => assertSafeFilePath('')).toThrow()
    expect(assertSafeFilePath('C:\\temp\\a.txt')).toContain('a.txt')
  })

  it('enforces clipboard and content limits', () => {
    expect(assertClipboardText('hello')).toBe('hello')
    expect(() => assertClipboardText('x'.repeat(500_001))).toThrow()
    expect(assertTextContent('ok')).toBe('ok')
    expect(() => assertTextContent(123 as unknown as string)).toThrow()
  })

  it('validates hostnames and external http urls', () => {
    expect(assertHostname('example.com')).toBe('example.com')
    expect(assertHostname('https://example.com/path')).toBe('example.com')
    expect(() => assertHostname('')).toThrow()
    expect(assertHttpUrl('https://example.com')).toContain('https://example.com')
    expect(() => assertHttpUrl('file:///etc/passwd')).toThrow()
    expect(() => assertHttpUrl('javascript:alert(1)')).toThrow()
  })
})

describe('ipc validators', () => {
  it('accepts only allowlisted http methods', () => {
    expect(isValidHttpMethod('GET')).toBe(true)
    expect(isValidHttpMethod('TRACE')).toBe(false)
  })

  it('strips header injection characters', () => {
    const headers = sanitizeHeaders({
      Accept: 'application/json',
      Bad: 'x\r\nInjected: 1'
    })
    expect(headers.Accept).toBe('application/json')
    expect(headers.Bad).toBeUndefined()
  })

  it('detects destructive git args', () => {
    expect(isDestructiveGitArgs(['reset', '--hard'])).toBe(true)
    expect(isDestructiveGitArgs(['status'])).toBe(false)
  })
})

describe('tool catalog integrity', () => {
  it('has unique tool ids and required metadata', () => {
    const ids = TOOLS.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const tool of TOOLS) {
      expect(tool.name.length).toBeGreaterThan(0)
      expect(tool.description.length).toBeGreaterThan(0)
      expect(tool.keywords.length).toBeGreaterThan(0)
    }
  })
})
