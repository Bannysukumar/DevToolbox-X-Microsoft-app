import path from 'path'
import { fileURLToPath } from 'url'

export const mainDirname = path.dirname(fileURLToPath(import.meta.url))
