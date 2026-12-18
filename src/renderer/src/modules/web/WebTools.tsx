import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { minifyCss, minifyHtml, minifyJs } from '@/utils/formatTools'

export function ColorToolsPanel() {
  const [hex, setHex] = useState('#38bdf8')
  const rgb = useMemo(() => hexToRgb(hex), [hex])
  const hsl = useMemo(() => (rgb ? rgbToHsl(rgb.r, rgb.g, rgb.b) : null), [rgb])
  const output = JSON.stringify({ hex, rgb, hsl }, null, 2)
  return (
    <ToolShell toolId="color-tools" output={output} status={rgb ? 'success' : 'error'}>
      <div className="mb-3 flex items-center gap-3">
        <input type="color" value={hex} onChange={(e) => setHex(e.target.value)} className="h-10 w-16 cursor-pointer rounded border border-border bg-transparent" />
        <Input value={hex} onChange={(e) => setHex(e.target.value)} className="w-40 font-mono" />
      </div>
      <div className="mb-3 h-24 rounded-lg border border-border" style={{ background: hex }} />
      <Textarea value={output} readOnly className="min-h-[160px]" />
    </ToolShell>
  )
}

function hexToRgb(hex: string) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim())
  if (!m) return null
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) }
}

function rgbToHsl(r: number, g: number, b: number) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  let h = 0, s = 0
  const l = (max + min) / 2
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break
      case g: h = (b - r) / d + 2; break
      default: h = (r - g) / d + 4
    }
    h /= 6
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) }
}

export function CssGeneratorsTool() {
  const [angle, setAngle] = useState(135)
  const [c1, setC1] = useState('#0ea5e9')
  const [c2, setC2] = useState('#111827')
  const [blur, setBlur] = useState(24)
  const [spread, setSpread] = useState(-4)
  const [radius, setRadius] = useState(12)
  const gradient = `linear-gradient(${angle}deg, ${c1}, ${c2})`
  const shadow = `0 8px ${blur}px ${spread}px rgba(0,0,0,0.35)`
  const output = `.card {\n  background: ${gradient};\n  box-shadow: ${shadow};\n  border-radius: ${radius}px;\n}`
  return (
    <ToolShell toolId="css-generators" output={output} status="success">
      <div className="mb-3 grid gap-3 md:grid-cols-2">
        <label className="text-sm">Angle <Input type="number" value={angle} onChange={(e) => setAngle(Number(e.target.value))} /></label>
        <label className="text-sm">Radius <Input type="number" value={radius} onChange={(e) => setRadius(Number(e.target.value))} /></label>
        <label className="text-sm">Color 1 <Input type="color" value={c1} onChange={(e) => setC1(e.target.value)} /></label>
        <label className="text-sm">Color 2 <Input type="color" value={c2} onChange={(e) => setC2(e.target.value)} /></label>
        <label className="text-sm">Blur <Input type="number" value={blur} onChange={(e) => setBlur(Number(e.target.value))} /></label>
        <label className="text-sm">Spread <Input type="number" value={spread} onChange={(e) => setSpread(Number(e.target.value))} /></label>
      </div>
      <div className="mb-3 h-40 rounded-lg border border-border" style={{ background: gradient, boxShadow: shadow, borderRadius: radius }} />
      <Textarea value={output} readOnly className="min-h-[140px]" />
    </ToolShell>
  )
}

export function FlexboxPlayground() {
  const [dir, setDir] = useState('row')
  const [justify, setJustify] = useState('space-between')
  const [align, setAlign] = useState('center')
  const [gap, setGap] = useState(12)
  const css = `display: flex;\nflex-direction: ${dir};\njustify-content: ${justify};\nalign-items: ${align};\ngap: ${gap}px;`
  return (
    <ToolShell toolId="flexbox" output={css} status="success">
      <div className="mb-3 grid gap-2 md:grid-cols-4">
        <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={dir} onChange={(e) => setDir(e.target.value)}>
          {['row','column','row-reverse','column-reverse'].map((v) => <option key={v}>{v}</option>)}
        </select>
        <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={justify} onChange={(e) => setJustify(e.target.value)}>
          {['flex-start','center','flex-end','space-between','space-around','space-evenly'].map((v) => <option key={v}>{v}</option>)}
        </select>
        <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={align} onChange={(e) => setAlign(e.target.value)}>
          {['stretch','flex-start','center','flex-end','baseline'].map((v) => <option key={v}>{v}</option>)}
        </select>
        <Input type="number" value={gap} onChange={(e) => setGap(Number(e.target.value))} />
      </div>
      <div className="mb-3 min-h-[180px] rounded-lg border border-border bg-muted/30 p-3" style={{ display: 'flex', flexDirection: dir as React.CSSProperties['flexDirection'], justifyContent: justify, alignItems: align, gap }}>
        {[1,2,3,4].map((n) => <div key={n} className="rounded-md bg-primary/20 px-4 py-3 text-sm">Item {n}</div>)}
      </div>
      <Textarea value={css} readOnly className="min-h-[120px]" />
    </ToolShell>
  )
}

export function GridPlayground() {
  const [cols, setCols] = useState(3)
  const [gap, setGap] = useState(12)
  const css = `display: grid;\ngrid-template-columns: repeat(${cols}, 1fr);\ngap: ${gap}px;`
  return (
    <ToolShell toolId="grid-playground" output={css} status="success">
      <div className="mb-3 flex gap-2">
        <Input type="number" value={cols} onChange={(e) => setCols(Number(e.target.value))} className="w-28" />
        <Input type="number" value={gap} onChange={(e) => setGap(Number(e.target.value))} className="w-28" />
      </div>
      <div className="mb-3 min-h-[180px] rounded-lg border border-border bg-muted/30 p-3" style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap }}>
        {Array.from({ length: cols * 2 }, (_, i) => <div key={i} className="rounded-md bg-primary/20 px-3 py-6 text-center text-sm">{i + 1}</div>)}
      </div>
      <Textarea value={css} readOnly className="min-h-[120px]" />
    </ToolShell>
  )
}

export function QrGeneratorTool() {
  const [text, setText] = useState('https://devtoolboxx.app')
  const [dataUrl, setDataUrl] = useState('')
  useEffect(() => {
    QRCode.toDataURL(text || ' ', { margin: 1, width: 280 }).then(setDataUrl).catch(() => setDataUrl(''))
  }, [text])
  return (
    <ToolShell toolId="qr-generator" output={dataUrl} status={dataUrl ? 'success' : 'error'}>
      <Input value={text} onChange={(e) => setText(e.target.value)} className="mb-3" />
      {dataUrl && <img src={dataUrl} alt="QR code" className="rounded-lg border border-border bg-white p-2" />}
    </ToolShell>
  )
}

export function MetaTagsTool() {
  const [title, setTitle] = useState('DevToolbox X')
  const [desc, setDesc] = useState('Premium developer productivity suite')
  const [url, setUrl] = useState('https://example.com')
  const [image, setImage] = useState('https://example.com/og.png')
  const output = `<title>${title}</title>\n<meta name="description" content="${desc}" />\n<meta property="og:title" content="${title}" />\n<meta property="og:description" content="${desc}" />\n<meta property="og:url" content="${url}" />\n<meta property="og:image" content="${image}" />\n<meta name="twitter:card" content="summary_large_image" />`
  return (
    <ToolShell toolId="meta-tags" output={output} status="success">
      <div className="mb-3 grid gap-2 md:grid-cols-2">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" />
        <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="URL" />
        <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description" />
        <Input value={image} onChange={(e) => setImage(e.target.value)} placeholder="Image URL" />
      </div>
      <Textarea value={output} readOnly className="min-h-[220px]" />
    </ToolShell>
  )
}

export function RobotsSitemapTool() {
  const [host, setHost] = useState('https://example.com')
  const [paths, setPaths] = useState('/\n/docs\n/blog')
  const robots = `User-agent: *\nAllow: /\nSitemap: ${host.replace(/\/$/, '')}/sitemap.xml\n`
  const urls = paths.split(/\r?\n/).filter(Boolean)
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((p) => `  <url><loc>${host.replace(/\/$/, '')}${p.startsWith('/') ? p : `/${p}`}</loc></url>`).join('\n')}\n</urlset>`
  const output = `--- robots.txt ---\n${robots}\n--- sitemap.xml ---\n${sitemap}`
  return (
    <ToolShell toolId="robots-sitemap" output={output} status="success">
      <Input value={host} onChange={(e) => setHost(e.target.value)} className="mb-3" />
      <Textarea value={paths} onChange={(e) => setPaths(e.target.value)} className="mb-3 min-h-[120px]" />
      <Textarea value={output} readOnly className="min-h-[280px]" />
    </ToolShell>
  )
}

export function WebMinifierTool() {
  const [input, setInput] = useState('<div class="hero">  Hello  </div>')
  const [mode, setMode] = useState<'html' | 'css' | 'js'>('html')
  const output = mode === 'html' ? minifyHtml(input) : mode === 'css' ? minifyCss(input) : minifyJs(input)
  return (
    <ToolShell toolId="web-minifier" output={output} status="success">
      <div className="mb-3 flex gap-2">
        {(['html','css','js'] as const).map((m) => (
          <Button key={m} size="sm" variant={mode === m ? 'default' : 'outline'} onClick={() => setMode(m)}>{m.toUpperCase()}</Button>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} className="min-h-[260px]" />
        <Textarea value={output} readOnly className="min-h-[260px]" />
      </div>
    </ToolShell>
  )
}
