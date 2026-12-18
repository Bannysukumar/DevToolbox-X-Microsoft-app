import { diffLines, diffWords } from 'diff'

export function countText(input: string) {
  const characters = input.length
  const charactersNoSpaces = input.replace(/\s/g, '').length
  const words = input.trim() ? input.trim().split(/\s+/).length : 0
  const lines = input.length === 0 ? 0 : input.split(/\r\n|\r|\n/).length
  const paragraphs = input.trim() ? input.trim().split(/\n\s*\n/).length : 0
  return { characters, charactersNoSpaces, words, lines, paragraphs }
}

export type CaseStyle =
  | 'upper'
  | 'lower'
  | 'title'
  | 'sentence'
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'kebab'
  | 'constant'

export function convertCase(input: string, style: CaseStyle): string {
  const words = input
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_\-.]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.toLowerCase())

  switch (style) {
    case 'upper':
      return input.toUpperCase()
    case 'lower':
      return input.toLowerCase()
    case 'title':
      return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    case 'sentence':
      return input.charAt(0).toUpperCase() + input.slice(1).toLowerCase()
    case 'camel':
      return words.map((w, i) => (i === 0 ? w : w.charAt(0).toUpperCase() + w.slice(1))).join('')
    case 'pascal':
      return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('')
    case 'snake':
      return words.join('_')
    case 'kebab':
      return words.join('-')
    case 'constant':
      return words.join('_').toUpperCase()
  }
}

export function findReplace(
  input: string,
  find: string,
  replace: string,
  useRegex: boolean
): { ok: true; output: string; count: number } | { ok: false; error: string } {
  if (!find) return { ok: false, error: 'Find pattern is required' }
  try {
    if (useRegex) {
      if (isDangerousRegex(find)) {
        return { ok: false, error: 'Regex pattern looks catastrophic and was blocked' }
      }
      const re = new RegExp(find, 'g')
      const matches = input.match(re)
      return { ok: true, output: input.replace(re, replace), count: matches?.length || 0 }
    }
    let count = 0
    let output = input
    let idx = output.indexOf(find)
    while (idx !== -1) {
      output = output.slice(0, idx) + replace + output.slice(idx + find.length)
      count++
      idx = output.indexOf(find, idx + replace.length)
    }
    return { ok: true, output, count }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Replace failed' }
  }
}

export type RegexTestResult =
  | {
      ok: true
      matches: { match: string; index: number; groups: string[] }[]
      count: number
    }
  | { ok: false; error: string }

export function testRegex(pattern: string, flags: string, text: string): RegexTestResult {
  if (!pattern) return { ok: false, error: 'Pattern is required' }
  if (isDangerousRegex(pattern)) {
    return { ok: false, error: 'Regex pattern looks catastrophic and was blocked for safety' }
  }
  try {
    const safeFlags = flags.replace(/[^gimsuy]/g, '')
    const re = new RegExp(pattern, safeFlags.includes('g') ? safeFlags : `${safeFlags}g`)
    const matches: { match: string; index: number; groups: string[] }[] = []
    let m: RegExpExecArray | null
    let guard = 0
    while ((m = re.exec(text)) !== null) {
      matches.push({
        match: m[0],
        index: m.index,
        groups: m.slice(1)
      })
      if (m[0].length === 0) re.lastIndex++
      if (++guard > 10000) break
    }
    return { ok: true, matches, count: matches.length }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Invalid regular expression' }
  }
}

export function isDangerousRegex(pattern: string): boolean {
  // Heuristic protection against nested quantifiers / catastrophic backtracking
  return /(\([^)]*[+*][^)]*\)[+*])|([+*]\{[\d,]+\})/.test(pattern) && pattern.length > 40
    ? true
    : /(\.\*){3,}|\(\.\*\)\+|\(\.\+\)\+/.test(pattern)
}

export function textDiff(left: string, right: string, mode: 'lines' | 'words' = 'lines') {
  return mode === 'words' ? diffWords(left, right) : diffLines(left, right)
}

export function generateLorem(paragraphs = 3): string {
  const sample =
    'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.'
  return Array.from({ length: Math.min(Math.max(paragraphs, 1), 20) }, () => sample).join('\n\n')
}
