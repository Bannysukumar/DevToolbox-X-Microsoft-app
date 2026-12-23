export function parsePageSelection(spec: string, pageCount: number): number[] {
  const trimmed = spec.trim()
  if (!trimmed) return Array.from({ length: pageCount }, (_, i) => i)
  const selected = new Set<number>()
  for (const part of trimmed.split(',')) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/)
    if (!match) continue
    const start = Number(match[1])
    const end = Number(match[2] || match[1])
    const from = Math.min(start, end)
    const to = Math.max(start, end)
    for (let page = from; page <= to; page++) {
      if (page >= 1 && page <= pageCount) selected.add(page - 1)
    }
  }
  return [...selected]
}

export function parsePageOrder(spec: string, pageCount: number): number[] {
  const trimmed = spec.trim()
  if (!trimmed) return Array.from({ length: pageCount }, (_, i) => i)
  return trimmed
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((page) => Number.isInteger(page) && page >= 1 && page <= pageCount)
    .map((page) => page - 1)
}

export function baseName(filename: string): string {
  return filename.replace(/\.[^.]+$/, '') || 'document'
}

export function downloadBlob(bytes: Uint8Array, filename: string, mime: string): void {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const blob = new Blob([copy], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}
