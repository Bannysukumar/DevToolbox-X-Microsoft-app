import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import electron from 'vite-plugin-electron/simple'
import path from 'path'

const rendererCryptoShim = path.resolve(__dirname, 'src/renderer/src/shims/nodeCrypto.ts')

function isMainOrPreload(importer?: string) {
  if (!importer) return false
  const normalized = importer.replace(/\\/g, '/')
  return normalized.includes('/src/main/') || normalized.includes('/src/preload/') || normalized.includes('/dist-electron/')
}

export default defineConfig({
  plugins: [
    {
      name: 'renderer-crypto-shim',
      enforce: 'pre',
      resolveId(id, importer) {
        if (id !== 'crypto' && id !== 'node:crypto') return null
        if (isMainOrPreload(importer)) return null
        return rendererCryptoShim
      }
    },
    react(),
    electron({
      main: {
        entry: path.join(__dirname, 'src/main/main.ts'),
        vite: {
          build: {
            outDir: path.join(__dirname, 'dist-electron/main'),
            rollupOptions: {
              external: ['better-sqlite3', 'sql.js', 'electron']
            }
          }
        }
      },
      preload: {
        input: path.join(__dirname, 'src/preload/preload.ts'),
        vite: {
          build: {
            outDir: path.join(__dirname, 'dist-electron/preload'),
            rollupOptions: {
              external: ['electron']
            }
          }
        }
      },
      renderer: {}
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src/renderer/src'),
      '@shared': path.resolve(__dirname, 'src/shared')
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
})
