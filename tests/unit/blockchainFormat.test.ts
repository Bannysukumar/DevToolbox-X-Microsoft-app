import { describe, expect, it } from 'vitest'
import {
  convertEtherUnits,
  decodeAbi,
  encodeAbi,
  functionSelector,
  keccak256Text,
  toChecksumAddress,
  validateEthAddress
} from '../../src/renderer/src/utils/blockchainTools'
import { formatYaml, jsonToYaml, minifyHtml, yamlToJson } from '../../src/renderer/src/utils/formatTools'
import { generateCurl } from '../../src/renderer/src/utils/urlTools'
import { convertCase, findReplace, generateLorem } from '../../src/renderer/src/utils/textTools'
import { generatePassword, hashText } from '../../src/renderer/src/utils/cryptoTools'

describe('blockchain tools', () => {
  it('checksums and validates addresses', () => {
    const raw = '0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed'
    const valid = validateEthAddress(raw)
    expect(valid.valid).toBe(true)
    const checksum = toChecksumAddress(raw)
    expect(checksum.ok).toBe(true)
  })

  it('converts ether units and computes selectors', () => {
    const wei = convertEtherUnits('1', 'ether', 'wei')
    expect(wei.ok).toBe(true)
    if (wei.ok) expect(wei.value).toBe('1000000000000000000')
    expect(keccak256Text('hello')).toMatch(/^0x[a-f0-9]{64}$/)
    const sel = functionSelector('transfer(address,uint256)')
    expect(sel.ok).toBe(true)
    if (sel.ok) expect(sel.selector).toBe('0xa9059cbb')
  })

  it('encodes and decodes abi values', () => {
    const encoded = encodeAbi(['uint256'], '[42]')
    expect(encoded.ok).toBe(true)
    if (!encoded.ok) return
    const decoded = decodeAbi(['uint256'], encoded.data)
    expect(decoded.ok).toBe(true)
    if (decoded.ok) expect(decoded.values[0]).toBe('42')
  })
})

describe('format / text / crypto extras', () => {
  it('converts yaml and minifies html', () => {
    const y2j = yamlToJson('a: 1')
    expect(y2j.ok).toBe(true)
    const j2y = jsonToYaml('{"a":1}')
    expect(j2y.ok).toBe(true)
    expect(formatYaml('a: 1').ok).toBe(true)
    expect(minifyHtml('<div>  x  </div>')).toContain('<div>')
  })

  it('supports case conversion and find/replace', () => {
    expect(convertCase('hello world', 'camel')).toBe('helloWorld')
    const replaced = findReplace('foo bar foo', 'foo', 'baz', false)
    expect(replaced.ok).toBe(true)
    if (replaced.ok) expect(replaced.count).toBe(2)
    expect(generateLorem(2).split('\n\n').length).toBe(2)
  })

  it('generates curl and secure passwords', () => {
    const curl = generateCurl({
      method: 'POST',
      url: 'https://example.com',
      headers: { 'Content-Type': 'application/json' },
      body: '{"a":1}'
    })
    expect(curl).toContain("curl -X POST")
    const password = generatePassword({ length: 24, symbols: true })
    expect(password).toHaveLength(24)
    expect(hashText('abc', 'SHA-512')).toHaveLength(128)
  })
})
