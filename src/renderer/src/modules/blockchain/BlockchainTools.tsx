import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Badge } from '@/components/ui/Badge'
import {
  convertEtherUnits,
  decodeAbi,
  decodeErc20Event,
  decodeErc20Input,
  decodeErc721Event,
  encodeAbi,
  eventTopic,
  EVM_OPCODES,
  functionSelector,
  keccak256Hex,
  keccak256Text,
  toChecksumAddress,
  validateEthAddress
} from '@/utils/blockchainTools'

export function EthAddressTool() {
  const [input, setInput] = useState('0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed')
  const result = useMemo(() => validateEthAddress(input), [input])
  const checksum = useMemo(() => toChecksumAddress(input), [input])
  const output = result.valid
    ? JSON.stringify({ valid: true, checksummed: checksum.ok ? checksum.address : result.checksummed }, null, 2)
    : result.error || 'Invalid'
  return (
    <ToolShell toolId="eth-address" output={output} status={result.valid ? 'success' : 'error'} statusText={result.valid ? 'Valid' : result.error}>
      <Badge variant="muted" className="mb-3">EIP-55 checksum validation via ethers.js</Badge>
      <Input value={input} onChange={(e) => setInput(e.target.value)} className="mb-3 font-mono" />
      <div className="mono-box p-3 text-sm">{output}</div>
    </ToolShell>
  )
}

export function WeiConverterTool() {
  const [value, setValue] = useState('1')
  const [from, setFrom] = useState<'wei' | 'gwei' | 'ether'>('ether')
  const wei = convertEtherUnits(value, from, 'wei')
  const gwei = convertEtherUnits(value, from, 'gwei')
  const ether = convertEtherUnits(value, from, 'ether')
  const output = JSON.stringify({
    wei: wei.ok ? wei.value : wei.error,
    gwei: gwei.ok ? gwei.value : gwei.error,
    ether: ether.ok ? ether.value : ether.error
  }, null, 2)
  return (
    <ToolShell toolId="wei-converter" output={output} status={wei.ok ? 'success' : 'error'}>
      <div className="mb-3 flex flex-wrap gap-2">
        <Input value={value} onChange={(e) => setValue(e.target.value)} className="max-w-xs" />
        {(['wei', 'gwei', 'ether'] as const).map((u) => (
          <Button key={u} size="sm" variant={from === u ? 'default' : 'outline'} onClick={() => setFrom(u)}>{u}</Button>
        ))}
      </div>
      <Textarea value={output} readOnly className="min-h-[180px]" />
    </ToolShell>
  )
}

export function KeccakTool() {
  const [input, setInput] = useState('transfer(address,uint256)')
  const [mode, setMode] = useState<'text' | 'hex'>('text')
  const result = mode === 'text' ? { ok: true as const, hash: keccak256Text(input) } : keccak256Hex(input)
  return (
    <ToolShell toolId="keccak" output={result.ok ? result.hash : result.error} status={result.ok ? 'success' : 'error'}>
      <Badge variant="warning" className="mb-3">Uses Ethereum Keccak-256 (not NIST SHA3-256)</Badge>
      <div className="mb-3 flex gap-2">
        <Button size="sm" variant={mode === 'text' ? 'default' : 'outline'} onClick={() => setMode('text')}>Text</Button>
        <Button size="sm" variant={mode === 'hex' ? 'default' : 'outline'} onClick={() => setMode('hex')}>Hex</Button>
      </div>
      <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="mb-3 min-h-[120px]" />
      <div className="mono-box break-all p-3 text-sm">{result.ok ? result.hash : result.error}</div>
    </ToolShell>
  )
}

export function AbiToolsPanel() {
  const [types, setTypes] = useState('address,uint256')
  const [values, setValues] = useState('["0x0000000000000000000000000000000000000001","1000"]')
  const [data, setData] = useState('')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')

  const encode = () => {
    const r = encodeAbi(types.split(',').map((t) => t.trim()).filter(Boolean), values)
    if (!r.ok) { setError(r.error); setOutput(''); return }
    setError(''); setOutput(r.data); setData(r.data)
  }
  const decode = () => {
    const r = decodeAbi(types.split(',').map((t) => t.trim()).filter(Boolean), data || output)
    if (!r.ok) { setError(r.error); setOutput(''); return }
    setError(''); setOutput(JSON.stringify(r.values, null, 2))
  }

  return (
    <ToolShell toolId="abi-tools" output={output} status={error ? 'error' : output ? 'success' : 'idle'} statusText={error}>
      <Input value={types} onChange={(e) => setTypes(e.target.value)} className="mb-2 font-mono" placeholder="Types: address,uint256" />
      <Textarea value={values} onChange={(e) => setValues(e.target.value)} className="mb-2 min-h-[100px]" placeholder='Values JSON array' />
      <Input value={data} onChange={(e) => setData(e.target.value)} className="mb-3 font-mono" placeholder="Hex data for decode" />
      <div className="mb-3 flex gap-2">
        <Button size="sm" onClick={encode}>Encode</Button>
        <Button size="sm" variant="secondary" onClick={decode}>Decode</Button>
      </div>
      <Textarea value={output || error} readOnly className="min-h-[180px]" />
    </ToolShell>
  )
}

export function FunctionSelectorTool() {
  const [sig, setSig] = useState('transfer(address,uint256)')
  const selector = useMemo(() => functionSelector(sig), [sig])
  const topic = useMemo(() => eventTopic(sig), [sig])
  const output = JSON.stringify({
    selector: selector.ok ? selector.selector : selector.error,
    topic: topic.ok ? topic.topic : topic.error
  }, null, 2)
  return (
    <ToolShell toolId="function-selector" output={output} status={selector.ok ? 'success' : 'error'}>
      <Input value={sig} onChange={(e) => setSig(e.target.value)} className="mb-3 font-mono" />
      <Textarea value={output} readOnly className="min-h-[160px]" />
    </ToolShell>
  )
}

export function ErcDecoderTool() {
  const [data, setData] = useState('0xa9059cbb0000000000000000000000000000000000000000000000000000000000000001000000000000000000000000000000000000000000000000000000000000000a')
  const [topics, setTopics] = useState('')
  const [mode, setMode] = useState<'erc20input' | 'erc20event' | 'erc721event'>('erc20input')
  const result = useMemo(() => {
    if (mode === 'erc20input') return decodeErc20Input(data)
    const t = topics.split(/\n|,/).map((x) => x.trim()).filter(Boolean)
    return mode === 'erc20event' ? decodeErc20Event(t, data) : decodeErc721Event(t, data)
  }, [data, topics, mode])
  const output = result.ok ? JSON.stringify(result.result, null, 2) : result.error
  return (
    <ToolShell toolId="erc20-decoder" output={output} status={result.ok ? 'success' : 'error'} statusText={result.ok ? 'Decoded' : result.error}>
      <div className="mb-3 flex flex-wrap gap-2">
        <Button size="sm" variant={mode === 'erc20input' ? 'default' : 'outline'} onClick={() => setMode('erc20input')}>ERC-20 Input</Button>
        <Button size="sm" variant={mode === 'erc20event' ? 'default' : 'outline'} onClick={() => setMode('erc20event')}>ERC-20 Event</Button>
        <Button size="sm" variant={mode === 'erc721event' ? 'default' : 'outline'} onClick={() => setMode('erc721event')}>ERC-721 Event</Button>
      </div>
      <Textarea value={data} onChange={(e) => setData(e.target.value)} className="mb-2 min-h-[120px] font-mono" placeholder="Data hex" />
      {mode !== 'erc20input' && <Textarea value={topics} onChange={(e) => setTopics(e.target.value)} className="mb-2 min-h-[100px] font-mono" placeholder="Topics (one per line)" />}
      <Textarea value={output} readOnly className="min-h-[180px]" />
    </ToolShell>
  )
}

export function OpcodeRefTool() {
  const [q, setQ] = useState('')
  const filtered = EVM_OPCODES.filter((o) => `${o.code} ${o.name} ${o.description}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <ToolShell toolId="opcode-ref" output={JSON.stringify(filtered, null, 2)} status="success">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search opcodes…" className="mb-3" />
      <div className="grid gap-2 md:grid-cols-2">
        {filtered.map((o) => (
          <div key={o.code} className="surface-card p-3">
            <div className="font-mono text-sm text-primary">{o.code}</div>
            <div className="font-semibold">{o.name}</div>
            <div className="text-sm text-muted-foreground">{o.description}</div>
          </div>
        ))}
      </div>
    </ToolShell>
  )
}
