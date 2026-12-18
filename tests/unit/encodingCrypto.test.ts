import { describe, expect, it } from 'vitest'
import { decodeBase64, decodeJwt, encodeBase64, encodeUrl, decodeUrl } from '../../src/renderer/src/utils/encodingTools'
import { generateUuid, hashText, isValidUuid, hmacText, validateHmac } from '../../src/renderer/src/utils/cryptoTools'
import { testRegex, countText } from '../../src/renderer/src/utils/textTools'
import { inspectUrl } from '../../src/renderer/src/utils/urlTools'
import { formatSql } from '../../src/renderer/src/utils/formatTools'
import { validateEthAddress, keccak256Text, functionSelector } from '../../src/renderer/src/utils/blockchainTools'
import { validateHttpUrl, isSafeSqlReadOnly } from '../../src/shared/validators/ipc'

describe('encoding & crypto', () => {
  it('encodes and decodes base64', () => {
    const encoded = encodeBase64('hello')
    const decoded = decodeBase64(encoded)
    expect(decoded.ok).toBe(true)
    if (decoded.ok) expect(decoded.output).toBe('hello')
  })

  it('encodes and decodes urls', () => {
    expect(decodeUrl(encodeUrl('a b')).ok).toBe(true)
  })

  it('decodes jwt without verifying signature', () => {
    const token =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSIsImlhdCI6MTUxNjIzOTAyMn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'
    const result = decodeJwt(token)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.warning).toMatch(/does not verify/i)
      expect((result.payload as { name: string }).name).toBe('Ada')
    }
  })

  it('hashes and generates uuid', () => {
    expect(hashText('x', 'SHA-256')).toHaveLength(64)
    const id = generateUuid()
    expect(isValidUuid(id)).toBe(true)
    const mac = hmacText('msg', 'secret', 'SHA-256')
    expect(validateHmac('msg', 'secret', mac, 'SHA-256')).toBe(true)
  })
})

describe('text / url / sql / eth / ipc', () => {
  it('tests regex safely', () => {
    const result = testRegex('\\d+', 'g', 'a1b22')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.count).toBe(2)
    expect(countText('one two').words).toBe(2)
  })

  it('parses urls', () => {
    const result = inspectUrl('https://example.com/path?q=1')
    expect(result.ok).toBe(true)
  })

  it('formats sql', () => {
    const result = formatSql('select * from users')
    expect(result.ok).toBe(true)
  })

  it('validates ethereum address and keccak', () => {
    const addr = validateEthAddress('0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed')
    expect(addr.valid).toBe(true)
    expect(keccak256Text('transfer(address,uint256)')).toMatch(/^0x/)
    expect(functionSelector('transfer(address,uint256)').ok).toBe(true)
  })

  it('validates ipc helpers', () => {
    expect(validateHttpUrl('https://example.com').ok).toBe(true)
    expect(validateHttpUrl('http://127.0.0.1').ok).toBe(false)
    expect(validateHttpUrl('http://127.0.0.1', true).ok).toBe(true)
    expect(isSafeSqlReadOnly('SELECT * FROM users')).toBe(true)
    expect(isSafeSqlReadOnly('DROP TABLE users')).toBe(false)
  })
})
