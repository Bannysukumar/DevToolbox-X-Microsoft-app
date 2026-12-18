import { ethers } from 'ethers'

export function validateEthAddress(address: string): { valid: boolean; checksummed?: string; error?: string } {
  try {
    if (!ethers.isAddress(address)) return { valid: false, error: 'Invalid Ethereum address' }
    return { valid: true, checksummed: ethers.getAddress(address) }
  } catch (error) {
    return { valid: false, error: error instanceof Error ? error.message : 'Invalid address' }
  }
}

export function toChecksumAddress(address: string): { ok: true; address: string } | { ok: false; error: string } {
  try {
    return { ok: true, address: ethers.getAddress(address) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Invalid address' }
  }
}

export function convertEtherUnits(
  value: string,
  from: 'wei' | 'gwei' | 'ether',
  to: 'wei' | 'gwei' | 'ether'
): { ok: true; value: string } | { ok: false; error: string } {
  try {
    const wei =
      from === 'wei'
        ? BigInt(value)
        : from === 'gwei'
          ? ethers.parseUnits(value, 'gwei')
          : ethers.parseEther(value)
    if (to === 'wei') return { ok: true, value: wei.toString() }
    if (to === 'gwei') return { ok: true, value: ethers.formatUnits(wei, 'gwei') }
    return { ok: true, value: ethers.formatEther(wei) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Conversion failed' }
  }
}

export function keccak256Text(input: string): string {
  return ethers.keccak256(ethers.toUtf8Bytes(input))
}

export function keccak256Hex(hex: string): { ok: true; hash: string } | { ok: false; error: string } {
  try {
    const data = hex.startsWith('0x') ? hex : `0x${hex}`
    return { ok: true, hash: ethers.keccak256(data) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Invalid hex' }
  }
}

export function functionSelector(signature: string): { ok: true; selector: string } | { ok: false; error: string } {
  try {
    const hash = ethers.id(signature.trim())
    return { ok: true, selector: hash.slice(0, 10) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Failed to compute selector' }
  }
}

export function eventTopic(signature: string): { ok: true; topic: string } | { ok: false; error: string } {
  try {
    return { ok: true, topic: ethers.id(signature.trim()) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Failed to compute topic' }
  }
}

export function decodeAbi(
  types: string[],
  data: string
): { ok: true; values: unknown[] } | { ok: false; error: string } {
  try {
    const decoded = ethers.AbiCoder.defaultAbiCoder().decode(types, data)
    return { ok: true, values: decoded.map((v) => (typeof v === 'bigint' ? v.toString() : v)) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'ABI decode failed' }
  }
}

export function encodeAbi(
  types: string[],
  valuesJson: string
): { ok: true; data: string } | { ok: false; error: string } {
  try {
    const values = JSON.parse(valuesJson)
    if (!Array.isArray(values)) return { ok: false, error: 'Values must be a JSON array' }
    const data = ethers.AbiCoder.defaultAbiCoder().encode(types, values)
    return { ok: true, data }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'ABI encode failed' }
  }
}

const ERC20_IFACE = new ethers.Interface([
  'function transfer(address to, uint256 amount)',
  'function approve(address spender, uint256 amount)',
  'event Transfer(address indexed from, address indexed to, uint256 value)',
  'event Approval(address indexed owner, address indexed spender, uint256 value)'
])

const ERC721_IFACE = new ethers.Interface([
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
  'event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId)'
])

export function decodeErc20Input(data: string): { ok: true; result: unknown } | { ok: false; error: string } {
  try {
    const parsed = ERC20_IFACE.parseTransaction({ data })
    if (!parsed) return { ok: false, error: 'Unrecognized ERC-20 function data' }
    return {
      ok: true,
      result: {
        name: parsed.name,
        args: Object.fromEntries(
          parsed.fragment.inputs.map((input, i) => [
            input.name || `arg${i}`,
            typeof parsed.args[i] === 'bigint' ? parsed.args[i].toString() : parsed.args[i]
          ])
        )
      }
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Decode failed' }
  }
}

export function decodeErc20Event(topics: string[], data: string): { ok: true; result: unknown } | { ok: false; error: string } {
  try {
    const log = ERC20_IFACE.parseLog({ topics, data })
    if (!log) return { ok: false, error: 'Unrecognized ERC-20 event' }
    return {
      ok: true,
      result: {
        name: log.name,
        args: Object.fromEntries(
          log.fragment.inputs.map((input, i) => [
            input.name || `arg${i}`,
            typeof log.args[i] === 'bigint' ? log.args[i].toString() : log.args[i]
          ])
        )
      }
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Event decode failed' }
  }
}

export function decodeErc721Event(topics: string[], data: string): { ok: true; result: unknown } | { ok: false; error: string } {
  try {
    const log = ERC721_IFACE.parseLog({ topics, data })
    if (!log) return { ok: false, error: 'Unrecognized ERC-721 event' }
    return {
      ok: true,
      result: {
        name: log.name,
        args: Object.fromEntries(
          log.fragment.inputs.map((input, i) => [
            input.name || `arg${i}`,
            typeof log.args[i] === 'bigint' ? log.args[i].toString() : log.args[i]
          ])
        )
      }
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Event decode failed' }
  }
}

export const EVM_OPCODES: { code: string; name: string; description: string }[] = [
  { code: '0x00', name: 'STOP', description: 'Halts execution' },
  { code: '0x01', name: 'ADD', description: 'Addition operation' },
  { code: '0x02', name: 'MUL', description: 'Multiplication operation' },
  { code: '0x03', name: 'SUB', description: 'Subtraction operation' },
  { code: '0x04', name: 'DIV', description: 'Integer division operation' },
  { code: '0x20', name: 'SHA3', description: 'Keccak-256 hash' },
  { code: '0x30', name: 'ADDRESS', description: 'Get address of currently executing account' },
  { code: '0x31', name: 'BALANCE', description: 'Get balance of the given account' },
  { code: '0x32', name: 'ORIGIN', description: 'Get execution origination address' },
  { code: '0x33', name: 'CALLER', description: 'Get caller address' },
  { code: '0x34', name: 'CALLVALUE', description: 'Get deposited value by the instruction/transaction' },
  { code: '0x35', name: 'CALLDATALOAD', description: 'Get input data of current environment' },
  { code: '0x36', name: 'CALLDATASIZE', description: 'Get size of input data' },
  { code: '0x50', name: 'POP', description: 'Remove item from stack' },
  { code: '0x51', name: 'MLOAD', description: 'Load word from memory' },
  { code: '0x52', name: 'MSTORE', description: 'Save word to memory' },
  { code: '0x54', name: 'SLOAD', description: 'Load word from storage' },
  { code: '0x55', name: 'SSTORE', description: 'Save word to storage' },
  { code: '0x56', name: 'JUMP', description: 'Alter the program counter' },
  { code: '0x57', name: 'JUMPI', description: 'Conditionally alter the program counter' },
  { code: '0x5B', name: 'JUMPDEST', description: 'Mark a valid destination for jumps' },
  { code: '0xF0', name: 'CREATE', description: 'Create a new account with associated code' },
  { code: '0xF1', name: 'CALL', description: 'Message-call into an account' },
  { code: '0xF3', name: 'RETURN', description: 'Halt execution returning output data' },
  { code: '0xF4', name: 'DELEGATECALL', description: 'Message-call with alternative account code' },
  { code: '0xFF', name: 'SELFDESTRUCT', description: 'Halt execution and register account for deletion' }
]
