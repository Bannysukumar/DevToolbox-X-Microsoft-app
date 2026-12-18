import { execFile } from 'child_process'
import { promisify } from 'util'
import { isDestructiveGitArgs } from '../../shared/validators/ipc'

const execFileAsync = promisify(execFile)

const ALLOWED_SUBCOMMANDS = new Set([
  'status',
  'log',
  'branch',
  'remote',
  'show',
  'diff',
  'rev-parse',
  'config',
  'describe',
  'tag',
  'ls-files',
  'shortlog'
])

export async function runGit(
  cwd: string,
  args: string[],
  confirmDestructive: boolean
): Promise<{ stdout: string; stderr: string; error?: string }> {
  if (!cwd || !Array.isArray(args) || args.length === 0) {
    return { stdout: '', stderr: '', error: 'cwd and args are required' }
  }

  const sub = args[0]?.toLowerCase()
  if (!ALLOWED_SUBCOMMANDS.has(sub)) {
    return {
      stdout: '',
      stderr: '',
      error: `Git subcommand "${sub}" is not allowlisted. Preview-only helpers should be used for mutating commands.`
    }
  }

  if (isDestructiveGitArgs(args) && !confirmDestructive) {
    return {
      stdout: '',
      stderr: '',
      error: 'Destructive Git operations require explicit confirmation'
    }
  }

  try {
    const { stdout, stderr } = await execFileAsync('git', args, {
      cwd,
      windowsHide: true,
      timeout: 20000,
      maxBuffer: 5 * 1024 * 1024
    })
    return { stdout, stderr }
  } catch (error) {
    const err = error as { stdout?: string; stderr?: string; message?: string }
    return {
      stdout: err.stdout || '',
      stderr: err.stderr || '',
      error: err.message || 'Git command failed'
    }
  }
}
