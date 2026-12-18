import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { generateUuid } from '@/utils/cryptoTools'
import { useAppStore } from '@/stores/appStore'
import { toast } from '@/components/ui/Toast'

export function UuidGenTool() {
  const [count, setCount] = useState(10)
  const [list, setList] = useState(() => Array.from({ length: 10 }, () => generateUuid()))
  const record = useAppStore((s) => s.recordOperation)
  const output = list.join('\n')
  return (
    <ToolShell toolId="uuid-gen" output={output} status="success">
      <div className="mb-3 flex gap-2">
        <Input type="number" value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-24" />
        <Button onClick={() => { setList(Array.from({ length: Math.min(Math.max(count, 1), 500) }, () => generateUuid())); record() }}>Generate</Button>
      </div>
      <Textarea value={output} readOnly className="min-h-[320px]" />
    </ToolShell>
  )
}

export function FakeJsonTool() {
  const [count, setCount] = useState(3)
  const output = useMemo(() => JSON.stringify(
    Array.from({ length: Math.min(Math.max(count, 1), 50) }, (_, i) => ({
      id: i + 1,
      name: `User ${i + 1}`,
      email: `user${i + 1}@example.com`,
      active: i % 2 === 0,
      createdAt: new Date(Date.now() - i * 86400000).toISOString()
    })),
    null,
    2
  ), [count])
  return (
    <ToolShell toolId="fake-json" output={output} status="success">
      <Input type="number" value={count} onChange={(e) => setCount(Number(e.target.value))} className="mb-3 w-28" />
      <Textarea value={output} readOnly className="min-h-[360px]" />
    </ToolShell>
  )
}

export function BoilerplateTool() {
  const [kind, setKind] = useState<'html' | 'react' | 'express' | 'dockerfile' | 'env'>('html')
  const templates: Record<typeof kind, string> = {
    html: `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>App</title>\n</head>\n<body>\n  <h1>Hello</h1>\n</body>\n</html>\n`,
    react: `import { useState } from 'react'\n\nexport function Example() {\n  const [count, setCount] = useState(0)\n  return (\n    <button onClick={() => setCount((c) => c + 1)}>Count: {count}</button>\n  )\n}\n`,
    express: `import express from 'express'\n\nconst app = express()\napp.use(express.json())\n\napp.get('/health', (_req, res) => {\n  res.json({ ok: true })\n})\n\napp.listen(3000, () => console.log('listening on :3000'))\n`,
    dockerfile: `FROM node:22-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY . .\nEXPOSE 3000\nCMD ["node", "dist/index.js"]\n`,
    env: `NODE_ENV=development\nPORT=3000\nDATABASE_URL=\nAPI_KEY=\n`
  }
  const output = templates[kind]
  const save = async () => {
    if (!window.electronAPI) return
    const names = { html: 'index.html', react: 'Example.tsx', express: 'server.ts', dockerfile: 'Dockerfile', env: '.env.example' }
    const result = await window.electronAPI.saveFileDialog(names[kind], output)
    if (!result.canceled) toast('Saved', { kind: 'success' })
  }
  return (
    <ToolShell toolId="boilerplate" output={output} status="success">
      <div className="mb-3 flex flex-wrap gap-2">
        {(['html','react','express','dockerfile','env'] as const).map((k) => (
          <Button key={k} size="sm" variant={kind === k ? 'default' : 'outline'} onClick={() => setKind(k)}>{k}</Button>
        ))}
        <Button size="sm" variant="secondary" onClick={save}>Save File</Button>
      </div>
      <Textarea value={output} readOnly className="min-h-[360px]" />
    </ToolShell>
  )
}

export function ReadmeLicenseTool() {
  const [name, setName] = useState('DevToolbox X')
  const [desc, setDesc] = useState('Premium developer productivity suite')
  const [license, setLicense] = useState('MIT')
  const readme = `# ${name}\n\n${desc}\n\n## Getting Started\n\n\`\`\`bash\nnpm install\nnpm run electron:dev\n\`\`\`\n\n## License\n\n${license}\n`
  const mit = `MIT License\n\nCopyright (c) ${new Date().getFullYear()} ${name}\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the "Software"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.\n`
  const output = `--- README.md ---\n${readme}\n--- LICENSE ---\n${mit}`
  return (
    <ToolShell toolId="readme-license" output={output} status="success">
      <div className="mb-3 grid gap-2 md:grid-cols-3">
        <Input value={name} onChange={(e) => setName(e.target.value)} />
        <Input value={desc} onChange={(e) => setDesc(e.target.value)} />
        <Input value={license} onChange={(e) => setLicense(e.target.value)} />
      </div>
      <Textarea value={output} readOnly className="min-h-[360px]" />
    </ToolShell>
  )
}

export function ApiDocsTool() {
  const [title, setTitle] = useState('Example API')
  const output = `# ${title}\n\n## Authentication\n\nBearer token via \`Authorization\` header.\n\n## Endpoints\n\n### GET /health\n\nReturns service health.\n\n\`\`\`json\n{ "ok": true }\n\`\`\`\n\n### POST /items\n\nCreate an item.\n\nRequest:\n\n\`\`\`json\n{ "name": "Ada" }\n\`\`\`\n\nResponse:\n\n\`\`\`json\n{ "id": "itm_1", "name": "Ada" }\n\`\`\`\n`
  return (
    <ToolShell toolId="api-docs" output={output} status="success">
      <Input value={title} onChange={(e) => setTitle(e.target.value)} className="mb-3" />
      <Textarea value={output} readOnly className="min-h-[360px]" />
    </ToolShell>
  )
}
